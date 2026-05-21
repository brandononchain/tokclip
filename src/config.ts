export interface ChannelSource {
  name: string;
  handle: string;
  channelId: string;
  tier: 1 | 2 | 3;
  niche: string[];
  cadence: string;
  rssUrl: string;
}

export interface PipelineConfig {
  clips: {
    minDuration: number;
    maxDuration: number;
    maxPerEpisode: number;
    videoHeight: number;
    videoWidth: number;
  };
  posting: {
    platforms: string[];
    hashtagsCore: string[];
    hashtagsTrending: string[];
    hashtagsBranded: string[];
  };
  paths: {
    data: string;
    raw: string;
    clips: string;
    edited: string;
    posted: string;
    archive: string;
  };
}

// ─── Tier 1: Clip every episode ───
export const CHANNELS: ChannelSource[] = [
  {
    name: "Chris Williamson",
    handle: "@ChrisWillx",
    channelId: "UCIaH-gZIVC432YRjNVvnyCA",
    tier: 1,
    niche: ["psychology", "dating", "masculinity"],
    cadence: "3-4x/week",
    rssUrl: "https://www.youtube.com/feeds/videos.xml?channel_id=UCIaH-gZIVC432YRjNVvnyCA",
  },
  {
    name: "Alex Hormozi",
    handle: "@AlexHormozi",
    channelId: "UCUyDOdBWhC1MCxEjC46d-zw",
    tier: 1,
    niche: ["money", "business", "scaling"],
    cadence: "2-3x/week",
    rssUrl: "https://www.youtube.com/feeds/videos.xml?channel_id=UCUyDOdBWhC1MCxEjC46d-zw",
  },
  {
    name: "Steven Bartlett (DOAC)",
    handle: "@TheDiaryOfACEO",
    channelId: "UCGq-a57w-aPwyi3pW7XLiHw",
    tier: 1,
    niche: ["psychology", "success", "health"],
    cadence: "2x/week",
    rssUrl: "https://www.youtube.com/feeds/videos.xml?channel_id=UCGq-a57w-aPwyi3pW7XLiHw",
  },
  {
    name: "Andrew Huberman",
    handle: "@hubaboratorymanlab",
    channelId: "UC2D2CMWXMOVWx7giW1n3LIg",
    tier: 1,
    niche: ["neuroscience", "habits", "performance"],
    cadence: "1x/week",
    rssUrl: "https://www.youtube.com/feeds/videos.xml?channel_id=UC2D2CMWXMOVWx7giW1n3LIg",
  },
  {
    name: "Patrick Bet-David",
    handle: "@patrickbetdavid",
    channelId: "UCGX7nGXpz-CmO_Arg-cgJ7A",
    tier: 1,
    niche: ["business", "politics", "money"],
    cadence: "daily",
    rssUrl: "https://www.youtube.com/feeds/videos.xml?channel_id=UCGX7nGXpz-CmO_Arg-cgJ7A",
  },
  {
    name: "Lex Fridman",
    handle: "@lexfridman",
    channelId: "UCSHZKyawb77ixDdsGog4iWA",
    tier: 1,
    niche: ["philosophy", "science", "AI"],
    cadence: "1-2x/week",
    rssUrl: "https://www.youtube.com/feeds/videos.xml?channel_id=UCSHZKyawb77ixDdsGog4iWA",
  },
  {
    name: "Joe Rogan (JRE)",
    handle: "@joerogan",
    channelId: "UCzQUP1qoWDoEbmsQxvdjxgQ",
    tier: 1,
    niche: ["general", "big-guests", "culture"],
    cadence: "3-4x/week",
    rssUrl: "https://www.youtube.com/feeds/videos.xml?channel_id=UCzQUP1qoWDoEbmsQxvdjxgQ",
  },
  {
    name: "Jordan Peterson",
    handle: "@JordanBPeterson",
    channelId: "UCL_f53ZEJxp8TtlOkHwMV9Q",
    tier: 1,
    niche: ["psychology", "meaning", "discipline"],
    cadence: "2x/week",
    rssUrl: "https://www.youtube.com/feeds/videos.xml?channel_id=UCL_f53ZEJxp8TtlOkHwMV9Q",
  },
  {
    name: "Jocko Willink",
    handle: "@JockoPodcast",
    channelId: "UCkqcY4CAuBFNFho6JgygCnA",
    tier: 1,
    niche: ["discipline", "leadership", "toughness"],
    cadence: "1x/week",
    rssUrl: "https://www.youtube.com/feeds/videos.xml?channel_id=UCkqcY4CAuBFNFho6JgygCnA",
  },
  {
    name: "Ed Mylett",
    handle: "@EdMylett",
    channelId: "UC3ICGMP5TEB3sHvjkJYMkhA",
    tier: 1,
    niche: ["mindset", "wealth", "performance"],
    cadence: "2x/week",
    rssUrl: "https://www.youtube.com/feeds/videos.xml?channel_id=UCnYkRpMbXDExz5oE0LCyOHg",
  },

  // ─── Tier 2: Scan weekly ───
  {
    name: "Codie Sanchez",
    handle: "@CodieSanchez",
    channelId: "UC5fI3kxC-ewZ6ZXEYgznM7g",
    tier: 2,
    niche: ["wealth", "boring-businesses"],
    cadence: "1-2x/week",
    rssUrl: "https://www.youtube.com/feeds/videos.xml?channel_id=UC5fI3kxC-ewZ6ZXEYgznM7g",
  },
  {
    name: "My First Million",
    handle: "@MyFirstMillionPod",
    channelId: "UCyaN6mg5u8Cjy2ZI4ikWaug",
    tier: 2,
    niche: ["business-ideas", "money"],
    cadence: "2x/week",
    rssUrl: "https://www.youtube.com/feeds/videos.xml?channel_id=UCyaN6mg5u8Cjy2ZI4ikWaug",
  },
  {
    name: "Ryan Holiday (Daily Stoic)",
    handle: "@DailyStoic",
    channelId: "UCkUaT0T03TJvafYkfATM2Ag",
    tier: 2,
    niche: ["stoicism", "philosophy"],
    cadence: "daily",
    rssUrl: "https://www.youtube.com/feeds/videos.xml?channel_id=UCkUaT0T03TJvafYkfATM2Ag",
  },
  {
    name: "Tim Ferriss",
    handle: "@timferriss",
    channelId: "UCznv7Vf9nBdJYvBagFdAHWw",
    tier: 2,
    niche: ["optimization", "tools", "tactics"],
    cadence: "1-2x/week",
    rssUrl: "https://www.youtube.com/feeds/videos.xml?channel_id=UCznv7Vf9nBdJYvBagFdAHWw",
  },
  {
    name: "Caleb Hammer",
    handle: "@CalebHammer",
    channelId: "UCLe_q9axMaeTbjN0hy1Z9xA",
    tier: 2,
    niche: ["financial-audits", "money-reality"],
    cadence: "2-3x/week",
    rssUrl: "https://www.youtube.com/feeds/videos.xml?channel_id=UCLe_q9axMaeTbjN0hy1Z9xA",
  },
  {
    name: "GaryVee",
    handle: "@garyvee",
    channelId: "UCctXZhXmG-kf3tlIXgVZUlw",
    tier: 2,
    niche: ["hustle", "social-media", "entrepreneurship"],
    cadence: "daily",
    rssUrl: "https://www.youtube.com/feeds/videos.xml?channel_id=UCctXZhXmG-kf3tlIXgVZUlw",
  },
];

