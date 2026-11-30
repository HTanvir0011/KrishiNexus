"""The model server (app.py) on Modal (https://modal.com) as a web endpoint that scales to zero.

Deploy with publish.py, not directly: it assembles this folder with the backend code and the weights and passes that
folder in KNX_MODEL_SERVER_SRC.   <python with `modal` installed> deploy/model-server/publish.py modal

Billing: Modal's Starter plan includes $30 of compute a month and stops (never charges) without a card. A warm
container costs about $0.11 an hour (2 CPUs, which halve a photo's grading time to about 4 s against 0.5 CPU's 8 s;
2 GiB), so a judging day kept warm costs about $1, but warm around the clock it would pass the credit in under two
weeks: let it sleep outside judging.
"""

import os
from pathlib import Path

import modal

SRC = Path(os.environ.get("KNX_MODEL_SERVER_SRC", Path(__file__).resolve().parent))

image = (
    modal.Image.debian_slim(python_version="3.14")
    .apt_install("libgl1", "libglib2.0-0")   # OpenCV (pulled in by ultralytics) needs these
    .pip_install("torch", "torchvision", index_url="https://download.pytorch.org/whl/cpu")   # CPU only: no CUDA
    .pip_install_from_requirements(str(SRC / "requirements.lock"))
    .pip_install_from_requirements(str(SRC / "requirements-models.txt"))
    .env({"YOLO_CONFIG_DIR": "/tmp/ultralytics", "PYTHONUNBUFFERED": "1"})
    .add_local_dir(SRC / "backend", "/app/backend")
    .add_local_file(SRC / "app.py", "/app/app.py")
)
app = modal.App("krishinexus-models")


# scaledown_window: an idle container stays an hour (Modal's maximum), so a judge's next request after a pause does not
# wait for a cold start (a first photo took 50 s); each wake-up costs at most about $0.11 of idle time.
# max_containers caps the bill if the endpoint is hammered.
@app.function(image=image, cpu=2.0, memory=2048, scaledown_window=3600, timeout=150, max_containers=2)
@modal.concurrent(max_inputs=4)
@modal.asgi_app(label="krishinexus-models")
def web():  # type: ignore[no-untyped-def]
    import sys

    sys.path.insert(0, "/app")
    from app import app as server   # the FastAPI app; its lifespan loads the models before the first request

    return server
