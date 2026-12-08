const ALLOWED_ORIGINS = [
  "https://newsscope.services",
  "https://www.newsscope.services",
  "https://localhost",
  "capacitor://localhost",
  "http://localhost",
  "http://localhost:3000"
];

﻿import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";

const app = express();
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization,x-ns-user");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
const PORT = process.env.PORT || 4000;
const DATA_FILE = path.resolve("data.json");

app.use(cors());
app.use(express.json());

const DEFAULT_DB = {
  posts: [
    {
      id: "1",
      title: "US Politics: Senate Committee Reviews Federal Oversight & Media Rules",
      url: "https://example.com/us-politics-oversight",
      sourceName: "Capitol Wire",
      author: "Policy Desk",
      topic: "US politics",
      publishedAt: "2h ago",
      isIndependentMedia: false,
      aiScore: 89,
      summary: "Summary of committee review covering federal reporting transparency and cross-platform distribution.",
      score: 54,
      commentCount: 1,
      hotRank: 96,
    },
    {
      id: "2",
      title: "Independent Dispatch: Weekly Notes on Reader-Funded Newsletters",
      url: "https://example.com/independent-dispatch",
      sourceName: "Independent Dispatch",
      author: "Independent Creator",
      topic: "US politics",
      publishedAt: "3h ago",
      isIndependentMedia: true,
      aiScore: null,
      summary: "Summary of how independent writers distribute dispatches directly to readers without algorithmic gates.",
      score: 41,
      commentCount: 0,
      hotRank: 88,
    },
    {
      id: "3",
      title: "US Politics: Executive Agency Updates Public Procurement & Tech Standards",
      url: "https://example.com/us-politics-procurement",
      sourceName: "National Ledger",
      author: "Washington Bureau",
      topic: "US politics",
      publishedAt: "5h ago",
      isIndependentMedia: false,
      aiScore: 83,
      summary: "Summary of updated federal procurement rules and compliance milestones across agencies.",
      score: 29,
      commentCount: 0,
      hotRank: 76,
    },
  ],
  commentsByPost: {
    "1": [
      {
        id: "c1",
        author: "Reader",
        body: "Clear breakdown of the committee markup.",
        createdAt: "1h ago",
      },
    ],
  },
  votesByUser: {},
  savedByUser: {},
  importedFeeds: [],
};

function loadDb() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
      return { ...DEFAULT_DB, ...parsed };
    }
  } catch {}
  saveDb(DEFAULT_DB);
  return structuredClone(DEFAULT_DB);
}

function saveDb(db) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), "utf8");
  } catch {}
}

let db = loadDb();

function getUserKey(req) {
  const raw = req.header("x-ns-user") || req.body?.userId || req.query?.userId || "guest_reader";
  return String(raw).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48) || "guest_reader";
}

function recomputePostScore(postId) {
  const post = db.posts.find((p) => p.id === postId);
  if (!post) return null;
  const baseScore = typeof post.baseScore === "number" ? post.baseScore : post.score;
  post.baseScore = baseScore;
  let userDelta = 0;
  for (const userVotes of Object.values(db.votesByUser || {})) {
    userDelta += Number(userVotes?.[postId] || 0);
  }
  post.score = baseScore + userDelta;
  return post;
}

for (const p of db.posts) {
  if (typeof p.baseScore !== "number") p.baseScore = Number(p.score || 0);
  if (p.isIndependentMedia) p.aiScore = null;
}
saveDb(db);

app.get("/", (req, res) => {
  res.json({
    status: "ok",
    service: "NewsScope Sync API",
    endpoints: [
      "/api/posts",
      "/api/posts/:id/vote",
      "/api/posts/:id/comments",
      "/api/user/state",
      "/api/user/saved",
      "/api/newsletters/import",
    ],
  });
});

app.get("/api/posts", (req, res) => {
  const tab = String(req.query.tab || "hot").toLowerCase();
  const topic = String(req.query.topic || "").trim().toLowerCase();
  const source = String(req.query.source || "").trim().toLowerCase();
  const q = String(req.query.q || "").trim().toLowerCase();
  const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 30));

  let list = db.posts.map((p) => ({
    ...p,
    aiScore: p.isIndependentMedia ? null : (typeof p.aiScore === "number" ? p.aiScore : null),
  }));

  if (tab === "independent_media") {
    list = list.filter((p) => Boolean(p.isIndependentMedia));
  } else if (tab === "ai_scored") {
    list = list.filter((p) => !p.isIndependentMedia && typeof p.aiScore === "number");
    list.sort((a, b) => (b.aiScore ?? 0) - (a.aiScore ?? 0));
  } else {
    list.sort((a, b) => (b.hotRank ?? b.score) - (a.hotRank ?? a.score));
  }

  if (topic && topic !== "all") {
    list = list.filter((p) => String(p.topic || "").toLowerCase() === topic);
  }

  if (source && source !== "all") {
    list = list.filter((p) => String(p.sourceName || "").toLowerCase() === source);
  }

  if (q) {
    list = list.filter(
      (p) =>
        String(p.title || "").toLowerCase().includes(q) ||
        String(p.summary || "").toLowerCase().includes(q) ||
        String(p.sourceName || "").toLowerCase().includes(q) ||
        String(p.topic || "").toLowerCase().includes(q)
    );
  }

  res.json({ posts: list.slice(0, limit) });
});

