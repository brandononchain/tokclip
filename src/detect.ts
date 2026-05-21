import Anthropic from "@anthropic-ai/sdk";
import { PIPELINE_CONFIG } from "./config.js";
import { log } from "./logger.js";
import type { DetectedClip } from "./types.js";
import type { Transcript } from "./transcribe.js";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const SYSTEM_PROMPT = `You are a viral content curator for "UNFILTERED", a TikTok podcast clip channel in the money × psychology × power niche.

Your job: analyze a podcast transcript and identify the top viral-worthy moments.

Each clip MUST be:
- Between ${PIPELINE_CONFIG.clips.minDuration} and ${PIPELINE_CONFIG.clips.maxDuration} seconds long
- Self-contained (makes sense without the full episode)
- Start with a natural hook (contrarian statement, bold claim, emotional peak)
- End on a clean beat (complete thought, not mid-sentence)

Look for these clip triggers:
1. CONTRARIAN STATEMENT — "Most people think X, but actually..."
2. EMOTIONAL PEAK — voice rises, passion, painful story
3. CLEAN SOUNDBITE — a complete thought in under 90 seconds
4. UNIVERSAL TRUTH — something anyone would nod at
5. CONTROVERSY — something that will make people comment to argue
6. PREDICTION — "In 12 months, this will happen..."
7. STORY WITH STAKES — "I lost everything when..."

AVOID:
- Moments that require context from earlier in the episode
- Inside jokes between hosts
- Rambling without a clear point
- Segments heavy on music or sound effects

Return ONLY valid JSON. No markdown, no backticks, no explanation.`;

function buildUserPrompt(transcript: Transcript, channelName: string, episodeTitle: string): string {
  // Build a condensed transcript with timestamps
  const condensed = transcript.segments
    .map((s) => `[${formatTime(s.start)}] ${s.text}`)
    .join("\n");

  // Truncate if too long (Claude context)
  const maxChars = 80_000;
  const trimmed = condensed.length > maxChars
    ? condensed.substring(0, maxChars) + "\n[...transcript truncated...]"
    : condensed;

  return `Channel: ${channelName}
Episode: ${episodeTitle}
Total Duration: ${Math.round(transcript.duration)} seconds

TRANSCRIPT:
${trimmed}

Identify the top ${PIPELINE_CONFIG.clips.maxPerEpisode} most viral-worthy moments.

Return JSON array:
[
  {
    "startTime": <seconds from start>,
    "endTime": <seconds from start>,
    "hook": "<the first sentence of the clip — what makes someone stop scrolling>",
    "topic": "<money|psychology|discipline|relationships|power>",
    "viralityScore": <1-10>,
    "reason": "<why this clip will go viral>"
  }
]`;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export async function detectClips(
  transcript: Transcript,
  channelName: string,
  episodeTitle: string
): Promise<DetectedClip[]> {
  log.info(`  Detecting clips with Claude...`);

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: buildUserPrompt(transcript, channelName, episodeTitle),
      },
    ],
  });

  const text = response.content
    .filter((b) => b.type === "text")
    .map((b) => {
      if (b.type === "text") return b.text;
      return "";
    })
    .join("");

  try {
    // Strip any markdown fencing if present
    const cleaned = text.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
    const clips: DetectedClip[] = JSON.parse(cleaned);

    // Validate and filter
    const valid = clips.filter((c) => {
      const duration = c.endTime - c.startTime;
      return (
        duration >= PIPELINE_CONFIG.clips.minDuration &&
        duration <= PIPELINE_CONFIG.clips.maxDuration &&
        c.startTime >= 0 &&
        c.endTime <= transcript.duration &&
        c.viralityScore >= 1 &&
        c.viralityScore <= 10
      );
    });

    // Sort by virality score descending
    valid.sort((a, b) => b.viralityScore - a.viralityScore);

    log.info(`  Detected ${valid.length} valid clips (from ${clips.length} candidates)`);
    for (const clip of valid) {
      log.info(`    [${clip.viralityScore}/10] ${formatTime(clip.startTime)}-${formatTime(clip.endTime)} "${clip.hook.substring(0, 60)}..."`);
    }

    return valid.slice(0, PIPELINE_CONFIG.clips.maxPerEpisode);
  } catch (err) {
    log.error(`  Failed to parse Claude response: ${err}`);
    log.error(`  Raw response: ${text.substring(0, 500)}`);
    return [];
  }
}
