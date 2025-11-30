# Use official Node.js LTS image
FROM node:18-alpine

# Set working directory
WORKDIR /app

# Copy package.json and package-lock.json (if exists)
COPY package*.json ./

# Install dependencies
RUN npm install --production

# Copy the rest of the application
COPY . .

# Expose default port (optional, can be overridden)
EXPOSE 8080

# Default command (arguments can be passed via docker run)
ENTRYPOINT ["node", "monitor-arduino.js"]
