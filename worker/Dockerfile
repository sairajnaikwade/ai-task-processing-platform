# ==========================================
# Stage 1: Build Dependencies
# ==========================================
FROM python:3.11-slim AS builder

WORKDIR /usr/src/app

# Install build utilities if compiling native dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Set up virtual environment
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# ==========================================
# Stage 2: Production Runtime
# ==========================================
FROM python:3.11-slim AS runner

# Prevent Python from writing pyc files and buffer outputs for instant logging
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PATH="/opt/venv/bin:$PATH"

WORKDIR /usr/src/app

# Copy virtual env and application files
COPY --from=builder /opt/venv /opt/venv
COPY . .

# Create and switch to a secure, non-privileged system user
RUN groupadd -g 10001 workers && \
    useradd -r -u 10001 -g workers -d /usr/src/app workeruser && \
    chown -R workeruser:workers /usr/src/app

USER workeruser

# Run Python worker script
CMD ["python", "worker.py"]
