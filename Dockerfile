FROM node:22-bookworm-slim AS frontend-build
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-bookworm-slim AS node-runtime

FROM python:3.12-slim-bookworm AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends libstdc++6 ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY --from=node-runtime /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend/ backend/
COPY scripts/serve.py scripts/serve.py
COPY --from=frontend-build /build/frontend/.next/standalone/ frontend/
COPY --from=frontend-build /build/frontend/.next/static/ frontend/.next/static/
COPY --from=frontend-build /build/frontend/public/ frontend/public/
COPY docs/*LICENSE.txt docs/ONNXRUNTIME-ThirdPartyNotices.txt frontend/public/licenses/
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PYTHONUNBUFFERED=1 \
    FLEXAI_DATA_DIR=/var/data/flexai AUTO_CREATE_DB=false COOKIE_SECURE=true PORT=10000
EXPOSE 10000
CMD ["python", "scripts/serve.py"]
