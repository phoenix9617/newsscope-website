'use client';

import React, { Suspense, useEffect, useState, useMemo, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import {
  Globe,
  ExternalLink,
  ArrowBigUp,
  ArrowBigDown,
  MessageSquare,
  Share2,
  Trash2,
  Loader2,
  Calendar,
  Sparkles,
  Clock,
  Pencil,
  ArrowLeft,
  Newspaper,
  Check,
  Flame,
  Sparkle,
} from 'lucide-react';

interface PublicationDetail {
  id: string;
  name: string;
  websiteUrl: string;
  rssFeedUrl?: string | null;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  description?: string | null;
  twitterUrl?: string | null;
  linkedInUrl?: string | null;
  youTubeUrl?: string | null;
  instagramUrl?: string | null;
  createdAt: string;
  ownerName?: string | null;
  autoImportEnabled?: boolean;
  autoImportFrequency?: string;
  autoImportTime?: string;
}

interface PublicationArticle {
  id: string;
  title: string;
  summary?: string | null;
  url: string;
  imageUrl?: string | null;
  publishedAt: string;
  upvotesCount: number;
  downvotesCount: number;
  commentsCount: number;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5115';

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr. ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function PublicationProfileContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pubId = searchParams.get('id');

  const { user } = useAuth();
  const token = user?.token || null;

  const [publication, setPublication] = useState<PublicationDetail | null>(null);
  const [articles, setArticles] = useState<PublicationArticle[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [deletingArticleId, setDeletingArticleId] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'new' | 'top'>('new');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const loadPublicationData = useCallback(async () => {
    if (!pubId) {
      setBannerMsg({ type: 'error', text: 'Missing publication ID.' });
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const pubRes = await fetch(`${API_BASE}/api/newsletters/publications/${pubId}/public-profile`);
      if (!pubRes.ok) {
        setBannerMsg({ type: 'error', text: 'Publication not found.' });
        setLoading(false);
        return;
      }

      const pubData = await pubRes.json();
      let mergedPub: PublicationDetail = pubData.publication;
      setArticles(pubData.articles || []);

      if (token) {
        const myRes = await fetch(`${API_BASE}/api/newsletters/publications`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (myRes.ok) {
          const myPubs: PublicationDetail[] = await myRes.json();
          const owned = myPubs.find((p) => p.id.toLowerCase() === pubId.toLowerCase());
          if (owned) {
            setIsOwner(true);
            mergedPub = { ...mergedPub, ...owned };
          }
        }
      }

      setPublication(mergedPub);
    } catch {
      setBannerMsg({ type: 'error', text: 'Could not load publication profile.' });
    } finally {
      setLoading(false);
    }
  }, [pubId, token]);

  useEffect(() => {
    loadPublicationData();
  }, [loadPublicationData]);

  const sortedArticles = useMemo(() => {
    const copy = [...articles];
    if (sortBy === 'top') {
      return copy.sort(
        (a, b) => b.upvotesCount - b.downvotesCount - (a.upvotesCount - a.downvotesCount)
      );
    }
    return copy.sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
  }, [articles, sortBy]);

  const handleImportLatest = async () => {
    if (!pubId || importing || !token) return;

    setImporting(true);
    setBannerMsg(null);
    try {
      const res = await fetch(`${API_BASE}/api/newsletters/publications/${pubId}/import-latest`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBannerMsg({ type: 'error', text: data.message || 'Could not import latest issue.' });
      } else {
        setBannerMsg({ type: 'success', text: data.message || 'Newest issue imported!' });
        await loadPublicationData();
      }
    } catch {
      setBannerMsg({ type: 'error', text: 'Network error while importing latest issue.' });
    } finally {
      setImporting(false);
    }
  };

  const handleDeleteArticle = async (articleId: string) => {
    if (!token || deletingArticleId) return;

    setDeletingArticleId(articleId);
    setBannerMsg(null);
    try {
      const res = await fetch(`${API_BASE}/api/newsletters/articles/${articleId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBannerMsg({ type: 'error', text: data.message || 'Could not delete article.' });
      } else {
        setArticles((prev) => prev.filter((a) => a.id !== articleId));
        setBannerMsg({ type: 'success', text: data.message || 'Article deleted.' });
      }
    } catch {
      setBannerMsg({ type: 'error', text: 'Network error while deleting article.' });
    } finally {
      setDeletingArticleId(null);
    }
  };

  const handleShare = (article: PublicationArticle) => {
    navigator.clipboard?.writeText(article.url);
    setCopiedId(article.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const socialItems = useMemo(() => {
    if (!publication) return [];
    const list: { label: string; handle: string; url: string; badgeBg: string; badgeText: string }[] = [];

    if (publication.twitterUrl) {
      list.push({
        label: 'X / Twitter',
        handle: publication.twitterUrl.replace(/^https?:\/\/(www\.)?(twitter|x)\.com\//i, '@').replace(/\/$/, ''),
        url: publication.twitterUrl,
        badgeBg: 'bg-neutral-800 border-neutral-700',
        badgeText: '𝕏',
      });
    }
    if (publication.linkedInUrl) {
      list.push({
        label: 'LinkedIn',
        handle: 'LinkedIn Page',
        url: publication.linkedInUrl,
        badgeBg: 'bg-sky-950 border-sky-800/70 text-sky-300',
        badgeText: 'in',
      });
    }
    if (publication.youTubeUrl) {
      list.push({
        label: 'YouTube',
        handle: 'YouTube Channel',
        url: publication.youTubeUrl,
        badgeBg: 'bg-red-950 border-red-800/70 text-red-400',
        badgeText: '▶',
      });
    }
    if (publication.instagramUrl) {
      list.push({
        label: 'Instagram',
        handle: publication.instagramUrl.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '@').replace(/\/$/, ''),
        url: publication.instagramUrl,
        badgeBg: 'bg-pink-950 border-pink-800/70 text-pink-300',
        badgeText: 'IG',
      });
    }
    return list;
  }, [publication]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0b0e11] text-gray-200 flex items-center justify-center">
        <div className="text-sm text-gray-400 animate-pulse">Loading publication...</div>
      </div>
    );
  }

  if (!publication) {
    return (
      <div className="min-h-screen bg-[#0b0e11] text-gray-200 flex flex-col items-center justify-center gap-4">
        <p className="text-sm text-red-400">{bannerMsg?.text || 'Publication not found.'}</p>
        <Link
          href="/"
          className="px-4 py-2 rounded-full bg-blue-600 text-white text-xs font-semibold"
        >
          Back to News Feed
        </Link>
      </div>
    );
  }

  const cleanDomain = publication.websiteUrl.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');

  return (
    <div className="min-h-screen bg-[#0b0e11] text-gray-100">
      <div className="max-w-[1440px] mx-auto flex">
        {/* LEFT SIDEBAR */}
        <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 border-r border-white/10 min-h-[calc(100vh-56px)] px-3 py-4 sticky top-14 self-start">
          <nav className="space-y-1 pb-3 border-b border-white/10">
            <Link
              href="/"
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-300 hover:bg-white/5 transition"
            >
              <Newspaper className="w-4 h-4 text-gray-400" />
              <span>Main News Feed</span>
            </Link>
            {isOwner && (
              <Link
                href="/publications"
                className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-300 hover:bg-white/5 transition"
              >
                <ArrowLeft className="w-4 h-4 text-gray-400" />
                <span>All Publications</span>
              </Link>
            )}
          </nav>

          {/* SOCIALS SECTION */}
          <div className="pt-4">
            <div className="px-3 mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider uppercase text-gray-400">
                Socials
              </span>
              <span className="text-[10px] text-gray-500">{socialItems.length}</span>
            </div>

            {socialItems.length === 0 ? (
              <div className="px-3 py-2 text-xs text-gray-500">
                No social profiles linked yet.
                {isOwner && (
                  <button
                    onClick={() => router.push('/publications')}
                    className="block mt-1 text-blue-400 hover:underline"
                  >
                    + Add social links
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                {socialItems.map((item) => (
                  <a
                    key={item.label}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg hover:bg-white/5 transition group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full border flex items-center justify-center text-[11px] font-bold shrink-0 ${item.badgeBg}`}
                      >
                        {item.badgeText}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-gray-200 group-hover:text-white truncate">
                          {item.label}
                        </div>
                        <div className="text-[10px] text-gray-500 truncate">{item.handle}</div>
                      </div>
                    </div>
                    <ExternalLink className="w-3 h-3 text-gray-600 group-hover:text-gray-300 shrink-0" />
                  </a>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* MAIN CENTER + RIGHT SIDEBAR */}
        <main className="flex-1 min-w-0 px-4 md:px-6 py-4">
          {bannerMsg && (
            <div
              className={`mb-4 px-4 py-2.5 rounded-xl border text-xs ${
                bannerMsg.type === 'error'
                  ? 'bg-red-950/60 border-red-800 text-red-200'
                  : 'bg-emerald-950/60 border-emerald-800 text-emerald-200'
              }`}
            >
              {bannerMsg.text}
            </div>
          )}

          {/* Community Banner + Overlapping Avatar Header */}
          <div className="mb-5">
            <div className="h-28 sm:h-36 w-full rounded-2xl overflow-hidden bg-gradient-to-r from-[#131b2e] via-[#182238] to-[#0f172a] border border-white/10 relative">
              {publication.bannerUrl && (
                <>
                  <img
                    src={publication.bannerUrl}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-35 scale-110"
                  />
                  <img
                    src={publication.bannerUrl}
                    alt={`${publication.name} banner`}
                    className="relative w-full h-full object-contain"
                  />
                </>
              )}
            </div>

            <div className="px-2 sm:px-4 -mt-8 sm:-mt-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4 relative z-10">
              <div className="flex items-end gap-3.5">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#141923] border-4 border-[#0b0e11] overflow-hidden flex items-center justify-center shrink-0 shadow-lg">
                  {publication.logoUrl ? (
                    <img
                      src={publication.logoUrl}
                      alt={publication.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Newspaper className="w-8 h-8 text-blue-400" />
                  )}
                </div>
                <div className="pb-1">
                  <div className="flex items-center gap-2">
                    <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                      {publication.name}
                    </h1>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/15 text-blue-300 border border-blue-500/30">
                      Newsletter
                    </span>
                  </div>
                  <span className="text-xs text-gray-400 inline-block mt-0.5">
                    {cleanDomain}
                  </span>
                </div>
              </div>

              {/* Single Publication Website Link + Owner Actions */}
              <div className="flex flex-wrap items-center gap-2 pb-1">
                <a
                  href={publication.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition"
                >
                  <Globe className="w-3.5 h-3.5" />
                  Website
                </a>

                {isOwner && (
                  <>
                    <button
                      onClick={handleImportLatest}
                      disabled={importing}
                      className="px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {importing ? 'Importing...' : '+ Import Latest'}
                    </button>
                    <Link
                      href="/publications"
                      className="px-3.5 py-1.5 rounded-full bg-transparent hover:bg-white/10 border border-white/25 text-xs font-semibold text-gray-200 inline-flex items-center gap-1.5 transition"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Manage
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* 2-Column Content Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_310px] gap-6 items-start">
            {/* CENTER FEED */}
            <div>
              <div className="flex items-center gap-2 pb-3 mb-3 border-b border-white/10">
                <button
                  onClick={() => setSortBy('new')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                    sortBy === 'new'
                      ? 'bg-white/15 text-white'
                      : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
                  }`}
                >
                  <Sparkle className="w-3.5 h-3.5" />
                  New
                </button>
                <button
                  onClick={() => setSortBy('top')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                    sortBy === 'top'
                      ? 'bg-white/15 text-white'
                      : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  Top
                </button>
              </div>

              {sortedArticles.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-[#12161f] p-8 text-center">
                  <p className="text-sm text-gray-300 font-medium">No issues imported yet</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {isOwner
                      ? 'Click "+ Import Latest" above to pull the newest issue from your publication.'
                      : 'Check back soon for new issues from this publication.'}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-white/10">
                  {sortedArticles.map((article) => {
                    const score = article.upvotesCount - article.downvotesCount;
                    return (
                      <article
                        key={article.id}
                        className="py-3.5 px-3 -mx-3 rounded-xl hover:bg-white/[0.03] transition flex items-start justify-between gap-4"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-[11px] text-gray-400 mb-1">
                            {publication.logoUrl && (
                              <img
                                src={publication.logoUrl}
                                alt=""
                                className="w-4 h-4 rounded-full object-cover"
                              />
                            )}
                            <span className="font-semibold text-gray-300">
                              {publication.ownerName || publication.name}
                            </span>
                            <span>•</span>
                            <span>{formatRelativeTime(article.publishedAt)}</span>
                          </div>

                          <a
                            href={article.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block text-base font-bold text-gray-100 hover:text-blue-400 transition leading-snug"
                          >
                            {article.title}
                          </a>

                          <a
                            href={article.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block text-xs text-blue-400/90 hover:underline truncate mt-1"
                          >
                            {article.url}
                          </a>

                          {article.summary && (
                            <p className="text-xs text-gray-400 line-clamp-2 mt-1.5">
                              {article.summary}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-2 mt-3">
                            <div className="inline-flex items-center rounded-full bg-white/[0.07] text-xs font-semibold text-gray-200">
                              <Link
                                href={`/?article=${article.id}`}
                                className="p-1.5 hover:text-orange-400 transition"
                                title="Upvote in feed"
                              >
                                <ArrowBigUp className="w-4 h-4" />
                              </Link>
                              <span className="px-1 text-[11px]">{score}</span>
                              <Link
                                href={`/?article=${article.id}`}
                                className="p-1.5 hover:text-blue-400 transition"
                                title="Downvote in feed"
                              >
                                <ArrowBigDown className="w-4 h-4" />
                              </Link>
                            </div>

                            <Link
                              href={`/?article=${article.id}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.12] text-xs font-semibold text-gray-200 transition"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>{article.commentsCount}</span>
                            </Link>

                            <button
                              type="button"
                              onClick={() => handleShare(article)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.12] text-xs font-semibold text-gray-200 transition"
                            >
                              {copiedId === article.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                  <span className="text-emerald-300">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Share2 className="w-3.5 h-3.5" />
                                  <span>Share</span>
                                </>
                              )}
                            </button>

                            {isOwner && (
                              <button
                                type="button"
                                onClick={() => handleDeleteArticle(article.id)}
                                disabled={deletingArticleId === article.id}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-950/50 hover:bg-rose-900/70 border border-rose-500/30 text-xs font-semibold text-rose-300 transition disabled:opacity-50"
                                title="Delete Article"
                              >
                                {deletingArticleId === article.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
                                <span>{deletingArticleId === article.id ? 'Deleting...' : 'Delete'}</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {article.imageUrl && (
                          <a
                            href={article.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-28 h-20 sm:w-36 sm:h-24 rounded-xl overflow-hidden border border-white/10 bg-[#151a24] shrink-0 relative group"
                          >
                            <img
                              src={article.imageUrl}
                              alt={article.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-200"
                            />
                            <span className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-black/75 text-white">
                              <ExternalLink className="w-3 h-3" />
                            </span>
                          </a>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {/* RIGHT SIDEBAR */}
            <aside className="space-y-4 sticky top-16">
              <div className="rounded-2xl bg-[#11151c] border border-white/10 p-4 space-y-4">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    About Publication
                  </h2>
                  <p className="text-sm font-bold text-white mt-2">{publication.name}</p>
                  {publication.description && (
                    <p className="text-xs text-gray-300 leading-relaxed mt-1.5">
                      {publication.description}
                    </p>
                  )}
                </div>

                <div className="space-y-2 text-xs text-gray-400 pt-2 border-t border-white/10">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-gray-500" />
                    <span>
                      Added{' '}
                      {new Date(publication.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Globe className="w-3.5 h-3.5 text-gray-500" />
                    <span>Public Newsletter</span>
                  </div>
                  {isOwner && publication.autoImportEnabled && (
                    <div className="flex items-center gap-2 text-emerald-400">
                      <Clock className="w-3.5 h-3.5" />
                      <span>
                        Auto-import: {publication.autoImportFrequency || 'Daily'} at{' '}
                        {publication.autoImportTime || '09:00'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/10">
                  <div>
                    <div className="text-sm font-bold text-white">{articles.length}</div>
                    <div className="text-[11px] text-gray-400">Imported Issues</div>
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">
                      {articles.reduce((acc, a) => acc + a.upvotesCount, 0)}
                    </div>
                    <div className="text-[11px] text-gray-400">Total Upvotes</div>
                  </div>
                </div>
              </div>

              {socialItems.length > 0 && (
                <div className="rounded-2xl bg-[#11151c] border border-white/10 p-4 space-y-2.5">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    Socials
                  </h3>
                  {socialItems.map((item) => (
                    <a
                      key={item.label}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2 px-3 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-gray-200 flex items-center justify-center gap-1.5 transition"
                    >
                      <span>{item.label}</span>
                      <ExternalLink className="w-3 h-3 text-gray-400" />
                    </a>
                  ))}
                </div>
              )}
            </aside>
          </div>
        </main>
      </div>
    </div>
  );
}

export default function PublicationProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0b0e11] text-gray-200 flex items-center justify-center">
          <div className="text-sm text-gray-400 animate-pulse">Loading publication...</div>
        </div>
      }
    >
      <PublicationProfileContent />
    </Suspense>
  );
}