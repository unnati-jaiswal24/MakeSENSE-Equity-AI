FROM node:24-bookworm-slim AS frontend
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM node:24-bookworm-slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 python3-venv openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci

COPY server/requirements.txt ./
RUN python3 -m venv /opt/makesense-venv \
    && /opt/makesense-venv/bin/pip install --no-cache-dir -r requirements.txt

COPY server/ ./
RUN npx prisma generate --config prisma7.config.ts
COPY --from=frontend /app/client/dist /app/client/dist

ENV NODE_ENV=production
ENV PYTHON_BIN=/opt/makesense-venv/bin/python
CMD ["npm", "start"]
