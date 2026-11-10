# Jotno production image: one image, three processes (api, worker, web) chosen by the compose command.
# Bun runs the API and worker from source; the web app is built once here.
FROM oven/bun:1.4.4-debian AS base
WORKDIR /app
# pdftoppm (PDF pages → images) for the upload worker; sharp ships its own libvips
RUN apt-get update \
  && apt-get install -y --no-install-recommends poppler-utils ca-certificates \
  && rm -rf /var/lib/apt/lists/*

FROM base AS deps
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY packages/db/package.json packages/db/
COPY packages/ai/package.json packages/ai/
RUN bun install --frozen-lockfile

FROM deps AS build
COPY . .
RUN cd apps/web && bun run build

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /app /app
# never run as root
RUN useradd --system --uid 10001 jotno && chown -R jotno /app/apps/web/dist
USER jotno
EXPOSE 3000 3001
CMD ["bun", "run", "apps/api/src/index.ts"]
