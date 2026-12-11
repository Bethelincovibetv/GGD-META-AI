# Multi-stage production Dockerfile for Google Cloud Run
# Optimized for Baileys WhatsApp Web Socket + Node.js 22 LTS

FROM node:22-slim AS builder

WORKDIR /app

# Copy package configurations and npmrc
COPY package*.json .npmrc* ./
RUN npm install --legacy-peer-deps

# Copy source code and build React frontend
COPY . .
RUN npm run build

# Production runtime stage
FROM node:22-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

# Install production dependencies only
COPY package*.json .npmrc* ./
RUN npm install --omit=dev --legacy-peer-deps

# Copy built frontend assets, configuration, and server files
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src ./src
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/schema.sql ./schema.sql
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/.npmrc ./.npmrc

EXPOSE 8080

# Start server directly using Node 22 LTS
CMD ["node", "server.ts"]
