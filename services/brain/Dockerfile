# JIKO brain — core image (fallbacks active; see README for the ML image).
# For real ML backends build with: --build-arg REQUIREMENTS=requirements-ml.txt
FROM python:3.12-slim

ARG REQUIREMENTS=requirements.txt
WORKDIR /srv/brain

COPY requirements.txt requirements-ml.txt ./
RUN pip install --no-cache-dir -r ${REQUIREMENTS}

COPY app ./app
RUN useradd --create-home jiko && chown -R jiko /srv/brain
USER jiko

ENV OLLAMA_URL=http://host.docker.internal:11434 \
    OLLAMA_MODEL=llama3.2 \
    PYTHONUNBUFFERED=1

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s \
  CMD python -c "import os,urllib.request; urllib.request.urlopen('http://127.0.0.1:'+os.environ.get('PORT','8000')+'/health', timeout=2)"

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
