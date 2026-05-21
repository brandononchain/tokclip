import { execSync } from "child_process";
import { existsSync, mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import { randomUUID } from "crypto";
import { PIPELINE_CONFIG } from "./config.js";
import { log } from "./logger.js";
import type { DetectedClip, ExtractedClip, Episode } from "./types.js";
import type { Transcript, TranscriptSegment } from "./transcribe.js";

function formatTimestamp(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}.${ms.toString().padStart(3, "0")}`;
}

function formatSrtTimestamp(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")},${ms.toString().padStart(3, "0")}`;
}

/**
 * Generate SRT subtitle file from transcript segments within a clip range.
 */
function generateSRT(
  segments: TranscriptSegment[],
  clipStart: number,
  clipEnd: number
): string {
  const clipSegments = segments.filter(
    (s) => s.end > clipStart && s.start < clipEnd
  );

  let srt = "";
  let idx = 1;

  for (const seg of clipSegments) {
    const relStart = Math.max(0, seg.start - clipStart);
    const relEnd = Math.min(clipEnd - clipStart, seg.end - clipStart);

    // Split long segments into ~8 word chunks for TikTok-style captions
    const words = seg.text.split(" ");
    const chunkSize = 8;
    const segDuration = relEnd - relStart;
    const chunks: string[] = [];

    for (let i = 0; i < words.length; i += chunkSize) {
      chunks.push(words.slice(i, i + chunkSize).join(" "));
    }

    const chunkDuration = segDuration / chunks.length;

    for (let i = 0; i < chunks.length; i++) {
      const cStart = relStart + i * chunkDuration;
      const cEnd = relStart + (i + 1) * chunkDuration;

      srt += `${idx}\n`;
      srt += `${formatSrtTimestamp(cStart)} --> ${formatSrtTimestamp(cEnd)}\n`;
      srt += `${chunks[i].toUpperCase()}\n\n`;
      idx++;
    }
  }

  return srt;
}

/**
 * Build the caption for TikTok/Reels/Shorts posting.
 */
function buildCaption(clip: DetectedClip, episode: Episode): { caption: string; hashtags: string[] } {
  const hashtags = [
    ...PIPELINE_CONFIG.posting.hashtagsCore.slice(0, 3),
    ...PIPELINE_CONFIG.posting.hashtagsTrending,
    ...PIPELINE_CONFIG.posting.hashtagsBranded,
  ];

  const caption = `${clip.hook}\n\n📎 Via ${episode.channelName}\n\n${hashtags.join(" ")}`;

  return { caption, hashtags };
}

/**
 * Extract a single clip from source video with captions burned in.
 */
export function extractClip(
  videoPath: string,
  clip: DetectedClip,
  transcript: Transcript,
  episode: Episode
): ExtractedClip {
  const clipsDir = PIPELINE_CONFIG.paths.clips;
  if (!existsSync(clipsDir)) mkdirSync(clipsDir, { recursive: true });

  const clipId = randomUUID().substring(0, 8);
  const srtPath = join(clipsDir, `${clipId}.srt`);
  const rawClipPath = join(clipsDir, `${clipId}_raw.mp4`);
  const finalPath = join(clipsDir, `${clipId}.mp4`);

  // 1. Generate SRT subtitles
  const srt = generateSRT(transcript.segments, clip.startTime, clip.endTime);
  writeFileSync(srtPath, srt);

  // 2. Cut the clip from source (fast seek)
  log.info(`  Cutting clip ${clipId}: ${formatTimestamp(clip.startTime)} → ${formatTimestamp(clip.endTime)}`);
  execSync(
    `ffmpeg -ss ${clip.startTime} -to ${clip.endTime} ` +
    `-i "${videoPath}" ` +
    `-c:v libx264 -preset fast -crf 23 ` +
    `-c:a aac -b:a 128k ` +
    `"${rawClipPath}" -y`,
    { stdio: "pipe", timeout: 120_000 }
  );

  // 3. Crop to 9:16 vertical + burn in subtitles
  //    Center crop from landscape source → portrait
  //    Subtitles: white, bold, centered lower third with dark bg
  const subtitleFilter = `subtitles='${srtPath}':force_style='FontName=Arial,FontSize=14,Bold=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=3,Outline=2,Shadow=0,Alignment=2,MarginV=80'`;

  execSync(
    `ffmpeg -i "${rawClipPath}" ` +
    `-vf "crop=ih*9/16:ih,scale=${PIPELINE_CONFIG.clips.videoWidth}:${PIPELINE_CONFIG.clips.videoHeight},${subtitleFilter}" ` +
    `-c:v libx264 -preset fast -crf 22 ` +
    `-c:a aac -b:a 128k ` +
    `-movflags +faststart ` +
    `"${finalPath}" -y`,
    { stdio: "pipe", timeout: 120_000 }
  );

  // Clean up intermediate files
  try {
    execSync(`rm -f "${rawClipPath}"`);
  } catch { /* ignore */ }

  const { caption, hashtags } = buildCaption(clip, episode);
  const duration = clip.endTime - clip.startTime;

  log.info(`  ✓ Clip ${clipId} ready (${Math.round(duration)}s) → ${finalPath}`);

  return {
    id: clipId,
    episodeId: episode.id,
    episodeTitle: episode.title,
    channelName: episode.channelName,
    filePath: finalPath,
    startTime: clip.startTime,
    endTime: clip.endTime,
    duration,
    hook: clip.hook,
    topic: clip.topic,
    viralityScore: clip.viralityScore,
    caption,
    hashtags,
    createdAt: new Date(),
    posted: false,
  };
}

/**
 * Extract all detected clips from an episode.
 */
export function extractAllClips(
  videoPath: string,
  clips: DetectedClip[],
  transcript: Transcript,
  episode: Episode
): ExtractedClip[] {
  const results: ExtractedClip[] = [];

  for (const clip of clips) {
    try {
      const extracted = extractClip(videoPath, clip, transcript, episode);
      results.push(extracted);
    } catch (err) {
      log.error(`  Failed to extract clip: ${err}`);
    }
  }

  return results;
}
