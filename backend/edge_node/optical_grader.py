"""Edge optical crop grader and Digital Quality Certificate authority.

Three inference backends, chosen per request and always reported in ``inference_backend``:

* ``ultralytics-yolo``      — potato photos only: the two-stage Diamant cascade (potato outlines, then defect
                              masks) when ``roi_best.pt`` + ``defect_best.pt`` sit in ``KNX_YOLO_WEIGHTS`` (default
                              ``backend/models/yolo/run2``) and ``ultralytics`` is installed.
* ``classical-cv``          — real image analysis on an uploaded photo with no trained weights: border-
                              referenced background subtraction, Otsu threshold, morphological clean-up,
                              connected components, per-object size and dark-lesion analysis. It runs first on every
                              photo as the "is this a spread-out lot" check, and grades when YOLO is absent or finds
                              no potato. ``inspector_model_version`` names the trained model only when YOLO graded.
* ``simulated-video-sweep`` — a deterministic reconstruction of a 5-second sweep for a named sample preset
                              (or a seeded field sweep), producing the same telemetry shape for demos.

Grades use the thresholds of the active ``vision_grading`` prompt version (shared with Agent 1).
Certificates carry a SHA-256 payload hash plus an HMAC verification hash and can be re-verified.
"""

from __future__ import annotations

import base64
import binascii
import hashlib
import hmac
import importlib.util
import io
import json
import math
import os
import threading
import time
from dataclasses import dataclass
from enum import StrEnum
from pathlib import Path
from typing import Any

import numpy as np
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from config import now_bdt, settings
from edge_node import model_server
from mcp_servers.base import ToolExecutionError
from prompts.prompt_registry import PROMPT_REGISTRY, grade_rule

INSPECTOR_MODEL_VERSION = "yolov11n-krishi-bd-v2.1"
CLASSICAL_INSPECTOR = "classical-cv (no trained model)"
SAMPLE_INSPECTOR = "sample sweep (simulated)"
FRAME_W, FRAME_H = 1280, 720
SWEEP_SECONDS, SWEEP_FPS, KEYFRAMES = 5, 30, 10
MAX_IMAGE_BYTES = 8 * 1024 * 1024


class GradeableCrop(StrEnum):
    CARDINAL_POTATO = "Cardinal Potato"
    DIAMANT_POTATO = "Diamant Potato"
    GREEN_CHILI = "Green Chili"
    BRINJAL = "Brinjal"
    MANGO = "Mango"
    BANANA = "Banana"


class DetectionClass(StrEnum):
    UNIFORM_A = "uniform_A"
    MINOR_BRUISE = "minor_bruise"
    FUNGAL_BLIGHT = "fungal_blight"
    UNDERSIZED = "undersized"


class EdgeGrade(StrEnum):
    A = "Grade-A (Export / Supermarket Direct)"
    B = "Grade-B (Standard Wholesale)"
    C = "Grade-C (Agro-Processing)"


class SamplePreset(StrEnum):
    HIGH_GRADE_HARVEST = "high_grade_harvest"
    MIXED_WHOLESALE_LOT = "mixed_wholesale_lot"
    BLIGHT_AFFECTED_LOT = "blight_affected_lot"
    UNDERSIZED_PROCESSING_LOT = "undersized_processing_lot"
    FIELD_SWEEP = "field_sweep"


@dataclass(frozen=True, slots=True)
class CropProfile:
    typical_mm: float
    a_min_mm: float
    undersized_mm: float
    aspect: float  # minor / major axis
    moisture_band: tuple[float, float]


CROP_PROFILES: dict[GradeableCrop, CropProfile] = {
    GradeableCrop.CARDINAL_POTATO: CropProfile(62, 55, 35, 0.80, (77.0, 82.0)),
    GradeableCrop.DIAMANT_POTATO: CropProfile(64, 55, 35, 0.75, (77.0, 82.0)),
    GradeableCrop.GREEN_CHILI: CropProfile(78, 65, 50, 0.22, (84.0, 90.0)),
    GradeableCrop.BRINJAL: CropProfile(180, 150, 110, 0.45, (90.0, 94.0)),
    GradeableCrop.MANGO: CropProfile(95, 85, 65, 0.72, (80.0, 86.0)),
    GradeableCrop.BANANA: CropProfile(170, 150, 110, 0.28, (72.0, 78.0)),
}


@dataclass(frozen=True, slots=True)
class PresetProfile:
    size_factor: float
    sd_fraction: float
    bruise_p: float
    blight_p: float
    moisture_offset: float  # fraction of the band width, 0.5 = band centre


PRESETS: dict[SamplePreset, PresetProfile] = {
    SamplePreset.HIGH_GRADE_HARVEST: PresetProfile(1.00, 0.055, 0.12, 0.00, 0.45),
    SamplePreset.MIXED_WHOLESALE_LOT: PresetProfile(0.95, 0.140, 0.30, 0.03, 0.60),
    SamplePreset.BLIGHT_AFFECTED_LOT: PresetProfile(0.97, 0.110, 0.25, 0.35, 0.95),
    SamplePreset.UNDERSIZED_PROCESSING_LOT: PresetProfile(0.66, 0.200, 0.30, 0.10, 0.70),
    SamplePreset.FIELD_SWEEP: PresetProfile(0.99, 0.080, 0.15, 0.04, 0.50),
}

