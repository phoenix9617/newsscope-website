const FEED_CONFIG = {
  apiBaseUrl: (typeof window !== "undefined" && (window.NS_API_BASE_URL || localStorage.getItem("ns_api_base_url"))) || "https://newsscope-api.onrender.com",
  endpoints: {
    posts: "/api/posts",
    vote: (id) => `/api/posts/${encodeURIComponent(id)}/vote`,
    comments: (id) => `/api/posts/${encodeURIComponent(id)}/comments`,
    userState: "/api/user/state",
    saved: "/api/user/saved",
    importNewsletter: "/api/newsletters/import",
  },
  tabs: ["Hot", "Independent media", "AI scored"],
  defaultTab: "Hot",
  pageSize: 30,
};

const feedState = {
  activeTab: FEED_CONFIG.defaultTab,
  activeView: "feed", // "feed" | "saved"
  selectedTopic: "All",
  selectedSource: "All",
  searchQuery: "",
  sidebarOpen: true,
  importModalOpen: false,
  userId: localStorage.getItem("ns_user_id") || "reader_web",
  posts: [],
  savedPostIds: new Set(),
  userVotes: new Map(),
  expandedComments: new Set(),
  commentsByPost: new Map(),
  loading: false,
  error: null,
  focusedPostId: new URLSearchParams(window.location.search).get("post") || "",
};

function apiHeaders(extra = {}) {
  return {
    Accept: "application/json",
    "x-ns-user": feedState.userId,
    ...extra,
  };
}

