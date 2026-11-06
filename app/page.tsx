'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import * as signalR from '@microsoft/signalr';
import { ArticleCard, ArticleData } from '@/components/ArticleCard';
import { initializeAdMob } from '@/utils/admob';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'https://api.newreachventure.com';

// Inline Reddit-Style In-Feed Promoted Card
function FeedAdCard({ index }: { index: number }) {
  return (
    <article className="w-full bg-[#0d111a] border border-gray-800/80 rounded-2xl p-4 shadow-sm hover:border-gray-700/80 transition flex flex-col gap-3">
      {/* Header Badge */}
      <div className="flex items-center justify-between text-xs text-gray-500">
        <div className="flex items-center gap-2">
          <span className="bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px] font-bold px-2 py-0.5 rounded tracking-wide uppercase">
            Promoted
          </span>
          <span className="text-gray-400 font-medium text-xs">Google AdMob Partner</span>
        </div>
        <span className="text-[10px] text-gray-600">Ad #{Math.floor(index / 4) + 1}</span>
      </div>

      {/* Ad Creative Canvas */}
      <div className="w-full bg-[#07090e] border border-dashed border-gray-800 rounded-xl p-5 flex flex-col items-center justify-center text-center min-h-[140px]">
        <div className="h-8 w-8 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center text-sm mb-2">
          📢
        </div>
        <h4 className="text-sm font-semibold text-gray-200">Featured Sponsored Placement</h4>
        <p className="text-xs text-gray-500 mt-1 max-w-sm">
          Relevant tools, products, and services curated for your news stream.
        </p>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between text-[11px] text-gray-500 pt-1 border-t border-gray-800/40">
        <span>Sponsored Content</span>
        <button className="text-blue-400 hover:text-blue-300 transition font-medium">
          Learn More →
        </button>
      </div>
    </article>
  );
}

