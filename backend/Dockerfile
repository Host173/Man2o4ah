FROM node:26-bookworm-slim AS build

WORKDIR /app
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

COPY package.json package-lock.json ./
RUN npm ci
COPY nest-cli.json tsconfig.json tsconfig.build.json ./
COPY src ./src
COPY seed-data ./seed-data
RUN npm run build && npm prune --omit=dev --ignore-scripts

FROM node:26-bookworm-slim AS runtime

ARG RELEASE_SHA=local
WORKDIR /app
ENV NODE_ENV=production \
    APP_RELEASE_SHA=${RELEASE_SHA} \
    PORT=8080 \
    UPLOAD_DIR=/home/uploads \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /ms-playwright /ms-playwright
RUN node node_modules/playwright/cli.js install-deps chromium \
    && apt-get clean \
    && mkdir -p /home/uploads
COPY --from=build /app/dist ./dist
COPY --from=build /app/seed-data ./seed-data

EXPOSE 8080
CMD ["node", "dist/main.js"]
