FROM node:20-alpine AS build

WORKDIR /app

# npm ci installs exactly what package-lock.json lists (with integrity hashes), so a changed or
# malicious package version can't sneak in at build time. [T4]
COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json ./
COPY openapi.yaml ./
COPY src ./src

RUN npm run build && npm prune --omit=dev

FROM node:20-alpine AS runtime


WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/build ./build
COPY --from=build /app/openapi.yaml ./openapi.yaml

# Run as the unprivileged "node" user, not root: a compromise can't take over the container. [T3]
RUN mkdir -p /app/logs && chown node:node /app/logs
USER node

EXPOSE 3000

CMD ["node", "build/index.js"]