export default function Home() {
  const [articles, setArticles] = useState<ArticleData[]>([]);
  const [filter, setFilter] = useState('trending');
  const [category, setCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // SignalR Active Instance Reference
  const [signalRConn, setSignalRConn] = useState<signalR.HubConnection | null>(null);

  // Bookmark & Modal State
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [selectedArticle, setSelectedArticle] = useState<ArticleData | null>(null);

  const observerTarget = useRef<HTMLDivElement | null>(null);
  const isFetchingRef = useRef(false);

  // Keep state accessible to async fetcher without triggering re-render cascades
  const filterRef = useRef(filter);
  const categoryRef = useRef(category);
  const searchRef = useRef(searchQuery);
  const pageRef = useRef(page);
  const hasMoreRef = useRef(hasMore);

  useEffect(() => { filterRef.current = filter; }, [filter]);
  useEffect(() => { categoryRef.current = category; }, [category]);
  useEffect(() => { searchRef.current = searchQuery; }, [searchQuery]);
  useEffect(() => { pageRef.current = page; }, [page]);
  useEffect(() => { hasMoreRef.current = hasMore; }, [hasMore]);

  // AdMob SDK Native Initialization
  useEffect(() => {
    let isCancelled = false;

    async function startMobileAds() {
      try {
        await new Promise((resolve) => setTimeout(resolve, 350));
        if (isCancelled) return;
        await initializeAdMob();
        console.log('[NewsScope] AdMob SDK initialized.');
      } catch (err) {
        console.warn('[NewsScope] AdMob SDK init warning:', err);
      }
    }

    startMobileAds();

    return () => {
      isCancelled = true;
    };
  }, []);

  // Toggle article bookmark status
  const handleToggleBookmark = (id: string) => {
    setBookmarkedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // Open & Close Article Detail Modal
  const handleOpenModal = (article: ArticleData) => {
    setSelectedArticle(article);
  };

  const handleCloseModal = () => {
    setSelectedArticle(null);
  };

  // Stable fetch articles logic
  const fetchArticles = useCallback(
    async (targetPage: number, isReset: boolean = false) => {
      if (isFetchingRef.current) return;
      if (!isReset && !hasMoreRef.current) return;

      isFetchingRef.current = true;
      setLoading(true);
      setError(null);

      try {
        const activeFilter = filterRef.current;
        const activeCategory = categoryRef.current;
        const activeSearch = searchRef.current;

        let url = `${API_BASE_URL}/api/articles?sort=${activeFilter}&page=${targetPage}&limit=10`;
        if (activeCategory) url += `&category=${encodeURIComponent(activeCategory)}`;
        if (activeSearch.trim()) url += `&q=${encodeURIComponent(activeSearch.trim())}`;

        const res = await fetch(url);
        if (!res.ok) {
          throw new Error(`Server returned status: ${res.status}`);
        }

        const data = await res.json();
        const incomingArticles: ArticleData[] = data.articles || [];

        setArticles((prev) => {
          if (isReset) return incomingArticles;
          const existingIds = new Set(prev.map((a) => a.id));
          const uniqueIncoming = incomingArticles.filter((a) => !existingIds.has(a.id));
          return [...prev, ...uniqueIncoming];
        });

        const moreAvailable = data.hasMore ?? incomingArticles.length === 10;
        setHasMore(moreAvailable);
        hasMoreRef.current = moreAvailable;

        setPage(targetPage + 1);
        pageRef.current = targetPage + 1;
      } catch (err: unknown) {
        console.error('Failed to fetch articles:', err);
        setError(`Failed to connect to backend server at ${API_BASE_URL}. Ensure .NET API is running.`);
      } finally {
        setLoading(false);
        isFetchingRef.current = false;
      }
    },
    []
  );

  // SignalR Real-Time Connection
  useEffect(() => {
    let isMounted = true;

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(`${API_BASE_URL}/hubs/articles`, {
        skipNegotiation: true,
        transport: signalR.HttpTransportType.WebSockets,
      })
      .withAutomaticReconnect()
      .configureLogging(signalR.LogLevel.None)
      .build();

    // 1. Article Voted Event
    connection.on(
      'ArticleVoted',
      (articleId: string, upvotesCount: number, downvotesCount: number) => {
        setArticles((prev) =>
          prev.map((article) =>
            article.id === articleId
              ? {
                  ...article,
                  upvotesCount,
                  downvotesCount,
                }
              : article
          )
        );
      }
    );

    // 2. New Article Ingested Event
    connection.on('ArticleIngested', (incoming: any) => {
      if (categoryRef.current && incoming.category && incoming.category.toLowerCase() !== categoryRef.current.toLowerCase()) {
        return;
      }

      const newArticle: ArticleData = {
        id: incoming.id,
        title: incoming.title,
        summary: incoming.summary || undefined,
        url: incoming.url,
        author: incoming.author || undefined,
        publishedAt: incoming.publishedAt,
        upvotesCount: 0,
        downvotesCount: 0,
        commentsCount: 0,
        category: incoming.category || undefined,
        isOpinion: incoming.isOpinion,
        opinionType: incoming.opinionType,
        isAnalyzing: true,
        source: {
          name: incoming.sourceName || 'RSS Feed',
        },
      };

      setArticles((prev) => {
        if (prev.some((a) => a.id === newArticle.id)) return prev;
        return [newArticle, ...prev];
      });
    });

    // 3. Article Evaluated Event
    connection.on('ArticleEvaluated', (evaluation: any) => {
      setArticles((prev) =>
        prev.map((art) => {
          if (art.id !== evaluation.articleId) return art;

          return {
            ...art,
            isAnalyzing: false,
            isOpinion: evaluation.isOpinion,
            opinionType: evaluation.opinionType,
            perspectiveSummary: evaluation.perspectiveSummary || undefined,
            assessment: {
              overallScore: evaluation.overallScore,
              claimVerification: evaluation.claimVerificationScore,
              sourceQuality: art.assessment?.sourceQuality ?? 80,
              supportingEvidence: art.assessment?.supportingEvidence ?? 80,
              contextCompleteness: art.assessment?.contextCompleteness ?? 80,
              headlineAccuracy: art.assessment?.headlineAccuracy ?? 80,
              factualConsistency: art.assessment?.factualConsistency ?? 80,
              reasoningSummary: evaluation.reasoningSummary || 'Analysis complete.',
              claimFlags: evaluation.claimFlags || [],
            },
          };
        })
      );
    });

    const startConnection = async () => {
      try {
        await connection.start();
        if (isMounted) {
          setSignalRConn(connection);
          if (categoryRef.current) {
            await connection.invoke('JoinCategoryFeed', categoryRef.current);
          }
        }
      } catch (err: any) {
        const errorMessage = String(err?.message || '');
        if (
          err?.name === 'AbortError' ||
          errorMessage.includes('stop() was called') ||
          errorMessage.includes('stopped during negotiation') ||
          errorMessage.includes('Failed to start the HttpConnection')
        ) {
          return;
        }
        console.error('SignalR Hub Connection Error:', err);
      }
    };

    startConnection();

    return () => {
      isMounted = false;
      if (connection.state === signalR.HubConnectionState.Connected) {
        if (categoryRef.current) {
          connection.invoke('LeaveCategoryFeed', categoryRef.current).catch(() => {});
        }
        connection.stop().catch(() => {});
      }
    };
  }, [category]);

  // Reset feed on filter tab click
  const handleFilterChange = (newTab: string) => {
    if (newTab === filter) return;
    setFilter(newTab);
    setArticles([]);
    setPage(1);
    setHasMore(true);
  };

  // Reset feed on category selection
  const handleCategoryChange = (newCategory: string | null) => {
    setCategory(newCategory === category ? null : newCategory);
    setArticles([]);
    setPage(1);
    setHasMore(true);
  };

  // Trigger feed load when filter or category changes
  useEffect(() => {
    isFetchingRef.current = false;
    fetchArticles(1, true);
  }, [filter, category, fetchArticles]);

  // IntersectionObserver for infinite scrolling
  useEffect(() => {
    const target = observerTarget.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMoreRef.current && !isFetchingRef.current) {
          fetchArticles(pageRef.current, false);
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(target);

    return () => {
      observer.unobserve(target);
    };
  }, [fetchArticles]);

  return (
    <div className="min-h-screen bg-[#07090e] text-gray-100 flex flex-col font-sans pb-16 md:pb-0">
      {/* Main Content Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr_320px] flex-1 max-w-[1500px] w-full mx-auto">
        {/* Left Sidebar: Feeds & Categories */}
        <aside className="hidden lg:block border-r border-gray-800/60 p-4 space-y-6 sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider px-2 mb-2">Feeds</p>
            {[
              { label: 'Home', icon: '🏠', tab: 'trending' },
              { label: 'Trending', icon: '🔥', tab: 'trending' },
              { label: 'AI Scored', icon: '✨', tab: 'ai-scored' },
              { label: 'New', icon: '⏱️', tab: 'new' },
              { label: 'Top', icon: '📈', tab: 'top' },
              { label: 'Most Discussed', icon: '💬', tab: 'discussed' },
              { label: 'Opinion', icon: '💭', tab: 'opinion' },
            ].map((item) => (
              <button
                key={item.label}
                onClick={() => handleFilterChange(item.tab)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs transition font-medium ${
                  filter === item.tab && item.label !== 'Home'
                    ? item.tab === 'ai-scored'
                      ? 'bg-purple-600/20 text-purple-300 border border-purple-500/30'
                      : 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
                    : 'text-gray-400 hover:bg-gray-800/50 hover:text-white'
                }`}
              >
                <span>{item.icon}</span>
                {item.label}
              </button>
            ))}
          </div>

          <hr className="border-gray-800/60" />

          <div className="space-y-1">
            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider px-2 mb-2">Categories</p>
            {[
              { label: 'World', icon: '🌐' },
              { label: 'Politics', icon: '🏛️' },
              { label: 'Technology', icon: '💻' },
              { label: 'Business', icon: '💼' },
              { label: 'Health', icon: '🩺' },
              { label: 'Science', icon: '🔬' },
              { label: 'Environment', icon: '🌱' },
              { label: 'Sports', icon: '⚽' },
              { label: 'Entertainment', icon: '🎬' },
              { label: 'Lifestyle', icon: '🎨' },
            ].map((cat) => (
              <button
                key={cat.label}
                onClick={() => handleCategoryChange(cat.label)}
                className={`w-full flex items-center gap-3 px-3 py-1.5 rounded-lg text-xs transition ${
                  category?.toLowerCase() === cat.label.toLowerCase()
                    ? 'bg-blue-600/30 text-blue-300 font-semibold'
                    : 'text-gray-400 hover:bg-gray-800/40 hover:text-white'
                }`}
              >
                <span>{cat.icon}</span>
                {cat.label}
              </button>
            ))}
          </div>
        </aside>

        {/* Center Column: Feed & Sorting Tabs */}
        <main className="p-4 md:p-6 overflow-y-auto">
          {/* Mobile & Tablet Search Bar */}
          <div className="mb-4 block md:hidden">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setArticles([]);
                setPage(1);
                fetchArticles(1, true);
              }}
              className="relative"
            >
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search news, topics, or sources..."
                className="w-full bg-[#12161f] border border-gray-800 rounded-full pl-4 pr-4 py-2 text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-blue-500 transition"
              />
            </form>
          </div>

          {/* Filter Navigation Tabs */}
          <div className="flex items-center gap-1.5 mb-6 bg-[#0b0e14] p-1.5 rounded-xl border border-gray-800/80 w-fit flex-wrap">
            {[
              { key: 'trending', label: 'Hot' },
              { key: 'ai-scored', label: '✨ AI Scored' },
              { key: 'new', label: 'New' },
              { key: 'top', label: 'Top' },
              { key: 'discussed', label: 'Most Discussed' },
              { key: 'opinion', label: 'Opinion' },
            ].map((tab) => {
              const isActive = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => handleFilterChange(tab.key)}
                  className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
                    isActive
                      ? tab.key === 'ai-scored'
                        ? 'bg-purple-600 text-white shadow-md shadow-purple-900/40'
                        : 'bg-blue-600 text-white shadow-md shadow-blue-900/40'
                      : 'text-gray-400 hover:text-white hover:bg-gray-800/50'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Active Category Filter Badge */}
          {category && (
            <div className="mb-4 flex items-center gap-2">
              <span className="text-xs text-gray-400">Filtering by category:</span>
              <span className="bg-blue-900/60 border border-blue-700/60 text-blue-300 px-2.5 py-0.5 rounded-full text-xs font-semibold flex items-center gap-1">
                {category}
                <button onClick={() => handleCategoryChange(null)} className="hover:text-white ml-1">
                  ✕
                </button>
              </span>
            </div>
          )}

          {/* Article Feed List with In-Feed Ads Every 4 Articles */}
          {articles.length > 0 && (
            <div className="flex flex-col gap-6">
              {articles.map((article, index) => (
                <React.Fragment key={article.id}>
                  <ArticleCard
                    article={article}
                    connection={signalRConn}
                    isBookmarked={bookmarkedIds.has(article.id)}
                    onToggleBookmark={handleToggleBookmark}
                    onOpenModal={handleOpenModal}
                  />

                  {/* Render inline ad card after every 4th article */}
                  {(index + 1) % 4 === 0 && (
                    <FeedAdCard index={index} />
                  )}
                </React.Fragment>
              ))}
            </div>
          )}

          {/* Status & Loading States */}
          {error && (
            <div className="text-center text-red-400 border border-red-900/50 bg-red-950/20 rounded-xl p-6 my-6 text-sm">
              <p className="font-semibold">{error}</p>
              <button
                onClick={() => {
                  isFetchingRef.current = false;
                  fetchArticles(1, true);
                }}
                className="mt-3 px-3 py-1.5 bg-red-800/40 hover:bg-red-800/60 text-red-200 text-xs rounded-lg transition"
              >
                Retry Connection
              </button>
            </div>
          )}

          {!loading && !error && articles.length === 0 && (
            <div className="text-center text-gray-500 py-16 text-sm bg-[#0b0e14] border border-gray-800/50 rounded-2xl">
              No articles found.
            </div>
          )}

          {/* Infinite Scroll Sentinel */}
          <div ref={observerTarget} className="h-20 w-full flex items-center justify-center my-4 pb-8">
            {loading && (
              <div className="text-center text-gray-500 text-sm animate-pulse">
                Loading more articles...
              </div>
            )}
            {!hasMore && articles.length > 0 && (
              <div className="text-center text-gray-500 text-xs">You&apos;ve reached the end of the feed.</div>
            )}
          </div>
        </main>

        {/* Right Sidebar */}
        <aside className="hidden lg:block border-l border-gray-800/60 p-4 space-y-5 sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto">
          {/* Top Today Widget */}
          <div className="bg-[#0b0e14] border border-gray-800/80 rounded-2xl p-4">
            <h4 className="font-bold text-xs text-gray-300 tracking-wider mb-3">Top Today</h4>
            <div className="space-y-3 text-xs">
              {[
                { title: 'Global climate funding deal reached at COP29', score: '733' },
                { title: 'Fusion energy breakthrough shows real progress', score: '512' },
                { title: 'Senate passes infrastructure bill', score: '442' },
                { title: 'AI could transform cancer treatment', score: '352' },
                { title: 'New study reveals surprising benefits of Mediterranean diet', score: '289' },
              ].map((item, idx) => (
                <div key={idx} className="flex items-start gap-3 group cursor-pointer">
                  <span className="font-bold text-gray-500 text-xs mt-0.5">{idx + 1}</span>
                  <div>
                    <p className="text-gray-300 group-hover:text-blue-400 transition leading-snug line-clamp-2 text-xs">
                      {item.title}
                    </p>
                    <span className="text-[10px] text-gray-500 mt-1 inline-block">💬 {item.score}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Trending Topics Tags */}
          <div className="bg-[#0b0e14] border border-gray-800/80 rounded-2xl p-4">
            <h4 className="font-bold text-xs text-gray-300 tracking-wider mb-3">Trending Topics</h4>
            <div className="flex flex-wrap gap-1.5">
              {['Climate Change', 'AI', 'U.S. Politics', 'Global Economy', 'Health', 'Space', 'Technology', 'Sports'].map(
                (tag) => (
                  <span
                    key={tag}
                    onClick={() => {
                      setSearchQuery(tag);
                      setArticles([]);
                      setPage(1);
                      fetchArticles(1, true);
                    }}
                    className="bg-[#12161f] hover:bg-gray-800 text-gray-400 hover:text-white px-2.5 py-1 rounded-lg text-[11px] cursor-pointer transition border border-gray-800/50"
                  >
                    {tag}
                  </span>
                )
              )}
            </div>
          </div>

          {/* Popular Sources */}
          <div className="bg-[#0b0e14] border border-gray-800/80 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-bold text-xs text-gray-300 tracking-wider">Popular Sources</h4>
              <span className="text-[10px] text-blue-400 hover:underline cursor-pointer">View all sources →</span>
            </div>
            <div className="space-y-2.5 text-xs">
              {[
                { name: 'Reuters', score: '91' },
                { name: 'BBC', score: '87' },
                { name: 'The Guardian', score: '84' },
                { name: 'AP', score: '80' },
                { name: 'CNN', score: '76' },
              ].map((src, idx) => (
                <div key={idx} className="flex items-center justify-between text-gray-300">
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-4 rounded-full bg-gray-700 flex items-center justify-center text-[9px]">
                      {src.name[0]}
                    </div>
                    <span className="font-medium text-xs">{src.name}</span>
                  </div>
                  <span className="text-emerald-400 font-bold bg-emerald-950/40 px-2 py-0.5 rounded text-[11px] border border-emerald-900/30">
                    {src.score}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* Article Quick-View Modal */}
      {selectedArticle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={handleCloseModal}
        >
          <div
            className="w-full max-w-3xl rounded-2xl border border-gray-800 bg-[#0b0e14] p-6 shadow-2xl overflow-y-auto max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-800">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                Article Quick View
              </span>
              <button
                onClick={handleCloseModal}
                className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-gray-800 transition text-sm"
              >
                ✕
              </button>
            </div>
            <ArticleCard
              article={selectedArticle}
              connection={signalRConn}
              isBookmarked={bookmarkedIds.has(selectedArticle.id)}
              onToggleBookmark={handleToggleBookmark}
            />
          </div>
        </div>
      )}
    </div>
  );
}