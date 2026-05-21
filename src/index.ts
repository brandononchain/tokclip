import "dotenv/config";
import { mkdirSync, existsSync } from "fs";
import cron from "node-cron";
import { PIPELINE_CONFIG, CHANNELS } from "./config.js";
import { log } from "./logger.js";
import { monitorChannels } from "./monitor.js";
import { downloadEpisode } from "./download.js";
import { transcribe, transcribeLocal } from "./transcribe.js";
import { detectClips } from "./detect.js";
import { extractAllClips } from "./extract.js";
import { enqueue, postNext, postBatch, loadQueue } from "./post.js";
import { loadArchive, markProcessed } from "./archive.js";
import type { Episode, ExtractedClip } from "./types.js";

// ─── Ensure directories exist ───

function ensureDirs(): void {
  const dirs = Object.values(PIPELINE_CONFIG.paths).filter((p) => !p.endsWith(".json"));
  for (const dir of dirs) {
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  }
}

// ─── Process a single episode through the full pipeline ───

async function processEpisode(episode: Episode): Promise<ExtractedClip[]> {
  log.info(`\n${"═".repeat(60)}`);
  log.info(`Processing: ${episode.channelName} — ${episode.title}`);
  log.info(`${"═".repeat(60)}`);

  try {
    // 1. Download
    const { videoPath, audioPath } = downloadEpisode(episode);

    // 2. Transcribe
    let transcript;
    if (process.env.OPENAI_API_KEY) {
      transcript = await transcribe(audioPath);
    } else {
      log.info("  No OPENAI_API_KEY — using local Whisper");
      transcript = transcribeLocal(audioPath);
    }

    // 3. Detect viral clips via Claude
    const detected = await detectClips(transcript, episode.channelName, episode.title);

    if (detected.length === 0) {
      log.warn("  No clips detected — skipping");
      markProcessed(loadArchive(), episode.id, 0);
      return [];
    }

    // 4. Extract clips (cut + crop + captions)
    const extracted = extractAllClips(videoPath, detected, transcript, episode);

    // 5. Mark as processed
    markProcessed(loadArchive(), episode.id, extracted.length);

    log.info(`  ✓ ${extracted.length} clips ready from this episode`);
    return extracted;
  } catch (err) {
    log.error(`  ✗ Failed to process episode: ${err}`);
    return [];
  }
}

// ─── Full pipeline run ───

async function runPipeline(maxEpisodes: number = 3): Promise<void> {
  log.info(`\n${"█".repeat(60)}`);
  log.info(`  UNFILTERED PIPELINE — ${new Date().toISOString()}`);
  log.info(`${"█".repeat(60)}\n`);

  // 1. Monitor for new episodes
  const episodes = await monitorChannels(1); // Tier 1 only for daily runs
  if (episodes.length === 0) {
    log.info("No new episodes found. Pipeline idle.");
    return;
  }

  // Process up to maxEpisodes per run
  const toProcess = episodes.slice(0, maxEpisodes);
  const allClips: ExtractedClip[] = [];

  for (const episode of toProcess) {
    const clips = await processEpisode(episode);
    allClips.push(...clips);
  }

  // Enqueue all clips for posting
  if (allClips.length > 0) {
    enqueue(allClips);
    log.info(`\n✓ Pipeline complete: ${allClips.length} new clips enqueued`);
  }

  // Auto-post the top 2 clips immediately (if posting is configured)
  if (process.env.UPLOAD_POST_API_KEY) {
    log.info("Auto-posting top 2 clips...");
    await postBatch(2);
  }
}

// ─── CLI Commands ───

async function main(): Promise<void> {
  ensureDirs();

  const args = process.argv.slice(2);
  const command = args[0] ?? "--run";

  switch (command) {
    case "--run":
    case "--pipeline": {
      // Run the full pipeline once
      const maxEp = parseInt(args[1] ?? "3");
      await runPipeline(maxEp);
      break;
    }

    case "--monitor": {
      // Just check for new episodes (dry run)
      const tier = args[1] ? (parseInt(args[1]) as 1 | 2 | 3) : undefined;
      const episodes = await monitorChannels(tier);
      for (const ep of episodes) {
        console.log(`  [T${ep.tier}] ${ep.channelName}: ${ep.title}`);
        console.log(`       ${ep.videoUrl} (${ep.publishedAt.toISOString()})`);
      }
      break;
    }

    case "--post": {
      // Post next clip(s) from queue
      const count = parseInt(args[1] ?? "1");
      await postBatch(count);
      break;
    }

    case "--queue": {
      // Show queue status
      const queue = loadQueue();
      console.log(`\nQueue: ${queue.length} clips\n`);
      for (const clip of queue) {
        console.log(`  [${clip.viralityScore}/10] ${clip.channelName} — "${clip.hook.substring(0, 60)}..."`);
        console.log(`         ${clip.topic} | ${Math.round(clip.duration)}s | ${clip.filePath}`);
      }
      break;
    }

    case "--cron": {
      // Run on a schedule (for long-running deployment)
      const schedule = process.env.CRON_SCHEDULE ?? "0 8,14,20 * * *";
      log.info(`Starting cron scheduler: ${schedule}`);
      log.info(`Channels: ${CHANNELS.filter((c) => c.tier === 1).length} Tier 1, ${CHANNELS.filter((c) => c.tier === 2).length} Tier 2`);

      // Run immediately on start
      await runPipeline();

      // Then schedule
      cron.schedule(schedule, async () => {
        await runPipeline();
      });

      // Also schedule posting 3x/day
      cron.schedule("0 9,13,19 * * *", async () => {
        log.info("Scheduled post run...");
        await postBatch(1);
      });

      log.info("Cron running. Press Ctrl+C to stop.");
      // Keep process alive
      await new Promise(() => {});
      break;
    }

    case "--process": {
      // Process a specific YouTube URL
      const url = args[1];
      if (!url) {
        console.error("Usage: --process <youtube-url>");
        process.exit(1);
      }

      const videoIdMatch = url.match(/(?:v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
      if (!videoIdMatch) {
        console.error("Invalid YouTube URL");
        process.exit(1);
      }

      const episode: Episode = {
        id: videoIdMatch[1],
        title: args[2] ?? "Manual Episode",
        channelName: args[3] ?? "Manual",
        channelId: "",
        videoUrl: url,
        publishedAt: new Date(),
        tier: 1,
      };

      const clips = await processEpisode(episode);
      if (clips.length > 0) enqueue(clips);
      break;
    }

    case "--help":
    default:
      console.log(`
UNFILTERED Pipeline — Automated Podcast Clip Engine

Commands:
  --run [max]         Run full pipeline (monitor → download → clip → queue)
  --monitor [tier]    Check for new episodes (dry run)
  --process <url>     Process a specific YouTube URL
  --post [count]      Post next clip(s) from queue
  --queue             Show current post queue
  --cron              Start scheduled pipeline (long-running)
  --help              Show this help

Examples:
  tsx src/index.ts --run              # Process up to 3 new episodes
  tsx src/index.ts --run 5            # Process up to 5
  tsx src/index.ts --monitor          # Just check what's new
  tsx src/index.ts --monitor 1        # Check Tier 1 only
  tsx src/index.ts --process "https://youtube.com/watch?v=xxx"
  tsx src/index.ts --post 2           # Post next 2 clips
  tsx src/index.ts --cron             # Run on schedule (deploy this)
      `);
      break;
  }
}

main().catch((err) => {
  log.error(`Pipeline crashed: ${err}`);
  process.exit(1);
});
