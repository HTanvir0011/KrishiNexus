# KrishiNexus model server for Google Cloud Run or a Hugging Face Docker Space (publish.py assembles this folder with
# backend/ and the weights, then deploys it).
# CPU only: torch comes from PyTorch's CPU index, so the image carries no CUDA libraries.
FROM python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    YOLO_CONFIG_DIR=/tmp/ultralytics

# OpenCV (pulled in by ultralytics) needs these shared libraries.
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.lock requirements-models.txt ./
RUN pip install --index-url https://download.pytorch.org/whl/cpu torch torchvision \
    && pip install -r requirements.lock -r requirements-models.txt
COPY backend/ ./backend/
COPY app.py ./

# Spaces run the container as user 1000.
RUN useradd --create-home --uid 1000 user && chown -R user /app
USER user
EXPOSE 7860
CMD ["python", "-m", "uvicorn", "app:app", "--host", "0.0.0.0", "--port", "7860"]