function injectStyles() {
  if (document.getElementById("ns-full-styles")) return;
  const style = document.createElement("style");
  style.id = "ns-full-styles";
  style.textContent = `
    :root {
      --bg-canvas: #061116;
      --bg-rail: #08161d;
      --bg-card: #0b1c24;
      --bg-card-hover: #0e242e;
      --bg-elevated: #112c38;
      --border-subtle: rgba(34, 211, 238, 0.14);
      --border-strong: rgba(34, 211, 238, 0.42);
      --text-primary: #ecfeff;
      --text-secondary: #94b8c4;
      --text-muted: #648b98;
      --cyan-primary: #22d3ee;
      --cyan-deep: #06b6d4;
      --cyan-glow: rgba(34, 211, 238, 0.14);
      --downvote-accent: #f87171;
    }

    .ns-app-layout {
      display: grid;
      grid-template-columns: 245px minmax(0, 1fr) 315px;
      gap: 20px;
      max-width: 1400px;
      margin: 0 auto;
      padding: 16px;
      align-items: start;
    }

    .ns-app-layout.is-sidebar-collapsed {
      grid-template-columns: 0px minmax(0, 1fr) 315px;
      gap: 0 20px;
    }

    .ns-app-layout.is-sidebar-collapsed .ns-left-rail {
      opacity: 0;
      pointer-events: none;
      overflow: hidden;
      padding: 0;
      border-width: 0;
    }

    .ns-left-rail, .ns-right-rail {
      position: sticky;
      top: 72px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .ns-left-rail {
      background: var(--bg-rail);
      border: 1px solid var(--border-subtle);
      border-radius: 14px;
      padding: 10px;
      gap: 4px;
      transition: opacity 0.16s ease;
    }

    .ns-rail-section-title {
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--text-muted);
      padding: 10px 10px 4px;
    }

    .ns-nav-item {
      appearance: none;
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--text-secondary);
      padding: 9px 12px;
      border-radius: 10px;
      font-size: 0.87rem;
      font-weight: 600;
      text-align: left;
      cursor: pointer;
    }

    .ns-nav-item:hover {
      background: var(--bg-card);
      color: var(--text-primary);
    }

    .ns-nav-item.is-active {
      background: rgba(34, 211, 238, 0.15);
      color: var(--cyan-primary);
      border-color: rgba(34, 211, 238, 0.3);
    }

    .ns-rail-divider {
      height: 1px;
      background: var(--border-subtle);
      margin: 8px 6px;
    }

    .ns-rail-note {
      padding: 10px;
      border-radius: 10px;
      background: rgba(11, 28, 36, 0.85);
      border: 1px solid var(--border-subtle);
      font-size: 0.77rem;
      line-height: 1.45;
      color: var(--text-secondary);
    }

    .ns-center-col {
      min-width: 0;
      max-width: 790px;
      width: 100%;
      justify-self: center;
    }

    .ns-feed-header-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 10px;
      background: var(--bg-card);
      border: 1px solid var(--border-subtle);
      border-radius: 14px;
      margin-bottom: 10px;
    }

    .ns-filter-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 12px;
      background: rgba(11, 28, 36, 0.75);
      border: 1px solid var(--border-subtle);
      border-radius: 12px;
      margin-bottom: 14px;
      font-size: 0.8rem;
    }

    .ns-filter-group {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }

    .ns-filter-pill {
      appearance: none;
      border: 1px solid var(--border-subtle);
      background: var(--bg-elevated);
      color: var(--text-secondary);
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 0.76rem;
      font-weight: 600;
      cursor: pointer;
    }

    .ns-filter-pill:hover, .ns-filter-pill.is-active {
      border-color: var(--cyan-primary);
      color: var(--cyan-primary);
      background: var(--cyan-glow);
    }

    .ns-select {
      background: var(--bg-elevated);
      color: var(--text-primary);
      border: 1px solid var(--border-subtle);
      border-radius: 8px;
      padding: 5px 8px;
      font-size: 0.78rem;
    }

    .ns-tab-group {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .ns-tab-btn {
      appearance: none;
      border: 1px solid transparent;
      background: transparent;
      color: var(--text-secondary);
      padding: 7px 14px;
      border-radius: 999px;
      font-size: 0.85rem;
      font-weight: 700;
      cursor: pointer;
    }

    .ns-tab-btn:hover {
      color: var(--text-primary);
      background: var(--bg-elevated);
    }

    .ns-tab-btn.is-active {
      background: linear-gradient(135deg, var(--cyan-primary), var(--cyan-deep));
      color: #041014;
      box-shadow: 0 0 14px rgba(34, 211, 238, 0.25);
    }

    .ns-feed-count {
      font-size: 0.78rem;
      color: var(--text-muted);
      padding-right: 6px;
    }

    .ns-post-stream {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .ns-post-card {
      background: var(--bg-card);
      border: 1px solid var(--border-subtle);
      border-radius: 14px;
      padding: 14px 16px;
      transition: border-color 0.15s ease, background 0.15s ease;
    }

    .ns-post-card:hover {
      border-color: var(--border-strong);
      background: var(--bg-card-hover);
    }

    .ns-post-card.is-focused {
      border-color: var(--cyan-primary);
      box-shadow: 0 0 0 2px rgba(34, 211, 238, 0.2);
    }

    .ns-post-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 8px;
      font-size: 0.78rem;
      color: var(--text-secondary);
    }

    .ns-post-meta-left {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 7px;
    }

    .ns-chip {
      display: inline-flex;
      align-items: center;
      padding: 2px 9px;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 700;
      background: rgba(34, 211, 238, 0.13);
      color: var(--cyan-primary);
      border: 1px solid rgba(34, 211, 238, 0.28);
    }

    .ns-chip--source {
      background: rgba(148, 184, 196, 0.12);
      color: #cce7f0;
      border-color: rgba(148, 184, 196, 0.22);
    }

    .ns-chip--topic {
      background: rgba(6, 182, 212, 0.1);
      color: #7dd3fc;
      border-color: rgba(125, 211, 252, 0.24);
    }

    .ns-post-title {
      margin: 0 0 10px;
      font-size: 1.12rem;
      line-height: 1.35;
      font-weight: 700;
    }

    .ns-post-title a {
      color: var(--text-primary);
      text-decoration: none;
    }

    .ns-post-title a:hover {
      color: var(--cyan-primary);
    }

    .ns-summary-panel {
      background: rgba(6, 17, 22, 0.75);
      border: 1px solid rgba(34, 211, 238, 0.14);
      border-left: 3px solid var(--cyan-deep);
      border-radius: 10px;
      padding: 10px 12px;
      margin-bottom: 12px;
      font-size: 0.88rem;
      line-height: 1.5;
      color: #cbe8f2;
    }

    .ns-summary-kicker {
      display: block;
      font-size: 0.68rem;
      font-weight: 800;
      letter-spacing: 0.07em;
      text-transform: uppercase;
      color: var(--cyan-primary);
      margin-bottom: 3px;
    }

    .ns-action-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .ns-vote-pill {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      background: var(--bg-elevated);
      border: 1px solid var(--border-subtle);
      border-radius: 999px;
      padding: 2px 6px;
    }

    .ns-vote-btn {
      appearance: none;
      border: none;
      background: transparent;
      color: var(--text-secondary);
      width: 26px;
      height: 26px;
      border-radius: 999px;
      font-size: 0.82rem;
      font-weight: 700;
      cursor: pointer;
      display: grid;
      place-items: center;
    }

    .ns-vote-btn:hover {
      background: var(--cyan-glow);
      color: var(--cyan-primary);
    }

    .ns-vote-btn.is-upvoted {
      color: var(--cyan-primary);
      background: rgba(34, 211, 238, 0.18);
    }

    .ns-vote-btn.is-downvoted {
      color: var(--downvote-accent);
      background: rgba(248, 113, 113, 0.16);
    }

    .ns-vote-score {
      font-size: 0.8rem;
      font-weight: 700;
      padding: 0 4px;
      color: var(--text-primary);
      font-variant-numeric: tabular-nums;
    }

    .ns-pill-action {
      appearance: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: var(--bg-elevated);
      border: 1px solid var(--border-subtle);
      color: var(--text-secondary);
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
    }

    .ns-pill-action:hover, .ns-pill-action.is-saved {
      border-color: var(--border-strong);
      color: var(--cyan-primary);
      background: var(--cyan-glow);
    }

    .ns-comments-box {
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px solid var(--border-subtle);
    }

    .ns-comment-form {
      display: flex;
      gap: 8px;
      margin-bottom: 10px;
    }

    .ns-comment-input {
      flex: 1;
      min-width: 0;
      background: var(--bg-canvas);
      color: var(--text-primary);
      border: 1px solid var(--border-subtle);
      border-radius: 999px;
      padding: 8px 14px;
      font-size: 0.84rem;
    }

    .ns-comment-input:focus {
      outline: none;
      border-color: var(--cyan-primary);
    }

    .ns-comment-row {
      background: rgba(6, 17, 22, 0.65);
      border: 1px solid rgba(34, 211, 238, 0.1);
      border-radius: 10px;
      padding: 8px 12px;
      margin-bottom: 6px;
      font-size: 0.83rem;
    }

    .ns-comment-author {
      color: var(--cyan-primary);
      font-weight: 700;
      margin-right: 6px;
    }

    .ns-side-card {
      background: var(--bg-card);
      border: 1px solid var(--border-subtle);
      border-radius: 14px;
      padding: 14px;
    }

    .ns-side-title {
      margin: 0 0 8px;
      font-size: 0.95rem;
      font-weight: 800;
      color: var(--text-primary);
    }

    .ns-side-copy {
      margin: 0 0 12px;
      font-size: 0.82rem;
      line-height: 1.5;
      color: var(--text-secondary);
    }

    .ns-stat-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }

    .ns-stat-box {
      background: var(--bg-elevated);
      border: 1px solid var(--border-subtle);
      border-radius: 10px;
      padding: 9px 10px;
    }

    .ns-stat-val {
      display: block;
      font-size: 1rem;
      font-weight: 800;
      color: var(--cyan-primary);
    }

    .ns-stat-lbl {
      font-size: 0.72rem;
      color: var(--text-muted);
    }

    .ns-field-row {
      display: flex;
      gap: 6px;
      margin-top: 8px;
    }

    .ns-field-input {
      width: 100%;
      background: var(--bg-canvas);
      color: var(--text-primary);
      border: 1px solid var(--border-subtle);
      border-radius: 8px;
      padding: 7px 10px;
      font-size: 0.82rem;
    }

    .ns-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 80;
      background: rgba(2, 8, 12, 0.78);
      backdrop-filter: blur(4px);
      display: grid;
      place-items: center;
      padding: 16px;
    }

    .ns-modal-card {
      width: 100%;
      max-width: 480px;
      background: var(--bg-card);
      border: 1px solid var(--border-strong);
      border-radius: 16px;
      padding: 18px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6);
    }

    .ns-modal-stack {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin: 12px 0 14px;
    }

    .ns-state-box {
      background: var(--bg-card);
      border: 1px solid var(--border-subtle);
      border-radius: 14px;
      padding: 28px 18px;
      text-align: center;
      color: var(--text-secondary);
    }

    .ns-toast {
      position: fixed;
      bottom: 20px;
      right: 20px;
      z-index: 9999;
      background: var(--bg-elevated);
      color: var(--text-primary);
      border: 1px solid var(--cyan-primary);
      border-radius: 10px;
      padding: 10px 14px;
      font-size: 0.84rem;
      font-weight: 600;
    }

    @media (max-width: 1140px) {
      .ns-app-layout, .ns-app-layout.is-sidebar-collapsed {
        grid-template-columns: 215px minmax(0, 1fr);
      }
      .ns-right-rail { display: none; }
    }

    @media (max-width: 760px) {
      .ns-app-layout, .ns-app-layout.is-sidebar-collapsed {
        grid-template-columns: minmax(0, 1fr);
      }
      .ns-left-rail {
        position: static;
        opacity: 1 !important;
        pointer-events: auto !important;
        padding: 8px !important;
        border-width: 1px !important;
      }
    }
  `;
  document.head.appendChild(style);
}

