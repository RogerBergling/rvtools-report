# syntax=docker/dockerfile:1

FROM node:26.15.0-alpine3.24 AS build
WORKDIR /app
ENV CI=true

COPY package.json package-lock.json ./
# SheetJS is vendored and no install script is required for the static build.
RUN npm ci --ignore-scripts --no-audit --no-fund

COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src

RUN npm run build

FROM nginxinc/nginx-unprivileged:1.31.7-alpine

LABEL org.opencontainers.image.title="RVTools Report" \
      org.opencontainers.image.description="Local-first RVTools reporting studio for customer-ready Word, PDF and draw.io deliverables." \
      org.opencontainers.image.source="https://github.com/RogerBergling/rvtools-report" \
      org.opencontainers.image.licenses="NOASSERTION"

COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1

# nginx-unprivileged runs as uid 101 and listens on 8080.
USER 101:101