_CROP_ALIASES = {"potato": GradeableCrop.CARDINAL_POTATO, "alu": GradeableCrop.CARDINAL_POTATO,
                 "chili": GradeableCrop.GREEN_CHILI, "chilli": GradeableCrop.GREEN_CHILI, "green chilli": GradeableCrop.GREEN_CHILI,
                 "eggplant": GradeableCrop.BRINJAL, "aam": GradeableCrop.MANGO, "kola": GradeableCrop.BANANA}


class BoundingBox(BaseModel):
    object_id: int
    box: tuple[int, int, int, int] = Field(description="[x, y, w, h] in frame pixels.")
    class_label: DetectionClass
    confidence: float = Field(ge=0, le=1)
    diameter_mm: float
    defect_area_pct: float


class GradingMetrics(BaseModel):
    sample_count: int
    avg_diameter_mm: float
    size_uniformity_pct: float
    mechanical_bruising_pct: float
    rot_blight_risk_pct: float
    estimated_moisture_pct: float
    undersized_pct: float


class DigitalCertificate(BaseModel):
    cert_id: str
    issued_at: str
    crop: GradeableCrop
    district: str | None
    farmer_id: str | None
    grade: EdgeGrade
    inspector_model_version: str
    inference_backend: str
    sha256_payload_hash: str
    verification_hash: str = Field(description="HMAC-SHA256 over the payload with the node's signing key.")
    payload: dict[str, Any]


class GradeCropRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    crop: GradeableCrop
    district: str | None = Field(default=None, max_length=60)
    farmer_id: str | None = Field(default=None, pattern=r"^[A-Za-z0-9\-]{3,40}$")
    sample_preset: SamplePreset | None = None
    image_base64: str | None = Field(default=None, description="JPEG/PNG photo of the sorting tray (data URI allowed).")
    frame_width_mm: float | None = Field(default=None, gt=50, le=3_000, description=(
        "Real width covered by the camera frame. Leave it out when the photo has no scale: sizes are then judged against "
        "the lot itself (its median set to the crop's typical size), the way a grader eyeballs a crate."))
    lot_kg: float | None = Field(default=None, gt=0, le=100_000)

    @property
    def frame_mm(self) -> float:
        """The frame width for paths that need an absolute scale (the sample sweep and YOLO): 60 cm unless given."""
        return self.frame_width_mm or 600.0

    @field_validator("crop", mode="before")
    @classmethod
    def _crop(cls, value: Any) -> Any:
        if isinstance(value, str):
            return _CROP_ALIASES.get(value.strip().lower(), value.strip().title() if value.islower() else value)
        return value

    @model_validator(mode="after")
    def _one_source(self) -> GradeCropRequest:
        if self.sample_preset is not None and self.image_base64 is not None:
            raise ValueError("send either sample_preset or image_base64, not both")
        return self


class GradeCropResult(BaseModel):
    crop: GradeableCrop
    district: str | None
    source: str
    inference_backend: str
    inspector_model_version: str
    frame_size: tuple[int, int]
    video_frames_analyzed: int
    bounding_boxes: list[BoundingBox]
    metrics: GradingMetrics
    assigned_grade: EdgeGrade
    grade_letter: str
    grading_reasons: list[str]
    warnings: list[str] = Field(default=[], description="Shown on the certificate when the grade may not hold.")
    assumed_metrics: list[str] = Field(default=[], description=(
        "Metric keys that were assumed, not measured from the photo: moisture always (an RGB photo cannot measure it), "
        "sizes when the photo carries no scale."))
    price_premium_pct: float
    premium_basis: str
    digital_certificate: DigitalCertificate
    latency_ms: float


class VerifyCertificateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    cert_id: str | None = Field(default=None, description="Look up a certificate issued by this node.")
    certificate: DigitalCertificate | None = Field(default=None, description="Or submit a full certificate to re-verify.")

    @model_validator(mode="after")
    def _one(self) -> VerifyCertificateRequest:
        if (self.cert_id is None) == (self.certificate is None):
            raise ValueError("send exactly one of cert_id or certificate")
        return self


class CertificateVerification(BaseModel):
    cert_id: str
    known: bool
    payload_hash_valid: bool
    signature_valid: bool
    tampered: bool
    warnings: list[str] = Field(default=[], description="The signed grade's warnings; empty unless the certificate verifies.")


# ---------------------------------------------------------------------------
# Shared metric, grade and certificate logic
# ---------------------------------------------------------------------------