function showToast(msg) {
  const existing = document.querySelector(".ns-toast");
  if (existing) existing.remove();
  const el = document.createElement("div");
  el.className = "ns-toast";
  el.textContent = msg;
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 2200);
}

function getTabQueryValue(tabLabel) {
  const map = {
    "Hot": "hot",
    "Independent media": "independent_media",
    "AI scored": "ai_scored",
  };
  return map[tabLabel] || "hot";
}

function normalizePost(raw) {
  const isIndependent =
    Boolean(raw.isIndependentMedia ?? raw.is_independent_media) ||
    raw.sourceType === "independent_media" ||
    raw.source_type === "independent_media";
  const rawAiScore = raw.aiScore ?? raw.ai_score ?? raw.credibilityScore ?? null;
  const aiScore = isIndependent ? null : rawAiScore;

  return {
    id: String(raw.id ?? raw._id ?? crypto.randomUUID()),
    title: raw.title ?? "Untitled Post",
    url: raw.url ?? raw.link ?? "#",
    sourceName: raw.sourceName ?? raw.source_name ?? raw.source ?? "Unknown Source",
    author: raw.author ?? raw.outlet ?? "",
    topic: raw.topic ?? raw.category ?? "US politics",
    publishedAt: raw.publishedAt ?? raw.published_at ?? raw.createdAt ?? "",
    isIndependent,
    aiScore,
    summary: raw.summary ?? raw.aiSummary ?? raw.ai_summary ?? "",
    score: Number(raw.score ?? raw.votes ?? raw.upvotes ?? 0),
    commentCount: Number(raw.commentCount ?? raw.comment_count ?? raw.commentsCount ?? 0),
    shareUrl:
      raw.shareUrl ??
      raw.share_url ??
      `${window.location.origin}${window.location.pathname}?post=${encodeURIComponent(String(raw.id ?? raw._id ?? ""))}`,
  };
}

