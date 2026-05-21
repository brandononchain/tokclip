import { execSync } from "child_process";
import { existsSync, mkdirSync } from "fs";
import { join } from "path";
import { PIPELINE_CONFIG } from "./config.js";
import { log } from "./logger.js";
import type { Episode } from "./types.js";

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]/g, "_").substring(0, 80);
}

export interface DownloadResult {
  videoPath: string;
  audioPath: string;
  episode: Episode;
}

export function downloadEpisode(episode: Episode): DownloadResult {
  const rawDir = PIPELINE_CONFIG.paths.raw;
  if (!existsSync(rawDir)) mkdirSync(rawDir, { recursive: true });

  const baseName = `${sanitizeFilename(episode.channelName)}_${episode.id}`;
  const videoPath = join(rawDir, `${baseName}.mp4`);
  const audioPath = join(rawDir, `${baseName}.mp3`);

  // Download video (1080p max)
  if (!existsSync(videoPath)) {
    log.info(`Downloading video: ${episode.title}`);
    try {
      execSync(
        `yt-dlp -f "bestvideo[height<=1080]+bestaudio/best[height<=1080]" ` +
        `--merge-output-format mp4 ` +
        `--no-playlist ` +
        `--socket-timeout 30 ` +
        `-o "${videoPath}" ` +
        `"${episode.videoUrl}"`,
        { stdio: "pipe", timeout: 600_000 } // 10 min timeout
      );
      log.info(`  Video saved: ${videoPath}`);
    } catch (err) {
      log.error(`  Failed to download video: ${err}`);
      throw err;
    }
  } else {
    log.info(`  Video already exists: ${videoPath}`);
  }

  // Extract audio for transcription
  if (!existsSync(audioPath)) {
    log.info(`  Extracting audio...`);
    try {
      execSync(
        `ffmpeg -i "${videoPath}" -vn -acodec libmp3lame -q:a 2 "${audioPath}" -y`,
        { stdio: "pipe", timeout: 300_000 }
      );
    } catch (err) {
      log.error(`  Failed to extract audio: ${err}`);
      throw err;
    }
  }

  return { videoPath, audioPath, episode };
}

/**
 * Download just a section of a video (for trend-riding — grab a specific timestamp range)
 */
export function downloadSection(
  videoUrl: string,
  startTime: string,
  endTime: string,
  outputPath: string
): void {
  log.info(`Downloading section ${startTime}-${endTime}`);
  execSync(
    `yt-dlp --download-sections "*${startTime}-${endTime}" ` +
    `-f "bestvideo[height<=1080]+bestaudio/best[height<=1080]" ` +
    `--merge-output-format mp4 ` +
    `-o "${outputPath}" ` +
    `"${videoUrl}"`,
    { stdio: "pipe", timeout: 300_000 }
  );
}
