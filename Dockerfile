# ====================================================
#                     BUILD IMAGE
# ====================================================

FROM node:22.24.0-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS BUILD_IMAGE
ENV NODE_ENV=development

# Disable npm update message
RUN npm config set update-notifier false

# ====================================
# Install dependencies
# ====================================
WORKDIR /build

RUN apk add --no-cache git \
    && git config --global url."https://github.com/".insteadOf ssh://git@github.com/

COPY package*.json ./
COPY backend/package*.json backend/
COPY frontend/package*.json frontend/
RUN npm ci

# ====================================
# Copy and build
# ====================================

ENV NODE_ENV=production
ENV HEADLESS=true

# Backend must go first
COPY backend backend
RUN npm run --workspace=backend build

COPY frontend frontend
RUN npm run --workspace=frontend build
RUN mkdir -p backend/static/app/js/ && mv frontend/build/* backend/static/app/js/

# Cleanup
RUN rm -rf /build/backend/src

# ====================================
# Prune non-production dependencies
# ====================================
RUN npm prune --workspaces --omit=dev

# ====================================================
#                       APP IMAGE
# ====================================================

FROM node:22.24.0-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS APP_IMAGE
ENV NODE_ENV=production
ARG PARSER_IMAGE_REF=local
ENV PARSER_IMAGE_REF=$PARSER_IMAGE_REF

# Install headless JRE. The app does not use npm, npx or corepack at runtime,
# so remove them and the packages they bundle.
RUN apk upgrade --no-cache \
    && apk add --no-cache openjdk17-jre-headless \
    && rm -r /usr/local/lib/node_modules \
    && rm /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack

# ====================================
# Copy built files
# ====================================

WORKDIR /app

# Move built JS to static app
COPY --from=BUILD_IMAGE /build/backend /app

# Copy dependencies
COPY --from=BUILD_IMAGE /build/node_modules /app/node_modules

# ====================================
# Start
# ====================================

ENV PORT=80
EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/" || exit 1

CMD [ "node", "build/PagasaParserWeb.js" ]
