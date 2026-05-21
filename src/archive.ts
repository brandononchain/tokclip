import { readFileSync, writeFileSync, existsSync } from "fs";
import { PIPELINE_CONFIG } from "./config.js";
import type { Archive, ArchiveEntry } from "./types.js";

const ARCHIVE_PATH = PIPELINE_CONFIG.paths.archive;

export function loadArchive(): Archive {
  if (!existsSync(ARCHIVE_PATH)) return {};
  try {
    return JSON.parse(readFileSync(ARCHIVE_PATH, "utf-8"));
  } catch {
    return {};
  }
}

export function saveArchive(archive: Archive): void {
  writeFileSync(ARCHIVE_PATH, JSON.stringify(archive, null, 2));
}

export function isProcessed(archive: Archive, videoId: string): boolean {
  return videoId in archive;
}

export function markProcessed(archive: Archive, videoId: string, clipsGenerated: number): void {
  const entry: ArchiveEntry = {
    videoId,
    processedAt: new Date().toISOString(),
    clipsGenerated,
  };
  archive[videoId] = entry;
  saveArchive(archive);
}
