import { readFileSync, writeFileSync, existsSync } from "fs";
import { join, dirname, basename } from "path";
import OpenAI from "openai";
import { execSync } from "child_process";
import { log } from "./logger.js";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
}

export interface Transcript {
  fullText: string;
  segments: TranscriptSegment[];
  duration: number;
}

/**
 * Split audio into chunks for Whisper API (25MB limit).
 * Returns array of chunk file paths.
 */
function splitAudio(audioPath: string, chunkMinutes: number = 10): string[] {
  const dir = dirname(audioPath);
  const base = basename(audioPath, ".mp3");
  const chunks: string[] = [];

  // Get total duration
  const durationStr = execSync(
    `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${audioPath}"`,
    { encoding: "utf-8" }
  ).trim();
  const totalDuration = parseFloat(durationStr);
  const chunkSeconds = chunkMinutes * 60;

  if (totalDuration <= chunkSeconds) {
    return [audioPath]; // no split needed
  }

  let offset = 0;
  let idx = 0;
  while (offset < totalDuration) {
    const chunkPath = join(dir, `${base}_chunk${idx}.mp3`);
    const duration = Math.min(chunkSeconds, totalDuration - offset);

    execSync(
      `ffmpeg -ss ${offset} -t ${duration} -i "${audioPath}" -acodec copy "${chunkPath}" -y`,
      { stdio: "pipe" }
    );
    chunks.push(chunkPath);
    offset += chunkSeconds;
    idx++;
  }

  log.info(`  Split into ${chunks.length} chunks`);
  return chunks;
}

/**
 * Transcribe an audio file using OpenAI Whisper API.
 * Handles files larger than 25MB by splitting.
 */
export async function transcribe(audioPath: string): Promise<Transcript> {
  const cachedPath = audioPath.replace(/\.mp3$/, ".transcript.json");

  // Return cached transcript if exists
  if (existsSync(cachedPath)) {
    log.info(`  Using cached transcript`);
    return JSON.parse(readFileSync(cachedPath, "utf-8"));
  }

  log.info(`  Transcribing with Whisper...`);

  const chunks = splitAudio(audioPath);
  const allSegments: TranscriptSegment[] = [];
  let fullText = "";
  let timeOffset = 0;

  for (const chunk of chunks) {
    const file = new File(
      [readFileSync(chunk)],
      basename(chunk),
      { type: "audio/mpeg" }
    );

    const response = await openai.audio.transcriptions.create({
      model: "whisper-1",
      file,
      response_format: "verbose_json",
      timestamp_granularities: ["segment"],
    });

    // @ts-ignore verbose_json returns segments not in type defs
    const segments = response.segments ?? [];
    for (const seg of segments) {
      allSegments.push({
        start: seg.start + timeOffset,
        end: seg.end + timeOffset,
        text: seg.text.trim(),
      });
    }

    fullText += (response.text ?? "") + " ";

    // Calculate offset for next chunk
    if (segments.length > 0) {
      timeOffset += segments[segments.length - 1].end;
    }
  }

  // Get total duration
  const durationStr = execSync(
    `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${audioPath}"`,
    { encoding: "utf-8" }
  ).trim();

  const transcript: Transcript = {
    fullText: fullText.trim(),
    segments: allSegments,
    duration: parseFloat(durationStr),
  };

  // Cache it
  writeFileSync(cachedPath, JSON.stringify(transcript, null, 2));
  log.info(`  Transcription complete: ${allSegments.length} segments, ${Math.round(transcript.duration)}s`);

  return transcript;
}

/**
 * Use local Whisper (fallback if no OpenAI key).
 * Requires: pip install openai-whisper
 */
export function transcribeLocal(audioPath: string): Transcript {
  const cachedPath = audioPath.replace(/\.mp3$/, ".transcript.json");
  if (existsSync(cachedPath)) {
    return JSON.parse(readFileSync(cachedPath, "utf-8"));
  }

  log.info(`  Transcribing locally with Whisper...`);
  const outputDir = dirname(audioPath);

  execSync(
    `whisper "${audioPath}" --model medium --output_format json --output_dir "${outputDir}" --language en`,
    { stdio: "pipe", timeout: 1_800_000 } // 30 min timeout
  );

  const jsonPath = audioPath.replace(/\.mp3$/, ".json");
  const raw = JSON.parse(readFileSync(jsonPath, "utf-8"));

  const transcript: Transcript = {
    fullText: raw.text ?? "",
    segments: (raw.segments ?? []).map((s: { start: number; end: number; text: string }) => ({
      start: s.start,
      end: s.end,
      text: s.text.trim(),
    })),
    duration: raw.segments?.at(-1)?.end ?? 0,
  };

  writeFileSync(cachedPath, JSON.stringify(transcript, null, 2));
  return transcript;
}
