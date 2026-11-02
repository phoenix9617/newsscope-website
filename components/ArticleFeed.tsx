'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search, Radio } from 'lucide-react';
import * as signalR from '@microsoft/signalr';
import { ArticleCard, ArticleData, ClaimFlagDto } from './ArticleCard';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5115';

const CATEGORIES = [
  { label: 'All', value: '' },
  { label: 'General', value: 'general' },
  { label: 'Technology', value: 'technology' },
  { label: 'Business', value: 'business' },
  { label: 'Science', value: 'science' },
  { label: 'World', value: 'world' },
  { label: 'Health', value: 'health' },
];

const SORT_OPTIONS = [
  { label: 'Trending', value: 'trending' },
  { label: 'Newest', value: 'new' },
  { label: 'Top Voted', value: 'top' },
  { label: 'Most Discussed', value: 'discussed' },
];

export const ArticleFeed: React.FC = () => {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Read current filter state from URL params
  const currentCategory = searchParams.get('category') || '';
  const currentSort = searchParams.get('sort') || 'trending';
  const currentQuery = searchParams.get('q') || '';

  const [searchTerm, setSearchTerm] = useState(currentQuery);
  const [articles, setArticles] = useState<ArticleData[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [isConnected, setIsConnected] = useState(false);

  const observerTarget = useRef<HTMLDivElement | null>(null);

  // Sync internal search input state with URL changes
  useEffect(() => {
    setSearchTerm(currentQuery);
  }, [currentQuery]);

  // Helper to update URL query params
  const updateQueryParams = (newParams: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());

    Object.entries(newParams).forEach(([key, value]) => {
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    });

    router.push(`?${params.toString()}`);
  };

  // Reset feed state when filters change
  useEffect(() => {
    setArticles([]);
    setPage(1);
    setHasMore(true);
  }, [currentCategory, currentSort, currentQuery]);

  // Fetch articles supporting infinite pagination
  const fetchArticles = useCallback(
    async (pageNum: number, isInitial: boolean = false) => {
      if (loading || (!hasMore && !isInitial)) return;
      setLoading(true);

      try {
        const query = new URLSearchParams({
          sort: currentSort,
          category: currentCategory,
          q: currentQuery,
          page: pageNum.toString(),
          limit: '10',
        });

        const res = await fetch(`${API_BASE_URL}/api/articles?${query.toString()}`);
        if (res.ok) {
          const data = await res.json();
          const newArticles: ArticleData[] = data.articles || (Array.isArray(data) ? data : []);

          setArticles((prev) => {
            if (isInitial) return newArticles;

            // Deduplicate incoming articles against existing feed
            const existingIds = new Set(prev.map((a) => a.id));
            const uniqueIncoming = newArticles.filter((a) => !existingIds.has(a.id));
            return [...prev, ...uniqueIncoming];
          });

          setHasMore(data.hasMore ?? newArticles.length === 10);
          setPage(pageNum + 1);
        }
      } catch (err) {
        console.error('Failed to fetch articles:', err);
      } finally {
        setLoading(false);
      }
    },
    [currentCategory, currentSort, currentQuery, loading, hasMore]
  );

  // Initial fetch on component mount or filter change
  useEffect(() => {
    fetchArticles(1, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCategory, currentSort, currentQuery]);

  // Infinite Scroll Observer Setup
  useEffect(() => {
    const target = observerTarget.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading) {
          fetchArticles(page);
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(target);

    return () => {
      if (target) observer.unobserve(target);
    };
  }, [fetchArticles, hasMore, loading, page]);

  // SignalR Real-Time Hub Connection & Event Listeners
  useEffect(() => {
    const connection = new signalR.HubConnectionBuilder()
      .withUrl(`${API_BASE_URL}/hubs/articles`, {
        skipNegotiation: false,
        transport: signalR.HttpTransportType.WebSockets | signalR.HttpTransportType.LongPolling
      })
      .withAutomaticReconnect()
      .build();

    // 1. New Article Ingested Event
    connection.on('ArticleIngested', (incoming: any) => {
      if (
        currentCategory &&
        incoming.category &&
        incoming.category.toLowerCase() !== currentCategory.toLowerCase()
      ) {
        return;
      }

      const newArticle: ArticleData = {
        id: incoming.id,
        title: incoming.title,
        url: incoming.url,
        author: incoming.author || undefined,
        publishedAt: incoming.publishedAt,
        upvotesCount: 0,
        downvotesCount: 0,
        commentsCount: 0,
        imageUrl: incoming.imageUrl,
        category: incoming.category || undefined,
        isOpinion: false,
        isAnalyzing: true,
        source: {
          name: incoming.sourceName || 'News Source',
        },
        assessment: null
      };

      setArticles((prev) => {
        if (prev.some((a) => a.id === newArticle.id)) return prev;
        return [newArticle, ...prev];
      });
    });

    // 2. Gemini Analysis Finished -> Live Score Broadcast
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
              sourceQuality: evaluation.sourceQuality ?? 85,
              supportingEvidence: evaluation.supportingEvidence ?? 85,
              contextCompleteness: evaluation.contextCompleteness ?? 80,
              reasoningSummary: evaluation.reasoningSummary || 'Analysis complete.',
              claimFlags: (evaluation.claimFlags as ClaimFlagDto[]) || [],
            },
          };
        })
      );
    });

    // 3. Live Vote Broadcast Sync
    connection.on('ArticleVoted', (articleId: string, upvotes: number, downvotes: number) => {
      setArticles((prev) =>
        prev.map((art) =>
          art.id === articleId
            ? { ...art, upvotesCount: upvotes, downvotesCount: downvotes }
            : art
        )
      );
    });

    connection
      .start()
      .then(() => setIsConnected(true))
      .catch((err) => {
        console.error('SignalR Connection Error: ', err);
        setIsConnected(false);
      });

    connection.onreconnecting(() => setIsConnected(false));
    connection.onreconnected(() => setIsConnected(true));
    connection.onclose(() => setIsConnected(false));

    return () => {
      connection.stop();
    };
  }, [currentCategory]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateQueryParams({ q: searchTerm });
  };

  return (
    <div className="flex flex-col items-center space-y-6 w-full max-w-4xl mx-auto py-6 px-4">
      {/* Controls Container */}
      <div className="w-full space-y-4">
        {/* Search Input, Sort Selector & Live Status Indicator */}
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
          <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-96">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search articles, authors, sources..."
              className="w-full pl-9 pr-4 py-2 text-sm bg-[#0e121a] border border-gray-800 rounded-xl text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500 transition"
            />
          </form>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            {/* Live SignalR Connection Indicator */}
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-gray-800 bg-[#0e121a] text-xs">
              <Radio
                className={`h-3.5 w-3.5 ${
                  isConnected ? 'text-emerald-400 animate-pulse' : 'text-zinc-500'
                }`}
              />
              <span className={isConnected ? 'text-emerald-400 font-medium' : 'text-zinc-500'}>
                {isConnected ? 'Live' : 'Connecting...'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs text-gray-400 font-medium">Sort by:</label>
              <select
                value={currentSort}
                onChange={(e) => updateQueryParams({ sort: e.target.value })}
                className="bg-[#0e121a] border border-gray-800 text-xs font-semibold rounded-xl px-3 py-2 text-gray-200 focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none border-b border-gray-800/80">
          {CATEGORIES.map((cat) => {
            const isActive = currentCategory.toLowerCase() === cat.value.toLowerCase();
            return (
              <button
                key={cat.value}
                onClick={() => updateQueryParams({ category: cat.value })}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#0e121a] text-gray-400 hover:text-gray-200 hover:bg-gray-800'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Article Cards List */}
      <div className="w-full flex flex-col items-center space-y-4">
        {articles.map((article) => (
          <ArticleCard key={article.id} article={article} />
        ))}
      </div>

      {/* Infinite Scroll Trigger Sentinel */}
      <div ref={observerTarget} className="h-12 w-full flex items-center justify-center">
        {loading && <p className="text-sm text-gray-400 animate-pulse">Loading more articles...</p>}
        {!hasMore && articles.length > 0 && (
          <p className="text-xs text-gray-500">You&apos;ve reached the end of the feed.</p>
        )}
        {!loading && articles.length === 0 && (
          <p className="text-sm text-gray-500">No articles found matching your criteria.</p>
        )}
      </div>
    </div>
  );
};