# Use official Node.js LTS image
FROM node:18-slim

# Set working directory
WORKDIR /app

# Copy package.json and package-lock.json
COPY package*.json ./

# Install dependencies
RUN npm install --production

# Install necessary tools for serialport compilation
RUN apt-get update && apt-get install -y \
    build-essential \
    python3 \
    git \
    && rm -rf /var/lib/apt/lists/*

# Copy application code
COPY . .

# Expose ports (HTTP and monitoring)
EXPOSE 3000 3001

# Ensure environment variables are loaded from host
ENV DOTENV_CONFIG_PATH=../../.env

# Run the app
ENTRYPOINT ["node", "server.js"]
