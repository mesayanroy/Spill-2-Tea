# Realtime server. Build from the repo root. Needs a host that keeps WebSockets open.
FROM node:26.15.1-slim
WORKDIR /app
RUN npm install -g pnpm@12.9.1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --filter @s2t/server... --prod
COPY packages/shared packages/shared
COPY apps/server apps/server
ENV NODE_ENV=production TRUST_PROXY=1 DATA_FILE=/data/homes.json
VOLUME /data
EXPOSE 2567
WORKDIR /app/apps/server
CMD ["node", "--import", "tsx", "src/index.ts"]