def summarize(crop: GradeableCrop, boxes: list[BoundingBox], moisture_pct: float) -> GradingMetrics:
    diameters = np.array([b.diameter_mm for b in boxes], dtype=float)
    n = len(boxes)
    mean = float(diameters.mean()) if n else 0.0
    uniformity = max(0.0, 100.0 * (1 - float(diameters.std()) / mean)) if n and mean > 0 else 0.0
    bruise_area = sum(b.defect_area_pct for b in boxes if b.class_label is DetectionClass.MINOR_BRUISE)
    fungal = sum(b.class_label is DetectionClass.FUNGAL_BLIGHT for b in boxes)
    undersized = sum(b.class_label is DetectionClass.UNDERSIZED for b in boxes)
    return GradingMetrics(
        sample_count=n,
        avg_diameter_mm=round(mean, 1),
        size_uniformity_pct=round(uniformity, 1),
        mechanical_bruising_pct=round(bruise_area / n, 2) if n else 0.0,
        rot_blight_risk_pct=round(0.3 + 35.0 * fungal / n, 2) if n else 0.0,  # latent infection prior + spread risk
        estimated_moisture_pct=round(moisture_pct, 1),
        undersized_pct=round(100.0 * undersized / n, 1) if n else 0.0,
    )


def assign_grade(crop: GradeableCrop, m: GradingMetrics) -> tuple[str, list[str]]:
    params = PROMPT_REGISTRY.params("vision_grading")
    profile = CROP_PROFILES[crop]
    letter = grade_rule(params, {"uniformity": m.size_uniformity_pct, "bruising": m.mechanical_bruising_pct,
                                 "rot": m.rot_blight_risk_pct})
    reasons = [f"uniformity {m.size_uniformity_pct}% / bruising {m.mechanical_bruising_pct}% / rot-blight "
               f"{m.rot_blight_risk_pct}% against {PROMPT_REGISTRY.active('vision_grading').variant_id} thresholds -> {letter}"]
    downgrade = {"A": "B", "B": "C", "C": "C"}
    if letter == "A" and m.avg_diameter_mm < profile.a_min_mm:
        letter = "B"
        reasons.append(f"average size {m.avg_diameter_mm} mm below Grade-A minimum {profile.a_min_mm:g} mm")
    if m.undersized_pct > 25:
        letter = downgrade[letter]
        reasons.append(f"{m.undersized_pct}% undersized (> 25%)")
    low, high = profile.moisture_band
    if not low <= m.estimated_moisture_pct <= high:
        letter = downgrade[letter]
        reasons.append(f"moisture {m.estimated_moisture_pct}% outside {low:g}-{high:g}%")
    return letter, reasons


def price_premium(letter: str, m: GradingMetrics) -> float:
    if letter == "A":
        return round(20.0 + 12.0 * min(1.0, max(0.0, (m.size_uniformity_pct - 90.0) / 8.0)), 1)
    return 8.0 if letter == "B" else -12.0


def inspector_for(backend: str) -> str:
    """The model that actually graded: the trained cascade's version only when it ran, never as a default label."""
    if backend.startswith("ultralytics-yolo"):
        return INSPECTOR_MODEL_VERSION
    return SAMPLE_INSPECTOR if backend == "simulated-video-sweep" else CLASSICAL_INSPECTOR


_ISSUED: dict[str, DigitalCertificate] = {}


def _sign(payload: dict[str, Any]) -> tuple[str, str]:
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return (hashlib.sha256(canonical.encode()).hexdigest(),
            hmac.new(settings.receipt_signing_key.encode(), canonical.encode(), hashlib.sha256).hexdigest())


def issue_certificate(request: GradeCropRequest, letter: str, m: GradingMetrics, backend: str, boxes: int,
                      warnings: list[str]) -> DigitalCertificate:
    issued = now_bdt().isoformat()
    payload = {
        "crop": request.crop.value, "district": request.district, "farmer_id": request.farmer_id, "lot_kg": request.lot_kg,
        "grade": letter, "metrics": m.model_dump(), "detections": boxes, "issued_at": issued,
        "inspector_model_version": inspector_for(backend), "inference_backend": backend,
        "warnings": warnings,   # signed, so a seller can't strip them without breaking the certificate
    }
    digest, signature = _sign(payload)
    cert = DigitalCertificate(
        cert_id=f"DQC-EDGE-{request.crop.name[:3]}-{issued[:10].replace('-', '')}-{digest[:10].upper()}", issued_at=issued,
        crop=request.crop, district=request.district, farmer_id=request.farmer_id, grade=EdgeGrade[letter],
        inspector_model_version=inspector_for(backend), inference_backend=backend, sha256_payload_hash=digest,
        verification_hash=signature, payload=payload,
    )
    _ISSUED[cert.cert_id] = cert
    return cert


def verify_certificate(cert: DigitalCertificate) -> CertificateVerification:
    digest, signature = _sign(cert.payload)
    payload_ok = hmac.compare_digest(digest, cert.sha256_payload_hash)
    signature_ok = hmac.compare_digest(signature, cert.verification_hash)
    valid = payload_ok and signature_ok
    return CertificateVerification(cert_id=cert.cert_id, known=cert.cert_id in _ISSUED, payload_hash_valid=payload_ok,
                                   signature_valid=signature_ok, tampered=not valid,
                                   warnings=cert.payload.get("warnings", []) if valid else [])


# ---------------------------------------------------------------------------
# Backend 1: deterministic 5-second sweep reconstruction for presets
# ---------------------------------------------------------------------------


