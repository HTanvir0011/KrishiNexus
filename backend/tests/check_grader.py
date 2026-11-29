"""Self-check for photo grading's plausibility rule (edge_node.optical_grader.not_a_lot) through POST /edge/grade-crop:
spread-out lots (even, mixed sizes, elongated chilies, a crate with bruised and rotten pieces) are graded on the
classical-CV path, and a cluttered scene of irregular, very different blobs is refused with 422.
Run: cd backend && .venv/Scripts/python -m tests.check_grader"""

from starlette.testclient import TestClient

from edge_node import optical_grader
from main import app
from tests.photos import photo


optical_grader.yolo_detect = lambda *a, **k: None   # always the classical-CV path, as on the hosted node
with TestClient(app) as client:
    def grade(kind: str, crop: str = "Brinjal"):
        return client.post("/edge/grade-crop", json={"crop": crop, "image_base64": photo(kind)})

    for kind, crop in (("even", "Brinjal"), ("mixed", "Brinjal"), ("chili", "Green Chili"), ("crate", "Brinjal")):
        res = grade(kind, crop)
        assert res.status_code == 200, (kind, res.status_code, res.text[:200])
        assert len(res.json()["bounding_boxes"]) >= 12, (kind, len(res.json()["bounding_boxes"]))
    crate = grade("crate").json()
    labels = [b["class_label"] for b in crate["bounding_boxes"]]
    assert labels.count("uniform_A") >= 10 and "fungal_blight" in labels, labels
    refused = grade("clutter")
    assert refused.status_code == 422 and "No produce detected" in refused.text, (refused.status_code, refused.text[:200])

    # The result names the engine that graded, never the trained model by default, and says which metrics were assumed.
    assert crate["inference_backend"] == "classical-cv" and crate["inspector_model_version"] == optical_grader.CLASSICAL_INSPECTOR
    assert crate["digital_certificate"]["inspector_model_version"] == optical_grader.CLASSICAL_INSPECTOR
    assert crate["assumed_metrics"] == ["estimated_moisture_pct", "avg_diameter_mm", "undersized_pct"], crate["assumed_metrics"]
    scaled = client.post("/edge/grade-crop", json={"crop": "Brinjal", "image_base64": photo("even"), "frame_width_mm": 900}).json()
    assert scaled["assumed_metrics"] == ["estimated_moisture_pct"], scaled["assumed_metrics"]
    sample = client.post("/edge/grade-crop", json={"crop": "Brinjal", "sample_preset": "high_grade_harvest"}).json()
    assert sample["inspector_model_version"] == optical_grader.SAMPLE_INSPECTOR and sample["assumed_metrics"] == []

    # A trained detector that finds no potato hands the photo to the image rules instead of refusing it ...
    optical_grader.yolo_detect = lambda *a, **k: []
    fallback = grade("even", "Cardinal Potato")
    assert fallback.status_code == 200 and fallback.json()["inference_backend"] == "classical-cv", fallback.text[:200]
    # ... and one that "finds" potatoes in a room is still refused: the lot check runs first, whichever engine grades.
    fake = optical_grader.BoundingBox(object_id=1, box=(0, 0, 10, 10), class_label="uniform_A", confidence=0.5,
                                      diameter_mm=60, defect_area_pct=0)
    optical_grader.yolo_detect = lambda *a, **k: [fake]
    assert grade("clutter", "Cardinal Potato").status_code == 422
    assert optical_grader.inspector_for("ultralytics-yolo two-stage (run2)") == optical_grader.INSPECTOR_MODEL_VERSION
print("grader: all checks passed")
