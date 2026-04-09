FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install production dependencies
RUN npm ci --omit=dev

# Copy built application
COPY dist/ ./dist/
COPY src/knowledge/ ./src/knowledge/

# Create logs directory
RUN mkdir -p logs

# Set environment variables
ENV NODE_ENV=production
ENV KNOWLEDGE_BASE_PATH=./src/knowledge
ENV DEFAULT_BUSINESS_LINE=dragon2028
ENV LOG_LEVEL=info
ENV TRANSPORT=http
ENV PORT=3101

# Expose HTTP port for SSE transport
EXPOSE 3101

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/health || exit 1

# Run the application
CMD ["node", "dist/server.js"]
