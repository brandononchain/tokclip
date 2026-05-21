export interface Episode {
  id: string;
  title: string;
  channelName: string;
  channelId: string;
  videoUrl: string;
  publishedAt: Date;
  tier: 1 | 2 | 3;
}

export interface DetectedClip {
  startTime: number;
  endTime: number;
  hook: string;
  topic: string;
  viralityScore: number;
  reason: string;
}

export interface ExtractedClip {
  id: string;
  episodeId: string;
  episodeTitle: string;
  channelName: string;
  filePath: string;
  startTime: number;
  endTime: number;
  duration: number;
  hook: string;
  topic: string;
  viralityScore: number;
  caption: string;
  hashtags: string[];
  createdAt: Date;
  posted: boolean;
}

export interface ArchiveEntry {
  videoId: string;
  processedAt: string;
  clipsGenerated: number;
}

export type Archive = Record<string, ArchiveEntry>;
