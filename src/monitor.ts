import Parser from "rss-parser";
import { CHANNELS, type ChannelSource } from "./config.js";
import { loadArchive, isProcessed } from "./archive.js";
import { log } from "./logger.js";
import type { Episode } from "./types.js";

const parser = new Parser();

function extractVideoId(url: string): string | null {
  const match = url.match(/(?:v=|\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return match?.[1] ?? null;
}

async function fetchChannelFeed(channel: ChannelSource): Promise<Episode[]> {
  try {
    const feed = await parser.parseURL(channel.rssUrl);
    const episodes: Episode[] = [];

    for (const item of feed.items) {
      const link = item.link ?? "";
      const videoId = extractVideoId(link);
      if (!videoId) continue;

      const publishedAt = item.pubDate ? new Date(item.pubDate) : new Date();

      // Only grab episodes from the last 3 days
      const threeDaysAgo = new Date();
      threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
      if (publishedAt < threeDaysAgo) continue;

      episodes.push({
        id: videoId,
        title: item.title ?? "Untitled",
        channelName: channel.name,
        channelId: channel.channelId,
        videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
        publishedAt,
        tier: channel.tier,
      });
    }

    return episodes;
  } catch (err) {
    log.warn(`Failed to fetch RSS for ${channel.name}: ${err}`);
    return [];
  }
}

export async function monitorChannels(tierFilter?: 1 | 2 | 3): Promise<Episode[]> {
  const archive = loadArchive();
  const channels = tierFilter
    ? CHANNELS.filter((c) => c.tier === tierFilter)
    : CHANNELS;

  log.info(`Scanning ${channels.length} channels for new episodes...`);

  const allEpisodes: Episode[] = [];

  for (const channel of channels) {
    const episodes = await fetchChannelFeed(channel);
    const newEpisodes = episodes.filter((ep) => !isProcessed(archive, ep.id));

    if (newEpisodes.length > 0) {
      log.info(`  ${channel.name}: ${newEpisodes.length} new episode(s)`);
      allEpisodes.push(...newEpisodes);
    }
  }

  // Sort by tier (1 first), then by date (newest first)
  allEpisodes.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    return b.publishedAt.getTime() - a.publishedAt.getTime();
  });

  log.info(`Found ${allEpisodes.length} new episodes total`);
  return allEpisodes;
}
