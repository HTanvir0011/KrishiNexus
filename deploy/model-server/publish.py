"""Assemble the model server Space (this folder + the backend code + the trained weights) and upload it to Hugging Face.

    backend/.venv/Scripts/python deploy/model-server/publish.py <hf-user>/krishinexus-models [--dry-run]

Uses the Hugging Face login of this machine (`hf auth login`). Creates the Space as a public Docker Space if it does not
exist. --dry-run only assembles the folder and prints what would be uploaded.
"""

from __future__ import annotations

import argparse
import shutil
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
    parser.add_argument("repo_id", help="<hf-user>/<space-name>, e.g. tanvir/krishinexus-models")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        files = assemble(Path(tmp))
        total = sum(f.stat().st_size for f in files)
        print(f"{len(files)} files, {total / 2**20:.1f} MiB")
        for f in files:
            if f.stat().st_size > 1_000_000:
                print(f"  {f.relative_to(tmp)}  {f.stat().st_size / 2**20:.1f} MiB")
        if args.dry_run:
            return
        from huggingface_hub import HfApi

        api = HfApi()
        api.create_repo(args.repo_id, repo_type="space", space_sdk="docker", private=False, exist_ok=True)
        api.upload_folder(repo_id=args.repo_id, repo_type="space", folder_path=tmp,
                          commit_message="KrishiNexus model server: detector, speech-to-text, dialect retriever")
        print(f"uploaded: https://huggingface.co/spaces/{args.repo_id}")


if __name__ == "__main__":
    main()
