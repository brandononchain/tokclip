import axios from "axios";
import { readFileSync, writeFileSync, existsSync, renameSync, mkdirSync } from "fs";
import { join } from "path";
import { PIPELINE_CONFIG } from "./config.js";
import { log } from "./logger.js";
import type { ExtractedClip } from "./types.js";

const QUEUE_PATH = join(PIPELINE_CONFIG.paths.data, "post-queue.json");

// ─── Queue Management ───

export function loadQueue(): ExtractedClip[] {
  if (!existsSync(QUEUE_PATH)) return [];
  try {
    return JSON.parse(readFileSync(QUEUE_PATH, "utf-8"));
  } catch {
    return [];
  }
}

export function saveQueue(queue: ExtractedClip[]): void {
  const dir = PIPELINE_CONFIG.paths.data;
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(QUEUE_PATH, JSON.stringify(queue, null, 2));
}

export function enqueue(clips: ExtractedClip[]): void {
  const queue = loadQueue();
  queue.push(...clips);
  saveQueue(queue);
  log.info(`Enqueued ${clips.length} clips (${queue.length} total in queue)`);
}

// ─── Upload-Post.com Integration ───

async function postViaUploadPost(clip: ExtractedClip): Promise<boolean> {
  const apiKey = process.env.UPLOAD_POST_API_KEY;
  if (!apiKey) {
    log.warn("UPLOAD_POST_API_KEY not set — skipping auto-post");
    return false;
  }

  try {
    const videoBuffer = readFileSync(clip.filePath);
    const base64Video = videoBuffer.toString("base64");

    const response = await axios.post(
      "https://api.upload-post.com/v1/posts",
      {
        video: base64Video,
        caption: clip.caption,
        platforms: PIPELINE_CONFIG.posting.platforms,
        schedule: null, // post immediately; or pass ISO date string
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        timeout: 120_000,
        maxBodyLength: 300_000_000, // 300MB
      }
    );

    log.info(`  ✓ Posted via Upload-Post: ${response.data?.id ?? "ok"}`);
    return true;
  } catch (err) {
    log.error(`  Upload-Post failed: ${err}`);
    return false;
  }
}

// ─── Notification ───

async function sendNotification(clip: ExtractedClip, success: boolean): Promise<void> {
  // Telegram
  const telegramToken = process.env.TELEGRAM_BOT_TOKEN;
  const telegramChat = process.env.TELEGRAM_CHAT_ID;

  if (telegramToken && telegramChat) {
    const status = success ? "✅ POSTED" : "📋 QUEUED (manual post needed)";
    const msg = [
      `${status}`,
      ``,
      `📎 ${clip.channelName}`,
      `🎯 ${clip.hook.substring(0, 100)}`,
      `📊 Virality: ${clip.viralityScore}/10`,
      `⏱️ ${Math.round(clip.duration)}s`,
      `🏷️ ${clip.topic}`,
    ].join("\n");

    try {
      await axios.post(
        `https://api.telegram.org/bot${telegramToken}/sendMessage`,
        { chat_id: telegramChat, text: msg, parse_mode: "Markdown" },
        { timeout: 10_000 }
      );
    } catch { /* non-critical */ }
  }

  // Discord
  const discordWebhook = process.env.DISCORD_WEBHOOK_URL;
  if (discordWebhook) {
    try {
      await axios.post(
        discordWebhook,
        {
          content: `${success ? "✅" : "📋"} **${clip.channelName}** — "${clip.hook.substring(0, 80)}..." [${clip.viralityScore}/10]`,
        },
        { timeout: 10_000 }
      );
    } catch { /* non-critical */ }
  }
}

// ─── Post next clip from queue ───

export async function postNext(): Promise<ExtractedClip | null> {
  const queue = loadQueue();
  if (queue.length === 0) {
    log.info("Post queue is empty");
    return null;
  }

  // Take highest virality score first
  queue.sort((a, b) => b.viralityScore - a.viralityScore);
  const clip = queue.shift()!;
  saveQueue(queue);

  log.info(`Posting clip: "${clip.hook.substring(0, 60)}..." [${clip.viralityScore}/10]`);

  const success = await postViaUploadPost(clip);

  // Move to posted directory
  const postedDir = PIPELINE_CONFIG.paths.posted;
  if (!existsSync(postedDir)) mkdirSync(postedDir, { recursive: true });

  try {
    if (existsSync(clip.filePath)) {
      const postedPath = join(postedDir, `${clip.id}.mp4`);
      renameSync(clip.filePath, postedPath);
      clip.filePath = postedPath;
    }
  } catch { /* ignore */ }

  clip.posted = true;
  await sendNotification(clip, success);

  if (!success) {
    log.info(`  Clip saved to ${clip.filePath} — post manually or configure Upload-Post`);
  }

  return clip;
}

/**
 * Post multiple clips with a delay between each (for scheduling throughout the day).
 */
export async function postBatch(count: number, delayMs: number = 0): Promise<ExtractedClip[]> {
  const posted: ExtractedClip[] = [];

  for (let i = 0; i < count; i++) {
    const clip = await postNext();
    if (!clip) break;
    posted.push(clip);

    if (delayMs > 0 && i < count - 1) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  return posted;
}
