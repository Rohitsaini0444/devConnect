
FROM node:22-alpine

WORKDIR /app

# Copy dependency files
COPY package*.json ./

# Install production dependencies
RUN npm ci --omit=dev

# Copy application source
COPY . .

# Production environment
ENV NODE_ENV=production

# Change if your application uses another port
EXPOSE 3000

# Start Express application
CMD ["npm", "start"]

# Health check configuration
# TODO: Uncomment the following lines to enable health checks for the container.
# HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
#   CMD node -e "require('http').get('http://127.0.0.1:3000/health', r => process.exit(r.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))"