async function fetchUserState() {
  const base = FEED_CONFIG.apiBaseUrl.replace(/\/+$/, "");
  try {
    const res = await fetch(`${base}${FEED_CONFIG.endpoints.userState}`, {
      headers: apiHeaders(),
    });
    if (!res.ok) return;
    const data = await res.json();
    feedState.savedPostIds = new Set(Array.isArray(data.savedPostIds) ? data.savedPostIds : []);
    feedState.userVotes.clear();
    if (data.votes && typeof data.votes === "object") {
      for (const [postId, dir] of Object.entries(data.votes)) {
        feedState.userVotes.set(String(postId), Number(dir) || 0);
      }
    }
  } catch {}
}

async function fetchPosts(tabLabel = feedState.activeTab) {
  feedState.loading = true;
  feedState.error = null;
  renderApp();

  const base = FEED_CONFIG.apiBaseUrl.replace(/\/+$/, "");
  const params = new URLSearchParams({
    tab: getTabQueryValue(tabLabel),
    limit: String(FEED_CONFIG.pageSize),
  });
  if (feedState.selectedTopic !== "All") params.set("topic", feedState.selectedTopic);
  if (feedState.selectedSource !== "All") params.set("source", feedState.selectedSource);
  if (feedState.searchQuery.trim()) params.set("q", feedState.searchQuery.trim());

  try {
    const res = await fetch(`${base}${FEED_CONFIG.endpoints.posts}?${params.toString()}`, {
      headers: apiHeaders(),
    });
    if (!res.ok) throw new Error(`Request failed (${res.status})`);
    const data = await res.json();
    const items = Array.isArray(data) ? data : Array.isArray(data.posts) ? data.posts : [];
    feedState.posts = items.map(normalizePost);
    if (feedState.focusedPostId) {
      feedState.expandedComments.add(feedState.focusedPostId);
    }
  } catch (err) {
    feedState.error = err instanceof Error ? err.message : "Failed to load feed.";
    feedState.posts = [];
  } finally {
    feedState.loading = false;
    renderApp();
  }
}

async function handleVote(postId, direction) {
  const post = feedState.posts.find((p) => p.id === postId);
  if (!post) return;

  const prevVote = feedState.userVotes.get(postId) ?? 0;
  const nextVote = prevVote === direction ? 0 : direction;
  const delta = nextVote - prevVote;

  feedState.userVotes.set(postId, nextVote);
  post.score += delta;
  renderApp();

  const base = FEED_CONFIG.apiBaseUrl.replace(/\/+$/, "");
  try {
    const res = await fetch(`${base}${FEED_CONFIG.endpoints.vote(postId)}`, {
      method: "POST",
      headers: apiHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ direction: nextVote, delta }),
    });
    if (res.ok) {
      const updated = await res.json();
      if (typeof updated.score === "number") {
        post.score = updated.score;
        renderApp();
      }
    }
  } catch {}
}

