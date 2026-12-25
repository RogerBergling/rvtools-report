# syntax=docker/dockerfile:1

FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS build
WORKDIR /app
ENV CI=true

COPY package.json package-lock.json ./
# SheetJS is vendored and no install script is required for the static build.
RUN npm ci --ignore-scripts --no-audit --no-fund

COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src

RUN npm run build

FROM nginxinc/nginx-unprivileged:1.31-trixie@sha256:09b0d3eda2aa592d2487f284519419015cab010d7df16cd0fe224b585fc60eb6

LABEL org.opencontainers.image.title="RVTools Report" \
      org.opencontainers.image.description="Local-first RVTools reporting studio for customer-ready Word, PDF and draw.io deliverables." \
      org.opencontainers.image.source="https://github.com/RogerBergling/rvtools-report" \
      org.opencontainers.image.licenses="NOASSERTION"

USER root
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get upgrade -y && rm -rf /var/lib/apt/lists/*

COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD curl -fsS -o /dev/null http://127.0.0.1:8080/healthz || exit 1

# nginx-unprivileged runs as uid 101 and listens on 8080.
USER 101:101
