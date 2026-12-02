
FROM node:22-bookworm-slim

# Install Python
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    && rm -rf /var/lib/apt/lists/*

# Application directory
WORKDIR /app

# Install Node.js dependencies
COPY backend/package*.json ./backend/

WORKDIR /app/backend
RUN npm ci --omit=dev

# Copy the complete project
WORKDIR /app
COPY . .

# Install Python dependencies
RUN python3 -m pip install \
    --break-system-packages \
    --no-cache-dir \
    -r ml/requirements.txt

# Start application
WORKDIR /app/backend

ENV PYTHON_PATH=python3

CMD ["npm", "start"]
