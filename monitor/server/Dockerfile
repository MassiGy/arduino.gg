FROM node:18-slim

# Create app directory
WORKDIR /app

# Copy dependency files
COPY package.json package-lock.json* ./

# Install dependencies
RUN npm install --production

# Copy source
COPY monitor-arduino.js .

# Default command; overridden at runtime
CMD ["node", "monitor-arduino.js"]
