# syntax=docker/dockerfile:1
#
# Lenguini Schulserver: Situation Rooms mit eigenen Aufträgen der Lehrkräfte – alle Daten bleiben
# auf dem Server der Schule (Volume /daten). Kein Bücherregal von lenguini.com, keine Dienste Dritter.
#
#   docker build -t lenguini-schulserver .
#   Betrieb mit HTTPS: schulserver/docker-compose.yml – Anleitung in schulserver/README.md

# ── Bauen ─────────────────────────────────────────────────────────────────────────────────────
FROM node:24-bookworm-slim AS bau
WORKDIR /bau
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN node scripts/schule.mjs build

# ── Betrieb ───────────────────────────────────────────────────────────────────────────────────
FROM node:24-bookworm-slim
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_LENGUINI_SCHULE=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    LENGUINI_DATEN=/daten \
    TZ=Europe/Berlin
WORKDIR /app
# eigenständiger Server (mit public und statischen Dateien) und die zwei Skripte für den Betrieb:
# schule-ip.mjs (echte Geräteadressen für die Drosselung) und schule.mjs (Passwort-Link)
COPY --from=bau --chown=node:node /bau/.next/standalone ./
COPY --from=bau --chown=node:node /bau/scripts/schule-ip.mjs /bau/scripts/schule.mjs ./scripts/
RUN mkdir -p /daten && chown node:node /daten && chmod 700 /daten
USER node
VOLUME ["/daten"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/schule/status').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "--import=./scripts/schule-ip.mjs", "server.js"]
