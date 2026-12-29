FROM node:24-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
ARG VITE_REEF_DEFAULT_QUALITY=""
ENV VITE_REEF_DEFAULT_QUALITY=${VITE_REEF_DEFAULT_QUALITY}
COPY . .
RUN npm run build

FROM node:24-alpine AS runtime

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    REEF_CONFIG_PATH=/var/lib/reef-control/reef-config.json \
    REEF_DEFAULT_QUALITY=

WORKDIR /app
COPY --from=build --chown=node:node /app/.output ./.output
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
