FROM node:22-slim

# Install system deps: ffmpeg, yt-dlp, python (for whisper fallback)
RUN apt-get update && apt-get install -y \
  ffmpeg \
  python3 \
  python3-pip \
  curl \
  && curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp \
  && chmod a+rx /usr/local/bin/yt-dlp \
  && apt-get clean \
  && rm -rf /var/lib/apt/lists/*

# Optional: install local whisper (comment out if using OpenAI API only)
# RUN pip3 install --break-system-packages openai-whisper

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY tsconfig.json ./
COPY src/ ./src/

RUN npm run build

# Create data directories
RUN mkdir -p data/raw data/clips data/edited data/posted

# Default: run on cron schedule
CMD ["node", "dist/index.js", "--cron"]
