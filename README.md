# UNFILTERED Pipeline

Automated podcast clip engine. Monitors YouTube channels, downloads new episodes, transcribes, detects viral moments with Claude, extracts clips with FFmpeg, and queues for multi-platform posting.

## Architecture

```
RSS Feeds → yt-dlp → Whisper → Claude → FFmpeg → Post Queue → TikTok/Reels/Shorts
```

## Quick Start

```bash
# Clone & install
git clone <your-repo>
cd unfiltered-pipeline
npm install

# Configure
cp .env.example .env
# Add your ANTHROPIC_API_KEY and OPENAI_API_KEY

# Check for new episodes (dry run)
npm run dev -- --monitor

# Process a specific video
npm run dev -- --process "https://youtube.com/watch?v=VIDEO_ID"

# Run full pipeline
npm run dev -- --run

# Check queue
npm run dev -- --queue

# Post next clip
npm run dev -- --post
```

## System Requirements

- Node.js 22+
- ffmpeg
- yt-dlp

```bash
# macOS
brew install ffmpeg yt-dlp

# Ubuntu/Debian
apt install ffmpeg
curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp && chmod +x /usr/local/bin/yt-dlp
```

## Commands

| Command | Description |
|---------|-------------|
| `--run [max]` | Full pipeline: monitor → download → transcribe → detect → clip → queue |
| `--monitor [tier]` | Check for new episodes without processing |
| `--process <url>` | Process a specific YouTube URL |
| `--post [count]` | Post next clip(s) from the queue |
| `--queue` | Show pending clips |
| `--cron` | Run on schedule (for deployment) |

## Deploy on Railway

```bash
# Install Railway CLI
npm i -g @railway/cli

# Login & deploy
railway login
railway init
railway up
```

Set env vars in Railway dashboard:
- `ANTHROPIC_API_KEY`
- `OPENAI_API_KEY`
- `CRON_SCHEDULE` (default: `0 8,14,20 * * *` = 8am, 2pm, 8pm)
- `UPLOAD_POST_API_KEY` (optional, for auto-posting)
- `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` (optional, for notifications)

## Deploy with Docker

```bash
docker build -t unfiltered .
docker run -d --env-file .env -v $(pwd)/data:/app/data unfiltered
```

## How It Works

1. **Monitor** — Polls YouTube RSS feeds for 16 podcast channels (10 Tier 1, 6 Tier 2)
2. **Download** — yt-dlp pulls the full episode video + extracts audio
3. **Transcribe** — OpenAI Whisper API (or local Whisper) generates timestamped transcript
4. **Detect** — Claude Sonnet analyzes transcript, identifies top 5 viral moments with timestamps
5. **Extract** — FFmpeg cuts clips, crops to 9:16 vertical, burns in styled captions
6. **Queue** — Clips are ranked by virality score and queued for posting
7. **Post** — Upload-Post API distributes to TikTok, Reels, and Shorts simultaneously

## Costs

| Service | Cost |
|---------|------|
| Railway hosting | ~$5/mo |
| OpenAI Whisper API | ~$0.006/min (~$0.36/hr episode) |
| Claude Sonnet API | ~$0.01/episode |
| Upload-Post (posting) | $29/mo |
| **Total** | **~$35-40/mo** |

## Adding Channels

Edit `src/config.ts` → `CHANNELS` array. Add the channel's RSS feed URL:
```
https://www.youtube.com/feeds/videos.xml?channel_id=CHANNEL_ID
```

Find any channel's ID: visit channel page → View Page Source → Ctrl+F "channel_id=".