async function handleToggleSave(postId) {
  if (feedState.savedPostIds.has(postId)) {
    feedState.savedPostIds.delete(postId);
  } else {
    feedState.savedPostIds.add(postId);
  }
  renderApp();

  const base = FEED_CONFIG.apiBaseUrl.replace(/\/+$/, "");
  try {
    const res = await fetch(`${base}${FEED_CONFIG.endpoints.saved}`, {
      method: "POST",
      headers: apiHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ postId }),
    });
    if (res.ok) {
      const data = await res.json();
      feedState.savedPostIds = new Set(Array.isArray(data.savedPostIds) ? data.savedPostIds : []);
      renderApp();
    }
  } catch {}
}

async function toggleComments(postId) {
  if (feedState.expandedComments.has(postId)) {
    feedState.expandedComments.delete(postId);
    renderApp();
    return;
  }
  feedState.expandedComments.add(postId);
  renderApp();

  if (!feedState.commentsByPost.has(postId)) {
    const base = FEED_CONFIG.apiBaseUrl.replace(/\/+$/, "");
    try {
      const res = await fetch(`${base}${FEED_CONFIG.endpoints.comments(postId)}`, {
        headers: apiHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        feedState.commentsByPost.set(postId, Array.isArray(data) ? data : data.comments ?? []);
        renderApp();
      }
    } catch {
      feedState.commentsByPost.set(postId, []);
    }
  }
}

async function submitComment(postId, text) {
  const trimmed = text.trim();
  if (!trimmed) return;

  const existing = feedState.commentsByPost.get(postId) ?? [];
  const optimistic = {
    id: `local-${Date.now()}`,
    author: feedState.userId,
    body: trimmed,
    createdAt: "Just now",
  };

  feedState.commentsByPost.set(postId, [optimistic, ...existing]);
  const post = feedState.posts.find((p) => p.id === postId);
  if (post) post.commentCount += 1;
  renderApp();

  const base = FEED_CONFIG.apiBaseUrl.replace(/\/+$/, "");
  try {
    const res = await fetch(`${base}${FEED_CONFIG.endpoints.comments(postId)}`, {
      method: "POST",
      headers: apiHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ body: trimmed, author: feedState.userId }),
    });
    if (res.ok) {
      const created = await res.json();
      const current = feedState.commentsByPost.get(postId) ?? [];
      feedState.commentsByPost.set(
        postId,
        current.map((c) => (c.id === optimistic.id ? (created.comment ?? created) : c))
      );
      if (typeof created.commentCount === "number" && post) {
        post.commentCount = created.commentCount;
      }
      renderApp();
    }
  } catch {
    showToast("Comment added locally");
  }
}

async function handleShare(post) {
  const target = post.shareUrl || post.url || window.location.href;
  try {
    if (navigator.share) {
      await navigator.share({ title: post.title, url: target });
      return;
    }
    await navigator.clipboard.writeText(target);
    showToast("Post link copied");
  } catch {
    showToast("Unable to share link");
  }
}