def simulate_sweep(request: GradeCropRequest, preset: SamplePreset) -> tuple[list[BoundingBox], float]:
    profile, p = CROP_PROFILES[request.crop], PRESETS[preset]
    seed_text = f"{request.crop.value}|{request.district}|{preset.value}|{request.farmer_id}"
    rng = np.random.default_rng(int(hashlib.sha256(seed_text.encode()).hexdigest()[:16], 16))
    n = int(rng.integers(8, 13))
    mean = profile.typical_mm * p.size_factor
    diameters = np.clip(rng.normal(mean, mean * p.sd_fraction, n), 0.4 * mean, None)
    px_per_mm = FRAME_W / request.frame_mm
    cols = 4
    boxes: list[BoundingBox] = []
    for i, d in enumerate(diameters):
        if d < profile.undersized_mm:
            label, defect = DetectionClass.UNDERSIZED, float(rng.uniform(0, 1.0))
        elif rng.random() < p.blight_p:
            label, defect = DetectionClass.FUNGAL_BLIGHT, float(rng.uniform(8, 25))
        elif rng.random() < p.bruise_p:
            label, defect = DetectionClass.MINOR_BRUISE, float(rng.uniform(2, 7))
        else:
            label, defect = DetectionClass.UNIFORM_A, float(rng.uniform(0, 0.8))
        w = int(min(300, d * px_per_mm))
        h = int(max(8, w * profile.aspect))
        cx = (i % cols) * (FRAME_W // cols) + FRAME_W // (2 * cols) + int(rng.integers(-30, 31))
        cy = (i // cols) * (FRAME_H // 3) + FRAME_H // 6 + int(rng.integers(-25, 26))
        x, y = int(np.clip(cx - w // 2, 0, FRAME_W - w)), int(np.clip(cy - h // 2, 0, FRAME_H - h))
        confidence = rng.uniform(0.90, 0.99) if label is DetectionClass.UNIFORM_A else rng.uniform(0.85, 0.95)
        boxes.append(BoundingBox(object_id=i + 1, box=(x, y, w, h), class_label=label, confidence=round(float(confidence), 3),
                                 diameter_mm=round(float(d), 1), defect_area_pct=round(defect, 2)))
    low, high = profile.moisture_band
    moisture = low + (high - low) * p.moisture_offset + float(rng.normal(0, 0.15))
    return boxes, moisture


# ---------------------------------------------------------------------------
# Backend 2: classical computer vision on an uploaded photo
# ---------------------------------------------------------------------------

ANALYSIS_MAX_SIDE = 320


def decode_image(image_base64: str) -> Any:
    from PIL import Image, ImageOps, UnidentifiedImageError

    data = image_base64.split(",", 1)[1] if image_base64.startswith("data:") else image_base64
    try:
        raw = base64.b64decode(data, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ToolExecutionError("image_base64 is not valid base64.") from exc
    if len(raw) > MAX_IMAGE_BYTES:
        raise ToolExecutionError(f"Image is {len(raw) / 1e6:.1f} MB; the edge node accepts up to {MAX_IMAGE_BYTES / 1e6:.0f} MB.")
    try:
        return ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert("RGB")   # phone photos: upright, as browsers show them
    except (UnidentifiedImageError, OSError) as exc:
        raise ToolExecutionError("image_base64 is not a readable JPEG/PNG image.") from exc


def _otsu_threshold(values: np.ndarray) -> float:
    hist, edges = np.histogram(values, bins=256, range=(0.0, 255.0))
    weights = hist.astype(float) / max(1, hist.sum())
    centers = (edges[:-1] + edges[1:]) / 2
    omega = np.cumsum(weights)
    mu = np.cumsum(weights * centers)
    between = (mu[-1] * omega - mu) ** 2 / np.maximum(omega * (1 - omega), 1e-12)
    return float(centers[int(np.argmax(between))])


def _morph(mask: np.ndarray, op: str) -> np.ndarray:
    h, w = mask.shape
    padded = np.pad(mask, 1, constant_values=op == "erode")
    out = np.ones_like(mask) if op == "erode" else np.zeros_like(mask)
    for dy in range(3):
        for dx in range(3):
            window = padded[dy:dy + h, dx:dx + w]
            out = (out & window) if op == "erode" else (out | window)
    return out


def _components(mask: np.ndarray) -> list[np.ndarray]:
    h, w = mask.shape
    labels = np.zeros((h, w), dtype=np.int32)
    components: list[np.ndarray] = []
    for y0, x0 in zip(*np.nonzero(mask)):
        if labels[y0, x0]:
            continue
        label = len(components) + 1
        labels[y0, x0] = label
        stack, pixels = [(int(y0), int(x0))], []
        while stack:
            y, x = stack.pop()
            pixels.append((y, x))
            for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not labels[ny, nx]:
                    labels[ny, nx] = label
                    stack.append((ny, nx))
        components.append(np.array(pixels))
    return components


def not_a_lot(pieces: list[np.ndarray]) -> bool:
    """A photo of something other than a spread-out lot (a room, a screen): its blobs are irregular (median fill of their
    boxes under 0.65; produce, touching pieces included, sits near 0.75-0.97) AND of very different sizes (spread of
    sqrt(area) over 0.45; even mixed lots stay near 0.33). Both must hold, so a real but messy lot is still graded.
    shortcut: two thresholds set on synthetic lots and one emulator room photo; refit on real field photos when collected."""
    if len(pieces) < 3:
        return False
    fills = [len(p) / ((p[:, 1].max() - p[:, 1].min() + 1) * (p[:, 0].max() - p[:, 0].min() + 1)) for p in pieces]
    sizes = np.sqrt([len(p) for p in pieces])
    return float(np.median(fills)) < 0.65 and float(sizes.std() / sizes.mean()) > 0.45


def classical_cv(request: GradeCropRequest, image: Any) -> list[BoundingBox]:
    """Background-subtraction segmentation and per-object lesion analysis of a sorting-tray photo."""
    original_w, original_h = image.size
    small = image.copy()
    small.thumbnail((ANALYSIS_MAX_SIDE, ANALYSIS_MAX_SIDE))
    rgb = np.asarray(small, dtype=float)
    h, w, _ = rgb.shape
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    background = np.median(border, axis=0)
    distance = np.sqrt(((rgb - background) ** 2).sum(axis=2))
    distance = 255.0 * distance / max(1.0, float(distance.max()))
    mask = distance > max(25.0, _otsu_threshold(distance))
    mask = _morph(_morph(mask, "erode"), "dilate")
    luminance = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
    profile = CROP_PROFILES[request.crop]
    scale_x, scale_y = original_w / w, original_h / h
    min_area = max(30, int(0.002 * h * w))

    def size_px(pixels: np.ndarray) -> float:
        # Elongated crops (chili, brinjal, banana) are judged by length, round ones by area-equivalent diameter.
        ys, xs = pixels[:, 0], pixels[:, 1]
        if profile.aspect < 0.5:
            return float(max(xs.max() - xs.min() + 1, ys.max() - ys.min() + 1))
        return float(2.0 * np.sqrt(len(pixels) / np.pi))

    pieces = [p for p in sorted(_components(mask), key=len, reverse=True) if len(p) >= min_area]
    if pieces:
        # Specks and slivers (a split highlight, a leaf, a gap between touching pieces) are not produce: anything under a
        # fifth of the median piece's area is dropped before measuring, so it can't drag uniformity down.
        median_area = float(np.median([len(p) for p in pieces]))
        pieces = [p for p in pieces if len(p) >= 0.2 * median_area]
    if not_a_lot(pieces):
        raise ToolExecutionError("No produce detected; photograph the lot spread on a plain tarp under even light.")
    if request.frame_width_mm is not None:
        mm_per_px = request.frame_width_mm / w
    else:
        # No scale in the photo: the lot's median piece is taken as the crop's typical size, so "undersized" means small
        # for this lot (under undersized_mm / typical_mm of the median), not small for a guessed frame width.
        median_px = float(np.median([size_px(p) for p in pieces])) if pieces else 1.0
        mm_per_px = profile.typical_mm / max(1.0, median_px)
    boxes: list[BoundingBox] = []
    for pixels in pieces:
        ys, xs = pixels[:, 0], pixels[:, 1]
        bw, bh = int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)
        diameter = float(size_px(pixels) * mm_per_px)
        lum = luminance[ys, xs]
        defect = 100.0 * float((lum < 0.55 * np.median(lum)).mean())
        if diameter < profile.undersized_mm:
            label = DetectionClass.UNDERSIZED
        elif defect >= 8.0:
            label = DetectionClass.FUNGAL_BLIGHT
        elif defect >= 2.0:
            label = DetectionClass.MINOR_BRUISE
        else:
            label = DetectionClass.UNIFORM_A
        contrast = float(distance[ys, xs].mean()) / 255.0
        boxes.append(BoundingBox(
            object_id=len(boxes) + 1,
            box=(int(xs.min() * scale_x), int(ys.min() * scale_y), int(bw * scale_x), int(bh * scale_y)),
            class_label=label, confidence=round(0.85 + 0.14 * min(1.0, 2 * contrast), 3),
            diameter_mm=round(diameter, 1), defect_area_pct=round(defect, 2),
        ))
    return boxes


# ---------------------------------------------------------------------------
# Backend 3: trained YOLO weights (optional)
# ---------------------------------------------------------------------------

# Two stages trained on DIU's Diamant potato dataset (docs/training-plan.md section 8): roi_best.pt outlines each potato,
# defect_best.pt segments scab, rot, greening and mechanical damage on a background-removed, green-boosted crop.
YOLO_DIR = Path(os.getenv("KNX_YOLO_WEIGHTS") or Path(__file__).resolve().parent.parent / "models" / "yolo" / "run2")
YOLO_CROPS = {GradeableCrop.CARDINAL_POTATO, GradeableCrop.DIAMANT_POTATO}
BLEMISH_CLASSES, ROT_CLASSES = {"scab", "greening", "mechanical_damage"}, {"rot"}
_YOLO: dict[str, Any] = {}
_YOLO_LOCK = threading.Lock()   # grading runs in worker threads, and an Ultralytics model isn't thread-safe
TILE_GRID, TILE_OVERLAP = 4, 0.15   # chosen on heaps built from validation photos (docs/training-plan.md section 8)


def green_boost(rgb: np.ndarray) -> np.ndarray:
    """The Diamant defect set's preprocessing: in OpenCV HSV, hue 35-85 with S and V >= 40 gets S x1.5 and V x1.3."""
    import cv2

    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV).astype(np.float32)
    green = (hsv[..., 0] >= 35) & (hsv[..., 0] <= 85) & (hsv[..., 1] >= 40) & (hsv[..., 2] >= 40)
    hsv[..., 1] = np.where(green, np.minimum(hsv[..., 1] * 1.5, 255), hsv[..., 1])
    hsv[..., 2] = np.where(green, np.minimum(hsv[..., 2] * 1.3, 255), hsv[..., 2])
    return cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2RGB)


def fill_outlines(shape: tuple[int, int], outlines: list[np.ndarray], offset: tuple[int, int] = (0, 0)) -> np.ndarray:
    """Rasterise pixel polygons (``Results.masks.xy``) into one mask; avoids full-size masks for 12 MP phone photos."""
    import cv2

    mask = np.zeros(shape, np.uint8)
    polygons = [np.round(o - offset).astype(np.int32) for o in outlines if len(o) >= 3]
    if polygons:
        cv2.fillPoly(mask, polygons, 1)
    return mask.astype(bool)


def yolo_detect(request: GradeCropRequest, image: Any) -> list[BoundingBox] | None:
    """Potato photos: stage 1 outlines each potato, stage 2 segments defects on that potato cut out of the background."""
    roi_weights, defect_weights = YOLO_DIR / "roi_best.pt", YOLO_DIR / "defect_best.pt"
    if (request.crop not in YOLO_CROPS or not (roi_weights.exists() and defect_weights.exists())
            or importlib.util.find_spec("ultralytics") is None):
        return None
    with _YOLO_LOCK:
        return _cascade(request, image, roi_weights, defect_weights)


def tile_starts(length: int, tile: int, overlap: float) -> list[int]:
    """Evenly spaced tile origins along one side of a photo; neighbours overlap by at least ``overlap`` pixels."""
    if length <= tile:
        return [0]
    n = math.ceil((length - overlap) / (tile - overlap))
    return [round(i * (length - tile) / (n - 1)) for i in range(n)]


def overlap_of_smaller(a: list[float], b: list[float]) -> float:
    """Intersection of two xyxy boxes as a share of the smaller one."""
    ix, iy = max(0.0, min(a[2], b[2]) - max(a[0], b[0])), max(0.0, min(a[3], b[3]) - max(a[1], b[1]))
    return ix * iy / max(1e-9, min((a[2] - a[0]) * (a[3] - a[1]), (b[2] - b[0]) * (b[3] - b[1])))


def find_potatoes(image: Any) -> list[tuple[np.ndarray, list[float], float]]:
    """Stage 1 on the whole photo and on a 4 x 4 grid of overlapping tiles: (outline, xyxy, confidence) per potato.

    Trained on photos of one or two potatoes, the outliner at 640 px finds few potatoes under about a tenth of the
    photo's long side; a tile shows them 2.8x larger. The overlap (15% of the long side) fits any such potato whole
    inside some tile, so a detection cut by an inner tile edge is dropped, and where detections overlap the surest stays.
    """
    w, h = image.size
    overlap = TILE_OVERLAP * max(w, h)
    tile = round((max(w, h) + (TILE_GRID - 1) * overlap) / TILE_GRID)
    margin = 0.01 * tile
    views = [(0, 0, image)] + [(x0, y0, image.crop((x0, y0, min(x0 + tile, w), min(y0 + tile, h))))
                                for y0 in tile_starts(h, tile, overlap) for x0 in tile_starts(w, tile, overlap)]
    found = []
    for x0, y0, view in views:
        result = _YOLO["roi"](view, imgsz=640, conf=0.25, verbose=False)[0]
        if result.masks is None:
            continue
        vw, vh = view.size
        for outline, (x1, y1, x2, y2), conf in zip(result.masks.xy, result.boxes.xyxy.tolist(), result.boxes.conf.tolist()):
            if ((x0 > 0 and x1 < margin) or (y0 > 0 and y1 < margin)
                    or (x0 + vw < w and x2 > vw - margin) or (y0 + vh < h and y2 > vh - margin)):
                continue
            found.append((outline + (x0, y0), [x1 + x0, y1 + y0, x2 + x0, y2 + y0], conf))
    kept: list[tuple[np.ndarray, list[float], float]] = []
    # shortcut: box overlap, so piled potatoes sharing over half a box count once; compare outlines if piles matter
    for candidate in sorted(found, key=lambda f: -f[2]):
        if all(overlap_of_smaller(candidate[1], k[1]) <= 0.5 for k in kept):
            kept.append(candidate)
    return kept


def _cascade(request: GradeCropRequest, image: Any, roi_weights: Path, defect_weights: Path) -> list[BoundingBox]:
    from PIL import Image
    from ultralytics import YOLO

    if not _YOLO:
        _YOLO.update(roi=YOLO(str(roi_weights)), defect=YOLO(str(defect_weights)))
    rgb = np.asarray(image)
    profile = CROP_PROFILES[request.crop]
    # As in the measured per-potato rule, rot within the grade-A limit doesn't by itself make a potato rotten.
    rot_limit = float(PROMPT_REGISTRY.params("vision_grading")["a_rot"])
    mm_per_px = request.frame_mm / image.size[0]
    boxes: list[BoundingBox] = []
    for outline, xyxy, conf in find_potatoes(image):
        x1, y1, x2, y2 = (int(round(v)) for v in xyxy)
        potato = fill_outlines((y2 - y1, x2 - x1), [outline], (x1, y1))
        if potato.sum() < 50:
            continue
        crop = green_boost(np.where(potato[..., None], rgb[y1:y2, x1:x2], 0).astype(np.uint8))
        defects = _YOLO["defect"](Image.fromarray(crop), imgsz=1024, conf=0.25, verbose=False)[0]
        named = ([(o, str(defects.names[int(c)]), p) for o, c, p in
                  zip(defects.masks.xy, defects.boxes.cls.tolist(), defects.boxes.conf.tolist())] if defects.masks is not None else [])
        area: dict[str, float] = {}
        surest: dict[str, float] = {}
        for group, classes in (("blemish", BLEMISH_CLASSES), ("rot", ROT_CLASSES)):
            hits = [(o, p) for o, name, p in named if name in classes]
            area[group] = 100.0 * float((fill_outlines(potato.shape, [o for o, _ in hits]) & potato).sum()) / float(potato.sum())
            surest[group] = max((p for _, p in hits), default=0.0)
        diameter = float(2.0 * np.sqrt(potato.sum() / np.pi) * mm_per_px)
        # The box's confidence is that of the detection deciding its label, not stage 1's "this is a potato".
        if diameter < profile.undersized_mm:
            label, sure = DetectionClass.UNDERSIZED, conf
        elif area["rot"] > rot_limit:
            label, sure = DetectionClass.FUNGAL_BLIGHT, surest["rot"]
        elif area["blemish"] > 0:
            label, sure = DetectionClass.MINOR_BRUISE, surest["blemish"]
        else:
            label, sure = DetectionClass.UNIFORM_A, conf
        boxes.append(BoundingBox(object_id=len(boxes) + 1, box=(x1, y1, x2 - x1, y2 - y1), class_label=label,
                                 confidence=round(float(sure), 3), diameter_mm=round(diameter, 1),
                                 defect_area_pct=round(area["blemish"] + area["rot"], 2)))
    return boxes


REMOTE_DETECT_TIMEOUT_S = 40.0   # the cascade takes 1-5 s on the server's CPU; past this the image rules grade instead


def remote_detect(request: GradeCropRequest) -> tuple[list[BoundingBox], str, str, str | None]:
    """The model server's cascade for a node without the weights (the hosted demo): its boxes, backend, measured-score
    reason and any small-potato warning, all computed there from the same code and run reports. Raises ModelServerError."""
    data = model_server.post("/detect", {"crop": request.crop.value, "image_base64": request.image_base64,
                                         "frame_width_mm": request.frame_width_mm}, timeout=REMOTE_DETECT_TIMEOUT_S)
    return [BoundingBox(**b) for b in data["boxes"]], data["backend"], data["reason"], data.get("warning")


def yolo_reason() -> str:
    """The defect segmenter's measured test scores, read from its run reports (never typed in)."""
    report, check = YOLO_DIR / "eval_report.json", YOLO_DIR / "grade_check.json"
    if not report.exists():
        return "defects from the trained Diamant segmenter (no run report installed)"
    score = {s["metric"]: s for s in json.loads(report.read_text(encoding="utf-8"))["summary"]}["defect_mask_mAP50"]
    text = (f"defects from the trained Diamant segmenter: test mask mAP50 {score['value']} against a {score['target']} "
            f"target{'' if score['meets_target'] else ' (not met)'}")
    if check.exists():
        g = json.loads(check.read_text(encoding="utf-8"))
        text += (f"; per-potato grade accuracy {g['grading']['grade_accuracy']} against {g['target']['grade_accuracy']}"
                 f"{'' if g['meets_target'] else ' (not met)'}, always-C {g['grading']['majority_grade_baseline']['accuracy']}")
    return text


GRADE_KEPT_BAR = 0.8   # warn only where the size sweep measured that fewer than 80% of potatoes keep their full-size grade


def size_warning(widths: list[float]) -> str | None:
    """Warns when potatoes are narrower than the width at which the size sweep still measured GRADE_KEPT_BAR of them
    keeping their full-size grade; the widths and shares come from its report (never typed in). The sweep's own
    min_potato_px (768 px for 92%) is out of reach for the 1600 px photos the apps send, so it warned on every photo."""
    report = YOLO_DIR / "size_sweep.json"
    if not widths or not report.exists():
        return None
    by_size = {int(s): v for s, v in json.loads(report.read_text(encoding="utf-8"))["by_size"].items()}
    limit = min((s for s, v in by_size.items() if v["grade_kept"] >= GRADE_KEPT_BAR), default=max(by_size))
    small = [w for w in widths if w < limit]
    if not small:
        return None
    tested = max([s for s in by_size if s <= min(small)] or [min(by_size)])   # the sweep's width nearest below the smallest
    at = by_size[tested]
    return (f"{len(small)} of {len(widths)} potatoes are under {limit} px wide in this photo (the smallest is "
            f"{min(small):.0f} px). In validation photos shrunk until potatoes were {tested} px wide, {at['grade_kept']:.0%} "
            f"of {at['n']} potatoes kept their full-size grade, so this grade may miss or invent defects. For a grade that "
            "holds, photograph a few potatoes at a time, close up.")


# ---------------------------------------------------------------------------
# Grader
# ---------------------------------------------------------------------------


class OpticalCropGrader:
    def grade(self, request: GradeCropRequest) -> GradeCropResult:
        started = time.perf_counter()
        profile = CROP_PROFILES[request.crop]
        reasons_extra: list[str] = []
        warnings: list[str] = []
        assumed: list[str] = []
        if request.image_base64:
            image = decode_image(request.image_base64)
            # The image rules run on every photo: they refuse what is not a spread-out lot (a room, a screen) whichever
            # engine grades it, and they grade when this node has no trained detector or the detector finds no potato.
            classical = classical_cv(request, image)
            boxes = yolo_detect(request, image)
            remote = None
            if boxes is None and request.crop in YOLO_CROPS and model_server.configured():
                try:   # no weights on this node: the model server's copy of the same cascade
                    remote = remote_detect(request)
                    boxes = remote[0]
                except model_server.ModelServerError as exc:
                    reasons_extra.append(f"the trained detector on the model server was not used ({exc}), so the image "
                                         "rules graded this photo")
            if not boxes:   # None: no trained model for this crop; []: it found no potato, so the rules decide
                boxes, backend = classical, "classical-cv"
            elif remote is not None:
                backend, reason, warning = remote[1], remote[2], remote[3]
                reasons_extra.append(reason)
                warnings += [warning] if warning else []
            else:
                backend = f"ultralytics-yolo two-stage ({YOLO_DIR.name}: roi_best.pt + defect_best.pt)"
                reasons_extra.append(yolo_reason())
                # diameter_mm came from each potato's pixel area, so this gives back its width in pixels
                warning = size_warning([b.diameter_mm * image.size[0] / request.frame_mm for b in boxes])
                warnings += [warning] if warning else []
            if not boxes:
                raise ToolExecutionError("No produce detected; photograph the lot spread on a plain tarp under even light.")
            moisture = sum(profile.moisture_band) / 2
            assumed = ["estimated_moisture_pct"] + (["avg_diameter_mm", "undersized_pct"] if request.frame_width_mm is None else [])
            reasons_extra.append("moisture is the crop band prior: an RGB photo cannot measure moisture")
            if request.frame_width_mm is not None or backend != "classical-cv":
                reasons_extra.append(f"sizes assume the photo spans {request.frame_mm:g} mm across: a photo carries no scale")
            else:
                reasons_extra.append(f"no scale in the photo: sizes are judged against this lot, its median piece taken as a "
                                     f"typical {request.crop.value} ({profile.typical_mm:g} mm); choose the frame width for "
                                     "absolute sizes")
            source, frames, frame_size = "uploaded_image", 1, image.size
        else:
            preset = request.sample_preset or SamplePreset.FIELD_SWEEP
            boxes, moisture = simulate_sweep(request, preset)
            backend, source = "simulated-video-sweep", f"preset:{preset.value}"
            frames, frame_size = SWEEP_SECONDS * SWEEP_FPS, (FRAME_W, FRAME_H)
        metrics = summarize(request.crop, boxes, moisture)
        letter, reasons = assign_grade(request.crop, metrics)
        premium = price_premium(letter, metrics)
        certificate = issue_certificate(request, letter, metrics, backend, len(boxes), warnings)
        return GradeCropResult(
            crop=request.crop, district=request.district, source=source, inference_backend=backend,
            inspector_model_version=inspector_for(backend), frame_size=frame_size, video_frames_analyzed=frames,
            bounding_boxes=boxes, metrics=metrics, assigned_grade=EdgeGrade[letter], grade_letter=letter,
            grading_reasons=reasons + reasons_extra, warnings=warnings, assumed_metrics=assumed, price_premium_pct=premium,
            premium_basis="vs. an ungraded farm-gate lot; BAU trials report up to +32% seasonal income from grading + MAP packaging",
            digital_certificate=certificate, latency_ms=round((time.perf_counter() - started) * 1000, 1),
        )

    @staticmethod
    def verify(certificate: DigitalCertificate) -> CertificateVerification:
        return verify_certificate(certificate)

    @staticmethod
    def lookup(cert_id: str) -> DigitalCertificate | None:
        return _ISSUED.get(cert_id)


OPTICAL_GRADER = OpticalCropGrader()
