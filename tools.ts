// src/data/tools.ts
// ApexDaily tool catalog. Single source of truth for the home grid,
// /tools index, /tools/[slug] pages, navbar dropdown and sitemap.
// Icons are lucide-react component names (generic icons only, so nothing breaks
// if brand icons are removed from the library).

export type CategoryId =
  | "community"
  | "blogging"
  | "social"
  | "video"
  | "pinterest"
  | "research"
  | "more";

export interface Category {
  id: CategoryId;
  name: string;
  blurb: string;
}

export interface Tool {
  slug: string;
  name: string;
  tagline: string; // one line, used on cards
  description: string; // 1-2 sentences, used on the tool page hero
  category: CategoryId;
  icon: string; // lucide-react icon name
  features: string[]; // 3 bullets for the tool page
  requiresAiKey?: boolean; // true if it uses the user's own free Gemini key
  status: "live" | "beta" | "soon";
}

export const categories: Category[] = [
  { id: "community", name: "Community", blurb: "Ask, answer and learn with other creators" },
  { id: "blogging", name: "Blogging", blurb: "Articles on your own blog, written and shared for you" },
  { id: "social", name: "Social posting", blurb: "Your accounts post on time while you do other work" },
  { id: "video", name: "Videos and voice", blurb: "Reels, shorts, scripts, voices and editing" },
  { id: "pinterest", name: "Pinterest", blurb: "Pins that send people to your site" },
  { id: "research", name: "Research and SEO", blurb: "What people search, and whether AI can quote you" },
  { id: "more", name: "More tools", blurb: "Extra tools for people who work online" },
];

