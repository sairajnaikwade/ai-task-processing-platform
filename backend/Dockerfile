# ==========================================
# Stage 1: Dependencies Builder
# ==========================================
FROM node:20-alpine AS builder

WORKDIR /usr/src/app

# Copy dependency configuration
COPY package*.json ./

# Install all dependencies (including devDependencies)
RUN npm ci

# Copy application source code
COPY . .

# ==========================================
# Stage 2: Clean Production Runner
# ==========================================
FROM node:20-alpine AS runner

ENV NODE_ENV=production
WORKDIR /usr/src/app

# Copy dependency files
COPY package*.json ./

# Install only production dependencies
RUN npm ci --only=production && npm cache clean --force

# Copy application code from builder
COPY --from=builder /usr/src/app ./

# Set security context: run as non-root user
USER node

# Expose port (internal express server port)
EXPOSE 5000

# Set environment variables defaults
ENV PORT=5000

# Health check instructions for container runtime
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://localhost:' + (process.env.PORT || 5000) + '/health').then(r => { if (r.status !== 200) process.exit(1); }).catch(() => process.exit(1))"

CMD ["node", "server.js"]
