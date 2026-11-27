FROM python:3.12-slim

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

# Install uv for fast Python package management
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

WORKDIR /workspace/backend

# Copy dependency specifications and package files
COPY pyproject.toml README.md ./
COPY app ./app

# Install dependencies into system environment
RUN uv pip install --system -e .

# Copy remaining application source (alembic, scripts, tests)
COPY . .

ENV PYTHONUNBUFFERED=1 \
    PYTHONPATH=/workspace/backend

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