export const tools: Tool[] = [
  // ---------- Community (1) ----------
  {
    slug: "community",
    name: "Community",
    tagline: "Ask, answer and learn with other creators",
    description:
      "A friendly forum for people who publish online. Ask what is working, share what you built, and read before you post.",
    category: "community",
    icon: "Users",
    features: [
      "Categories for AI tools, platforms, blogging and help",
      "Reply, like and search every discussion",
      "One ApexDaily account for the tools and the forum",
    ],
    status: "live",
  },

  // ---------- Blogging (5) ----------
  {
    slug: "blog-autopilot",
    name: "Blog Autopilot",
    tagline: "Full articles on your own blog, on a schedule",
    description:
      "Pick a topic and a time. ApexDaily writes a complete SEO article and publishes it to your Blogger blog while you do something else.",
    category: "blogging",
    icon: "PenLine",
    features: [
      "Topic lists and daily or weekly schedules",
      "Titles, headings, meta description and featured image",
      "Publishes straight to Blogger",
    ],
    requiresAiKey: true,
    status: "live",
  },
  {
    slug: "photo-to-blog",
    name: "Photo to Blog",
    tagline: "Your pictures become blog articles",
    description:
      "Upload up to 10 pictures and get one full article for each, published on your blog and optionally shared to Pinterest and your Facebook Page.",
    category: "blogging",
    icon: "ImagePlus",
    features: [
      "Up to 10 images per batch",
      "One unique SEO article per image",
      "Optional auto-share to Pinterest and Facebook",
    ],
    requiresAiKey: true,
    status: "live",
  },
  {
    slug: "news-writer",
    name: "News Writer",
    tagline: "Fresh news on your blog, shared to your Page",
    description:
      "Pulls current stories on your niche, rewrites them as original articles and posts them to your blog and social Page.",
    category: "blogging",
    icon: "Newspaper",
    features: [
      "Choose niches and trusted source feeds",
      "Original rewrite with source credit",
      "Auto-share to your Facebook Page",
    ],
    requiresAiKey: true,
    status: "beta",
  },
  {
    slug: "wordpress-publisher",
    name: "WordPress Publisher",
    tagline: "Articles and videos on your WordPress site",
    description:
      "Connect your WordPress site with an Application Password and every blog tool can publish there, with categories and featured images.",
    category: "blogging",
    icon: "Globe",
    features: [
      "Secure connection with Application Passwords",
      "Categories, tags and featured images",
      "Works with every ApexDaily blog tool",
    ],
    status: "live",
  },
  {
    slug: "reader-reels",
    name: "Reader Reels",
    tagline: "Short reels that bring readers to your blog",
    description:
      "Turns your articles into short vertical videos with a link back to the post, so social views become blog visits.",
    category: "blogging",
    icon: "Clapperboard",
    features: [
      "Article to reel in one click",
      "Captions and a call to action to your blog",
      "Post to Facebook, Instagram and YouTube Shorts",
    ],
    requiresAiKey: true,
    status: "beta",
  },

  // ---------- Social posting (8) ----------
  {
    slug: "facebook-page-poster",
    name: "Facebook Page Poster",
    tagline: "Your Page posts on its own",
    description:
      "Queue text, photos and videos and let ApexDaily publish them to your Facebook Pages at the times you pick.",
    category: "social",
    icon: "CalendarClock",
    features: [
      "Schedule or post now",
      "Multiple Pages per account",
      "Post history with error reports",
    ],
    status: "live",
  },
  {
    slug: "instagram-poster",
    name: "Instagram Poster",
    tagline: "Posts, carousels and reels on a schedule",
    description:
      "Plan your Instagram feed in advance. Photos, carousels and reels go out automatically from a connected professional account.",
    category: "social",
    icon: "Camera",
    features: [
      "Photos, carousels and reels",
      "AI captions and hashtags",
      "Best-time scheduling",
    ],
    requiresAiKey: true,
    status: "live",
  },
  {
    slug: "carousel-studio",
    name: "Carousel Studio",
    tagline: "Swipe posts for Instagram and Facebook",
    description:
      "Describe a topic and get a designed multi-slide carousel with clean typography, ready to download or post.",
    category: "social",
    icon: "GalleryHorizontal",
    features: [
      "AI-written slides from a single prompt",
      "Editable text, colors and fonts",
      "Export or post directly",
    ],
    requiresAiKey: true,
    status: "live",
  },
  {
    slug: "site-to-social",
    name: "Site to Social",
    tagline: "Every new article shared by itself",
    description:
      "Watches your blog's feed and shares each new article to your connected social accounts with a fresh caption.",
    category: "social",
    icon: "Rss",
    features: [
      "RSS and sitemap detection",
      "Custom caption per platform",
      "No duplicate shares",
    ],
    requiresAiKey: true,
    status: "live",
  },
  {
    slug: "x-poster",
    name: "X Poster",
    tagline: "Post to X on a schedule",
    description:
      "Queue posts and threads for X and let them publish at the right time without touching the app.",
    category: "social",
    icon: "AtSign",
    features: [
      "Single posts and threads",
      "Image and video attachments",
      "Scheduling and retry on failure",
    ],
    status: "beta",
  },
  {
    slug: "telegram-poster",
    name: "Telegram Channel Poster",
    tagline: "Feed your channel on a schedule",
    description:
      "Connect a bot, pick a channel and keep it active with scheduled text, photo and video posts.",
    category: "social",
    icon: "Send",
    features: [
      "Bot token setup in minutes",
      "Scheduled and recurring posts",
      "Multiple channels",
    ],
    status: "live",
  },
  {
    slug: "tiktok-poster",
    name: "TikTok Poster",
    tagline: "Send videos straight to TikTok",
    description:
      "Upload once and publish to your TikTok account with captions and hashtags, without opening the app.",
    category: "social",
    icon: "Music2",
    features: [
      "Direct video upload",
      "Caption and hashtag helper",
      "Schedule for later",
    ],
    status: "beta",
  },
  {
    slug: "bluesky-poster",
    name: "Bluesky Poster",
    tagline: "Post to Bluesky on a schedule",
    description:
      "Queue text and image posts for Bluesky using an app password, and keep your feed active automatically.",
    category: "social",
    icon: "Cloud",
    features: [
      "App-password connection",
      "Text, images and links",
      "Scheduling and history",
    ],
    status: "live",
  },

  // ---------- Videos and voice (8) ----------
  {
    slug: "ai-video-maker",
    name: "AI Video Maker",
    tagline: "Type an idea, get a finished reel",
    description:
      "Write one sentence and get a short video with script, visuals, voiceover and captions, ready to post.",
    category: "video",
    icon: "Sparkles",
    features: [
      "Idea to script to video in one flow",
      "Voiceover and auto captions",
      "Vertical, square and wide formats",
    ],
    requiresAiKey: true,
    status: "live",
  },
  {
    slug: "shorts-cutter",
    name: "Shorts Cutter",
    tagline: "Turn one long video into shorts",
    description:
      "Upload a long video and ApexDaily finds the best moments and cuts them into vertical clips with captions.",
    category: "video",
    icon: "Scissors",
    features: [
      "Automatic highlight detection",
      "Vertical crop with captions",
      "Batch export",
    ],
    requiresAiKey: true,
    status: "live",
  },
  {
    slug: "video-translator",
    name: "Video Translator",
    tagline: "Your video in another language",
    description:
      "Translate the speech in your video and get subtitles or a new voiceover in the language you choose.",
    category: "video",
    icon: "Languages",
    features: [
      "Subtitles or dubbed voice",
      "Dozens of languages",
      "Keeps original timing",
    ],
    requiresAiKey: true,
    status: "beta",
  },
  {
    slug: "video-uploader",
    name: "YouTube and Dailymotion Uploader",
    tagline: "Upload shorts and videos automatically",
    description:
      "Send videos to YouTube and Dailymotion with titles, descriptions and tags filled in for you.",
    category: "video",
    icon: "UploadCloud",
    features: [
      "Shorts and long-form",
      "AI titles, descriptions and tags",
      "Scheduled publishing",
    ],
    requiresAiKey: true,
    status: "live",
  },
  {
    slug: "script-writer",
    name: "Script Writer",
    tagline: "Video scripts with five hooks to pick from",
    description:
      "Enter a topic and get a full script plus five different opening hooks so you can choose the strongest one.",
    category: "video",
    icon: "ScrollText",
    features: [
      "Five hook options per script",
      "Short, medium and long formats",
      "Tone and audience settings",
    ],
    requiresAiKey: true,
    status: "live",
  },
  {
    slug: "voice-studio",
    name: "Voice Studio",
    tagline: "Turn a script into a voice",
    description:
      "Paste text and generate natural-sounding voiceover you can download or drop straight into the video editor.",
    category: "video",
    icon: "Mic",
    features: [
      "Multiple voices and languages",
      "Speed and pitch control",
      "MP3 download",
    ],
    status: "live",
  },
  {
    slug: "video-editor",
    name: "Video Editor",
    tagline: "Pictures, clips, voice and music into a video",
    description:
      "A simple browser editor that combines images, clips, voiceover and music into a finished video on your own device.",
    category: "video",
    icon: "Film",
    features: [
      "Timeline with drag and drop",
      "Text, transitions and music",
      "Rendered locally, never stored on our servers",
    ],
    status: "beta",
  },
  {
    slug: "tiktok-growth-lab",
    name: "TikTok Growth Lab",
    tagline: "Grow a TikTok account or earn from it",
    description:
      "Content plans, hook ideas and posting schedules to help a TikTok account grow, plus guides on ways to earn from it.",
    category: "video",
    icon: "TrendingUp",
    features: [
      "30-day content planner",
      "Trending hook ideas",
      "Monetization guides",
    ],
    requiresAiKey: true,
    status: "soon",
  },

  // ---------- Pinterest (3) ----------
  {
    slug: "pinterest-poster",
    name: "Pinterest Poster",
    tagline: "Pins made, posted and earning",
    description:
      "Create pin images with titles and descriptions and publish them to your boards on a schedule, linking back to your site.",
    category: "pinterest",
    icon: "Pin",
    features: [
      "Auto-generated pin images",
      "Board selection and scheduling",
      "Links back to your blog",
    ],
    requiresAiKey: true,
    status: "live",
  },
  {
    slug: "pin-and-post",
    name: "Pin and Post",
    tagline: "A blog article and its pin, every day",
    description:
      "Publishes one new article to your blog each day and creates a matching Pinterest pin that points to it.",
    category: "pinterest",
    icon: "BookMarked",
    features: [
      "One article and one pin per day",
      "Niche and keyword settings",
      "Fully automatic after setup",
    ],
    requiresAiKey: true,
    status: "beta",
  },
  {
    slug: "pin-prompt-library",
    name: "Pin Prompt Library",
    tagline: "Ready-made image prompts for pin designs",
    description:
      "A library of tested image prompts for popular Pinterest niches like nail art, home decor and recipes, ready to copy.",
    category: "pinterest",
    icon: "Palette",
    features: [
      "Niche-based prompt packs",
      "One-click copy",
      "New prompts added weekly",
    ],
    requiresAiKey: true,
    status: "live",
  },

  // ---------- Research and SEO (2) ----------
  {
    slug: "keyword-finder",
    name: "Keyword Finder",
    tagline: "What people search, and how hard it is",
    description:
      "Type a seed keyword and see related searches, difficulty and ideas for articles you could write.",
    category: "research",
    icon: "Search",
    features: [
      "Related and long-tail keywords",
      "Difficulty and intent labels",
      "Export to CSV",
    ],
    requiresAiKey: true,
    status: "live",
  },
  {
    slug: "ai-answer-checker",
    name: "AI Answer Checker",
    tagline: "Can ChatGPT and Google AI quote your site",
    description:
      "Scans a page and scores how ready it is to be cited in AI answers, with clear fixes for structure, schema and clarity.",
    category: "research",
    icon: "ShieldCheck",
    features: [
      "Answer-engine readiness score",
      "Schema and structure checks",
      "Prioritized fix list",
    ],
    status: "live",
  },

  // ---------- More tools (1) ----------
  {
    slug: "pc-android-emulator",
    name: "PC Android Emulator Guide",
    tagline: "Android emulators on your own Windows PC",
    description:
      "A curated guide and downloads page for free Android emulators, so you can run mobile-only apps and tests from your computer.",
    category: "more",
    icon: "Smartphone",
    features: [
      "Tested emulator recommendations",
      "Setup walkthroughs",
      "Performance tips for low-end PCs",
    ],
    status: "live",
  },
];

// ---------- Helpers ----------
export const getTool = (slug: string) => tools.find((t) => t.slug === slug);

export const toolsByCategory = (id: CategoryId) =>
  tools.filter((t) => t.category === id);

export const grouped = categories.map((c) => ({
  ...c,
  tools: toolsByCategory(c.id),
}));
