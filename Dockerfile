FROM node:26-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
RUN npm i -g pnpm@12.24.0
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM node:26-slim
WORKDIR /app
COPY --from=build /app/.output ./.output
ENV NUXT_DATA_DIR=/data NODE_ENV=production PORT=3000
VOLUME /data
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
