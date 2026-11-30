"""Assemble the model server (this folder + the backend code + the trained weights) and deploy it.

    <python with modal installed> deploy/model-server/publish.py modal
    backend/.venv/Scripts/python deploy/model-server/publish.py cloud-run [--project P] [--region asia-southeast1]
    backend/.venv/Scripts/python deploy/model-server/publish.py hf <hf-user>/krishinexus-models
    backend/.venv/Scripts/python deploy/model-server/publish.py dry-run

modal deploys modal_app.py with this machine's Modal login (`pip install modal`, `modal token new`); no card needed.
cloud-run builds the Dockerfile with Cloud Build and deploys the service `krishinexus-models` with this machine's gcloud
login (`gcloud auth login`); the project needs billing enabled. hf uploads a Docker Space with this machine's Hugging
Face login (`hf auth login`); Docker Spaces need a PRO account. dry-run only assembles the folder and lists it.
"""

from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
BACKEND = ROOT / "backend"
# The trained weights the server runs, with the run reports the detector's reasons and warnings are read from.
MODEL_FILES = [
    "models/yolo/run2/roi_best.pt", "models/yolo/run2/defect_best.pt", "models/yolo/run2/eval_report.json",
    "models/yolo/run2/grade_check.json", "models/yolo/run2/size_sweep.json",
]
MODEL_FOLDERS = ["models/whisper/krishi-whisper-bn-v1-ct2-int8", "models/retrieval/krishi-dialect-e5-small-v1"]
SKIP = shutil.ignore_patterns(".venv", ".state", "__pycache__", "models", "tests", "*.pyc", ".env", "Dockerfile", ".dockerignore")
SERVICE = "krishinexus-models"
# All three models loaded and used once peak near 1.4 GB; 4 GiB (the most 1 vCPU allows) leaves room for concurrent
# requests. Scales to zero when idle, and is billed only while it starts or serves.
CLOUD_RUN_FLAGS = ["--port", "7860", "--memory", "4Gi", "--cpu", "1", "--min-instances", "0", "--max-instances", "2",
                   "--concurrency", "4", "--timeout", "120", "--cpu-boost", "--allow-unauthenticated"]


def assemble(out: Path) -> list[Path]:
    for name in ("Dockerfile", "README.md", "app.py", "requirements-models.txt"):
        shutil.copy2(HERE / name, out / name)
    shutil.copy2(BACKEND / "requirements.lock", out / "requirements.lock")
    shutil.copytree(BACKEND, out / "backend", ignore=SKIP)
    for rel in MODEL_FILES:
        (out / "backend" / rel).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(BACKEND / rel, out / "backend" / rel)
    for rel in MODEL_FOLDERS:
        shutil.copytree(BACKEND / rel, out / "backend" / rel)
    return sorted(p for p in out.rglob("*") if p.is_file())


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    sub = parser.add_subparsers(dest="target", required=True)
    sub.add_parser("modal")
    run = sub.add_parser("cloud-run")
    run.add_argument("--project", help="Google Cloud project id (default: gcloud's current project)")
    run.add_argument("--region", default="asia-southeast1", help="Singapore, next to the Render demo")
    sub.add_parser("hf").add_argument("repo_id", help="<hf-user>/<space-name>")
    sub.add_parser("dry-run")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        files = assemble(Path(tmp))
        print(f"{len(files)} files, {sum(f.stat().st_size for f in files) / 2**20:.1f} MiB")
        for f in files:
            if f.stat().st_size > 1_000_000:
                print(f"  {f.relative_to(tmp)}  {f.stat().st_size / 2**20:.1f} MiB")
        if args.target == "modal":
            subprocess.run([sys.executable, "-m", "modal", "deploy", str(HERE / "modal_app.py")], check=True,
                           env={**os.environ, "KNX_MODEL_SERVER_SRC": tmp})
        elif args.target == "cloud-run":
            gcloud = shutil.which("gcloud") or shutil.which("gcloud.cmd")
            if not gcloud:
                raise SystemExit("gcloud not found: install the Google Cloud CLI and run `gcloud auth login`")
            command = [gcloud, "run", "deploy", SERVICE, "--source", tmp, "--region", args.region, *CLOUD_RUN_FLAGS,
                       "--quiet"]
            if args.project:
                command += ["--project", args.project]
            subprocess.run(command, check=True)
        elif args.target == "hf":
            from huggingface_hub import HfApi

            api = HfApi()
            api.create_repo(args.repo_id, repo_type="space", space_sdk="docker", private=False, exist_ok=True)
            api.upload_folder(repo_id=args.repo_id, repo_type="space", folder_path=tmp,
                              commit_message="KrishiNexus model server: detector, speech-to-text, dialect retriever")
            print(f"uploaded: https://huggingface.co/spaces/{args.repo_id}")


if __name__ == "__main__":
    main()
