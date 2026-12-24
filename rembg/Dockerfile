FROM python:3.12-slim
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
ARG REMBG_MODEL=isnet-general-use
ENV REMBG_MODEL=${REMBG_MODEL} U2NET_HOME=/models
# Download the model at build time so the first request doesn't hit the network.
RUN python -c "import os; from rembg import new_session; new_session(os.environ['REMBG_MODEL']); new_session('u2net_cloth_seg')"
COPY app.py .
EXPOSE 8000
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]