app.post("/api/posts/:id/vote", (req, res) => {
  const post = db.posts.find((p) => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found" });

  const userKey = getUserKey(req);
  if (!db.votesByUser[userKey]) db.votesByUser[userKey] = {};

  let nextVote = 0;
  if (typeof req.body?.direction === "number") {
    nextVote = [-1, 0, 1].includes(req.body.direction) ? req.body.direction : 0;
  } else {
    const current = Number(db.votesByUser[userKey][post.id] || 0);
    const delta = Number(req.body?.delta || 0);
    nextVote = Math.max(-1, Math.min(1, current + delta));
  }

  db.votesByUser[userKey][post.id] = nextVote;
  recomputePostScore(post.id);
  saveDb(db);

  res.json({ id: post.id, score: post.score, userVote: nextVote });
});

app.get("/api/posts/:id/comments", (req, res) => {
  const comments = db.commentsByPost[req.params.id] || [];
  res.json({ comments });
});

app.post("/api/posts/:id/comments", (req, res) => {
  const post = db.posts.find((p) => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found" });

  const body = String(req.body?.body || "").trim();
  if (!body) return res.status(400).json({ error: "Comment body is required" });

  const userKey = getUserKey(req);
  const comment = {
    id: `c_${Date.now()}`,
    author: String(req.body?.author || (userKey === "guest_reader" ? "Reader" : userKey)),
    body,
    createdAt: "Just now",
  };

  if (!db.commentsByPost[post.id]) db.commentsByPost[post.id] = [];
  db.commentsByPost[post.id].unshift(comment);
  post.commentCount = db.commentsByPost[post.id].length;
  saveDb(db);

  res.status(201).json({ comment, commentCount: post.commentCount });
});

app.get("/api/user/state", (req, res) => {
  const userKey = getUserKey(req);
  res.json({
    userId: userKey,
    votes: db.votesByUser[userKey] || {},
    savedPostIds: db.savedByUser[userKey] || [],
  });
});

app.post("/api/user/saved", (req, res) => {
  const userKey = getUserKey(req);
  const postId = String(req.body?.postId || "").trim();
  if (!postId) return res.status(400).json({ error: "postId is required" });

  const current = new Set(db.savedByUser[userKey] || []);
  if (current.has(postId)) {
    current.delete(postId);
  } else {
    current.add(postId);
  }
  db.savedByUser[userKey] = Array.from(current);
  saveDb(db);

  res.json({ savedPostIds: db.savedByUser[userKey] });
});

app.post("/api/newsletters/import", (req, res) => {
  const feedUrl = String(req.body?.feedUrl || req.body?.url || "").trim();
  const publicationName = String(req.body?.publicationName || req.body?.sourceName || "").trim();
  const author = String(req.body?.author || "").trim();
  const topic = String(req.body?.topic || "US politics").trim() || "US politics";
  const headline = String(req.body?.headline || req.body?.title || "").trim();
  const summary = String(req.body?.summary || "").trim();

  if (!feedUrl && !headline) {
    return res.status(400).json({ error: "Provide a feedUrl or headline to import" });
  }

  const cleanSource = publicationName || "Independent Newsletter";
  const newPost = {
    id: `nl_${Date.now()}`,
    title: headline || `${cleanSource}: Latest Newsletter Issue`,
    url: feedUrl || "https://newsscope.services",
    sourceName: cleanSource,
    author: author || cleanSource,
    topic,
    publishedAt: "Just imported",
    isIndependentMedia: true,
    aiScore: null,
    summary: summary || `Imported issue from ${cleanSource}.`,
    score: 1,
    baseScore: 1,
    commentCount: 0,
    hotRank: 90,
  };

  db.posts.unshift(newPost);
  db.importedFeeds.unshift({
    id: `feed_${Date.now()}`,
    publicationName: cleanSource,
    feedUrl,
    topic,
    importedAt: new Date().toISOString(),
  });
  saveDb(db);

  res.status(201).json({ post: newPost, importedCount: db.importedFeeds.length });
});

app.listen(PORT, () => {
  console.log(`NewsScope Sync API running on http://localhost:${PORT}`);
});