async function submitNewsletterImport(payload) {
  const base = FEED_CONFIG.apiBaseUrl.replace(/\/+$/, "");
  try {
    const res = await fetch(`${base}${FEED_CONFIG.endpoints.importNewsletter}`, {
      method: "POST",
      headers: apiHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Import failed (${res.status})`);
    }
    feedState.importModalOpen = false;
    feedState.activeView = "feed";
    feedState.activeTab = "Independent media";
    showToast("Newsletter imported into Independent media");
    await fetchPosts("Independent media");
  } catch (err) {
    showToast(err instanceof Error ? err.message : "Could not import newsletter");
  }
}

function getVisiblePosts() {
  let list = [...feedState.posts];

  if (feedState.activeView === "saved") {
    list = list.filter((p) => feedState.savedPostIds.has(p.id));
  }

  if (feedState.selectedTopic !== "All") {
    list = list.filter((p) => String(p.topic || "").toLowerCase() === feedState.selectedTopic.toLowerCase());
  }

  if (feedState.selectedSource !== "All") {
    list = list.filter((p) => String(p.sourceName || "").toLowerCase() === feedState.selectedSource.toLowerCase());
  }

  const q = feedState.searchQuery.trim().toLowerCase();
  if (q) {
    list = list.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.sourceName.toLowerCase().includes(q) ||
        p.topic.toLowerCase().includes(q)
    );
  }

  return list;
}

function renderPostCard(post) {
  const userVote = feedState.userVotes.get(post.id) ?? 0;
  const isSaved = feedState.savedPostIds.has(post.id);
  const isCommentsOpen = feedState.expandedComments.has(post.id);
  const isFocused = feedState.focusedPostId === post.id;
  const comments = feedState.commentsByPost.get(post.id) ?? [];

  const sourceChip = post.isIndependent
    ? `<span class="ns-chip">Independent media</span>`
    : `<span class="ns-chip ns-chip--source">${escapeHtml(post.sourceName)}</span>`;

  const topicChip = post.topic
    ? `<span class="ns-chip ns-chip--topic">${escapeHtml(post.topic)}</span>`
    : "";

  const aiChip =
    !post.isIndependent && post.aiScore !== null && post.aiScore !== undefined
      ? `<span class="ns-chip">AI Score: ${escapeHtml(String(post.aiScore))}</span>`
      : "";

  const summaryHtml = post.summary
    ? `<div class="ns-summary-panel"><span class="ns-summary-kicker">Article Summary</span>${escapeHtml(post.summary)}</div>`
    : "";

  const commentsHtml = isCommentsOpen
    ? `
      <div class="ns-comments-box">
        <form class="ns-comment-form" data-comment-form="${escapeHtml(post.id)}">
          <input type="text" class="ns-comment-input" placeholder="Add a comment..." required />
          <button type="submit" class="ns-pill-action">Post</button>
        </form>
        <div>
          ${
            comments.length
              ? comments
                  .map(
                    (c) => `
                  <div class="ns-comment-row">
                    <span class="ns-comment-author">${escapeHtml(c.author ?? c.user ?? "Reader")}</span>
                    <span>${escapeHtml(c.body ?? c.text ?? c.content ?? "")}</span>
                  </div>
                `
                  )
                  .join("")
              : `<div class="ns-post-top">No comments yet.</div>`
          }
        </div>
      </div>
    `
    : "";

  return `
    <article class="ns-post-card ${isFocused ? "is-focused" : ""}" data-post-id="${escapeHtml(post.id)}">
      <div class="ns-post-top">
        <div class="ns-post-meta-left">
          ${sourceChip}
          ${topicChip}
          ${aiChip}
          ${post.author ? `<span>${escapeHtml(post.author)}</span>` : ""}
          ${post.publishedAt ? `<span>• ${escapeHtml(post.publishedAt)}</span>` : ""}
        </div>
      </div>

      <h3 class="ns-post-title">
        <a href="${escapeAttr(post.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(post.title)}</a>
      </h3>

      ${summaryHtml}

      <div class="ns-action-bar">
        <div class="ns-vote-pill">
          <button type="button" class="ns-vote-btn ${userVote === 1 ? "is-upvoted" : ""}" data-vote="1" data-post-id="${escapeHtml(post.id)}" aria-label="Upvote">▲</button>
          <span class="ns-vote-score">${post.score}</span>
          <button type="button" class="ns-vote-btn ${userVote === -1 ? "is-downvoted" : ""}" data-vote="-1" data-post-id="${escapeHtml(post.id)}" aria-label="Downvote">▼</button>
        </div>

        <button type="button" class="ns-pill-action" data-toggle-comments="${escapeHtml(post.id)}">
          💬 ${post.commentCount}
        </button>

        <button type="button" class="ns-pill-action ${isSaved ? "is-saved" : ""}" data-save-post="${escapeHtml(post.id)}">
          ${isSaved ? "★ Saved" : "☆ Save"}
        </button>

        <button type="button" class="ns-pill-action" data-share-post="${escapeHtml(post.id)}">
          ↗ Share
        </button>
      </div>

      ${commentsHtml}
    </article>
  `;
}

function renderImportModal() {
  if (!feedState.importModalOpen) return "";
  return `
    <div class="ns-modal-backdrop" id="ns-import-backdrop">
      <div class="ns-modal-card" role="dialog" aria-modal="true" aria-label="Import Independent Newsletter">
        <h2 class="ns-side-title">Auto-Import Independent Newsletter</h2>
        <p class="ns-side-copy">
          Add an independent newsletter or RSS feed directly to <strong>Independent media</strong>. Independent media items never display AI credibility scores.
        </p>
        <form id="ns-import-form" class="ns-modal-stack">
          <input type="text" name="publicationName" class="ns-field-input" placeholder="Newsletter / Publication Name" required />
          <input type="url" name="feedUrl" class="ns-field-input" placeholder="RSS or Newsletter URL (https://...)" />
          <input type="text" name="topic" class="ns-field-input" value="US politics" placeholder="Topic (e.g., US politics)" />
          <input type="text" name="headline" class="ns-field-input" placeholder="Featured issue headline (optional)" />
          <textarea name="summary" rows="3" class="ns-field-input" placeholder="Brief issue summary (optional)"></textarea>
          <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:4px;">
            <button type="button" class="ns-pill-action" id="ns-close-import-btn">Cancel</button>
            <button type="submit" class="ns-pill-btn ns-pill-btn--primary">Import Feed</button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function renderApp() {
  const root = document.getElementById("feed-root");
  if (!root) return;

  const leftTabsHtml = FEED_CONFIG.tabs
    .map((tab) => {
      const icon = tab === "Hot" ? "🔥" : tab === "Independent media" ? "📰" : "⚡";
      const activeClass = feedState.activeView === "feed" && feedState.activeTab === tab ? "is-active" : "";
      return `
        <button type="button" class="ns-nav-item ${activeClass}" data-tab="${escapeAttr(tab)}">
          <span>${icon} ${escapeHtml(tab)}</span>
        </button>
      `;
    })
    .join("");

  const savedActiveClass = feedState.activeView === "saved" ? "is-active" : "";

  const centerTabsHtml = FEED_CONFIG.tabs
    .map((tab) => {
      const activeClass = feedState.activeView === "feed" && feedState.activeTab === tab ? "is-active" : "";
      return `<button type="button" class="ns-tab-btn ${activeClass}" data-tab="${escapeAttr(tab)}">${escapeHtml(tab)}</button>`;
    })
    .join("");

  const topics = ["All", "US politics", ...Array.from(new Set(feedState.posts.map((p) => p.topic).filter((t) => t && t !== "US politics")))];
  const sources = ["All", ...Array.from(new Set(feedState.posts.map((p) => p.sourceName).filter(Boolean)))];

  const topicPillsHtml = topics
    .map((topic) => {
      const active = feedState.selectedTopic.toLowerCase() === topic.toLowerCase() ? "is-active" : "";
      return `<button type="button" class="ns-filter-pill ${active}" data-topic="${escapeAttr(topic)}">${escapeHtml(topic)}</button>`;
    })
    .join("");

  const sourceOptionsHtml = sources
    .map((src) => `<option value="${escapeAttr(src)}" ${feedState.selectedSource === src ? "selected" : ""}>${escapeHtml(src === "All" ? "All Sources" : src)}</option>`)
    .join("");

  const visiblePosts = getVisiblePosts();

  let streamHtml = "";
  if (feedState.loading) {
    streamHtml = `<div class="ns-state-box">Loading ${escapeHtml(feedState.activeTab)}...</div>`;
  } else if (feedState.error) {
    streamHtml = `
      <div class="ns-state-box">
        <p>Could not load feed: ${escapeHtml(feedState.error)}</p>
        <button type="button" class="ns-pill-action" id="ns-retry-btn">Retry</button>
      </div>
    `;
  } else if (!visiblePosts.length) {
    streamHtml = `<div class="ns-state-box">No matching items in this view.</div>`;
  } else {
    streamHtml = `<div class="ns-post-stream">${visiblePosts.map(renderPostCard).join("")}</div>`;
  }

  const totalScore = feedState.posts.reduce((acc, p) => acc + (Number(p.score) || 0), 0);
  const totalComments = feedState.posts.reduce((acc, p) => acc + (Number(p.commentCount) || 0), 0);

  root.innerHTML = `
    <div class="ns-app-layout ${feedState.sidebarOpen ? "" : "is-sidebar-collapsed"}">
      <aside class="ns-left-rail" aria-label="Feed navigation">
        <div class="ns-rail-section-title">Feeds</div>
        ${leftTabsHtml}
        <button type="button" class="ns-nav-item ${savedActiveClass}" id="ns-view-saved-btn">
          <span>★ Saved Posts</span>
          <span>${feedState.savedPostIds.size}</span>
        </button>
        <div class="ns-rail-divider"></div>
        <div class="ns-rail-note">
          AI credibility scores apply only to mainstream media; independent media is never AI-scored.
        </div>
      </aside>

      <main class="ns-center-col">
        <div class="ns-feed-header-bar">
          <div class="ns-tab-group">${centerTabsHtml}</div>
          <span class="ns-feed-count">${visiblePosts.length} items</span>
        </div>

        <div class="ns-filter-bar">
          <div class="ns-filter-group">${topicPillsHtml}</div>
          <select id="ns-source-select" class="ns-select" aria-label="Filter by source">
            ${sourceOptionsHtml}
          </select>
        </div>

        ${streamHtml}
      </main>

      <aside class="ns-right-rail" aria-label="NewsScope overview">
        <div class="ns-side-card">
          <h2 class="ns-side-title">NewsScope Sync</h2>
          <p class="ns-side-copy">
            Shared feed, votes, comments, and saved items synced through ${escapeHtml(FEED_CONFIG.apiBaseUrl)}.
          </p>
          <div class="ns-stat-grid">
            <div class="ns-stat-box">
              <span class="ns-stat-val">${totalScore}</span>
              <span class="ns-stat-lbl">Total Score</span>
            </div>
            <div class="ns-stat-box">
              <span class="ns-stat-val">${totalComments}</span>
              <span class="ns-stat-lbl">Comments</span>
            </div>
          </div>
        </div>

        <div class="ns-side-card">
          <h2 class="ns-side-title">Reader Handle</h2>
          <p class="ns-side-copy" style="margin-bottom:6px;">
            Used across web votes, comments, and saved posts.
          </p>
          <div class="ns-field-row">
            <input type="text" id="ns-handle-input" class="ns-field-input" value="${escapeAttr(feedState.userId)}" />
            <button type="button" class="ns-pill-action" id="ns-save-handle-btn">Set</button>
          </div>
        </div>
      </aside>
    </div>
    ${renderImportModal()}
  `;

  const sourceSelect = document.getElementById("ns-source-select");
  if (sourceSelect) {
    sourceSelect.addEventListener("change", (e) => {
      feedState.selectedSource = e.target.value;
      renderApp();
    });
  }

  const saveHandleBtn = document.getElementById("ns-save-handle-btn");
  const handleInput = document.getElementById("ns-handle-input");
  if (saveHandleBtn && handleInput) {
    saveHandleBtn.addEventListener("click", async () => {
      const nextHandle = handleInput.value.trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48);
      if (!nextHandle) return;
      feedState.userId = nextHandle;
      localStorage.setItem("ns_user_id", nextHandle);
      await fetchUserState();
      await fetchPosts(feedState.activeTab);
      showToast(`Active handle: ${nextHandle}`);
    });
  }
}

function bindEvents() {
  const root = document.getElementById("feed-root");
  if (!root) return;

  const sidebarBtn = document.getElementById("ns-sidebar-toggle");
  if (sidebarBtn) {
    sidebarBtn.addEventListener("click", () => {
      feedState.sidebarOpen = !feedState.sidebarOpen;
      renderApp();
    });
  }

  const searchInput = document.getElementById("ns-feed-search");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      feedState.searchQuery = e.target.value || "";
      renderApp();
    });
  }

  const refreshBtn = document.getElementById("ns-refresh-btn");
  if (refreshBtn) {
    refreshBtn.addEventListener("click", async () => {
      await fetchUserState();
      await fetchPosts(feedState.activeTab);
      showToast("Synced with API");
    });
  }

  const importBtn = document.getElementById("ns-import-newsletter-btn");
  if (importBtn) {
    importBtn.addEventListener("click", () => {
      feedState.importModalOpen = true;
      renderApp();
    });
  }

  root.addEventListener("click", (event) => {
    const target = event.target.closest("button");
    if (!target) return;

    if (target.id === "ns-retry-btn") return fetchPosts(feedState.activeTab);
    if (target.id === "ns-view-saved-btn") {
      feedState.activeView = "saved";
      renderApp();
      return;
    }
    if (target.id === "ns-close-import-btn") {
      feedState.importModalOpen = false;
      renderApp();
      return;
    }

    const topic = target.getAttribute("data-topic");
    if (topic) {
      feedState.selectedTopic = topic;
      renderApp();
      return;
    }

    const tab = target.getAttribute("data-tab");
    if (tab) {
      feedState.activeView = "feed";
      feedState.activeTab = tab;
      fetchPosts(tab);
      return;
    }

    const voteDir = target.getAttribute("data-vote");
    const votePostId = target.getAttribute("data-post-id");
    if (voteDir && votePostId) return handleVote(votePostId, Number(voteDir));

    const savePostId = target.getAttribute("data-save-post");
    if (savePostId) return handleToggleSave(savePostId);

    const commentPostId = target.getAttribute("data-toggle-comments");
    if (commentPostId) return toggleComments(commentPostId);

    const sharePostId = target.getAttribute("data-share-post");
    if (sharePostId) {
      const post = feedState.posts.find((p) => p.id === sharePostId);
      if (post) handleShare(post);
    }
  });

  root.addEventListener("submit", (event) => {
    if (event.target.id === "ns-import-form") {
      event.preventDefault();
      const formData = new FormData(event.target);
      submitNewsletterImport({
        publicationName: String(formData.get("publicationName") || ""),
        feedUrl: String(formData.get("feedUrl") || ""),
        topic: String(formData.get("topic") || "US politics"),
        headline: String(formData.get("headline") || ""),
        summary: String(formData.get("summary") || ""),
      });
      return;
    }

    const form = event.target.closest("form[data-comment-form]");
    if (!form) return;
    event.preventDefault();
    const postId = form.getAttribute("data-comment-form");
    const input = form.querySelector("input");
    if (postId && input) {
      submitComment(postId, input.value);
      input.value = "";
    }
  });
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(value) {
  return escapeHtml(value);
}

document.addEventListener("DOMContentLoaded", async () => {
  injectStyles();
  bindEvents();
  await fetchUserState();
  await fetchPosts(feedState.activeTab);
});
