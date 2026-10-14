# One container that serves the built web app and the API on port 8787 with the seeded synthetic data.
# Webhook secrets come from the environment at run time (see docker-compose.yml); the seed step below
# signs its synthetic webhooks with throwaway secrets that are deleted before the stage ends.

FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
COPY contracts/package.json contracts/
COPY shared/package.json shared/
COPY ledger/package.json ledger/
COPY payments/package.json payments/
COPY reconciliation/package.json reconciliation/
COPY reports/package.json reports/
COPY simulator/package.json simulator/
COPY api/package.json api/
COPY web/package.json web/
COPY e2e/package.json e2e/
RUN npm ci
COPY . .
RUN node scripts/generate-env.mjs && npm run seed && rm .env && npm run build

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8787 \
    DATABASE_SNAPSHOT=/app/.data/demo.tar \
    WEB_DIST_DIR=/app/web/dist \
    DEMO_NOW=2026-10-13T02:00:00.000Z
WORKDIR /app
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/node_modules/@electric-sql ./node_modules/@electric-sql
COPY --from=build /app/api/dist ./api/dist
COPY --from=build /app/web/dist ./web/dist
COPY --from=build /app/.data/demo.tar ./.data/demo.tar
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD node -e "fetch('http://127.0.0.1:8787/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "api/dist/server.mjs"]