export const PIPELINE_CONFIG: PipelineConfig = {
  clips: {
    minDuration: parseInt(process.env.MIN_CLIP_DURATION ?? "55"),
    maxDuration: parseInt(process.env.MAX_CLIP_DURATION ?? "95"),
    maxPerEpisode: parseInt(process.env.MAX_CLIPS_PER_EPISODE ?? "5"),
    videoHeight: 1920,
    videoWidth: 1080,
  },
  posting: {
    platforms: ["tiktok", "youtube_shorts", "instagram_reels"],
    hashtagsCore: [
      "#podcastclips", "#mindsetmotivation", "#darkpsychology",
      "#wealthmindset", "#selfimprovement", "#discipline",
      "#stoicism", "#moneymindset", "#lifelessons",
    ],
    hashtagsTrending: ["#fyp", "#viral"],
    hashtagsBranded: ["#unfiltered", "#unfilteredpod"],
  },
  paths: {
    data: process.env.DATA_DIR ?? "./data",
    raw: process.env.RAW_DIR ?? "./data/raw",
    clips: process.env.CLIPS_DIR ?? "./data/clips",
    edited: process.env.EDITED_DIR ?? "./data/edited",
    posted: process.env.POSTED_DIR ?? "./data/posted",
    archive: "./data/archive.json",
  },
};
