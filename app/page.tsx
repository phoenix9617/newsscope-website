'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import * as signalR from '@microsoft/signalr';
import { Capacitor } from '@capacitor/core';
import { useAuth } from '@/context/AuthContext';
import { ArticleCard, ArticleData } from '@/components/ArticleCard';
import { NewsletterComposerModal } from '@/components/NewsletterComposerModal';
import {
  initializeAdMob,
  startNativeFeed,
  pauseNativeFeed,
  resumeNativeFeed,
  destroyNativeFeed,
  NATIVE_FEED_ID,
} from '@/utils/admob';

declare global {
  namespace React {
    namespace JSX {
      interface IntrinsicElements {
        'native-ad-slot': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
          ref?: React.Ref<HTMLElement>;
          'feed-id'?: string;
          'slot-key'?: string;
        };
      }
    }
  }
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5115';

const FEEDS_LIST = [
  { label: 'Home', icon: '??', tab: 'trending' },
  { label: 'Trending', icon: '??', tab: 'trending' },
  { label: 'AI Scored', icon: '?', tab: 'ai-scored' },
  { label: 'New', icon: '??', tab: 'new' },
  { label: 'Top', icon: '??', tab: 'top' },
  { label: 'Most Discussed', icon: '??', tab: 'discussed' },
  { label: 'Opinion', icon: '??', tab: 'opinion' },
];

const CATEGORIES_LIST = [
  { label: 'Newsletters', icon: '??' },
  { label: 'World', icon: '??' },
  { label: 'Politics', icon: '???' },
  { label: 'Technology', icon: '??' },
  { label: 'Business', icon: '??' },
  { label: 'Health', icon: '??' },
  { label: 'Science', icon: '??' },
  { label: 'Environment', icon: '??' },
  { label: 'Sports', icon: '?' },
  { label: 'Entertainment', icon: '??' },
  { label: 'Lifestyle', icon: '??' },
];

const TOP_TODAY_LIST = [
  { title: 'Global climate funding deal finalized', score: '733' },
  { title: 'Commercial fusion test demonstrates steady net yield', score: '512' },
  { title: 'Cross-border transport corridors adopt automated freight specs', score: '442' },
  { title: 'New deep learning models optimize early oncology diagnostics', score: '352' },
  { title: 'Nutritional cohort updates longevity outcomes', score: '289' },
];

const TRENDING_TOPICS_LIST = [
  'Climate Policy',
  'Artificial Intelligence',
  'Global Markets',
  'Health',
  'Space Systems',
  'Semiconductors',
];

const VERIFIED_SOURCES_LIST = [
  { name: 'Reuters', score: '94' },
  { name: 'Associated Press', score: '92' },
  { name: 'BBC News', score: '89' },
  { name: 'The Guardian', score: '86' },
  { name: 'Bloomberg', score: '91' },
];

function FeedAdCard({ index }: { index: number }) {
  const isNative = Capacitor.isNativePlatform();
  const slotRef = useRef<HTMLElement | null>(null);
  const [adStatus, setAdStatus] = useState<'loading' | 'loaded' | 'empty'>('loading');

  useEffect(() => {
    if (!isNative || !slotRef.current) return;
    const el = slotRef.current;

    const checkSlotFilled = () => {
      const hasContent =
        el.hasAttribute('data-ad-loaded') ||
        el.getAttribute('data-loaded') === 'true' ||
        el.children.length > 0 ||
        (el.style.height !== '' && parseFloat(el.style.height) > 0);

      if (hasContent) {
        setAdStatus('loaded');
        window.dispatchEvent(new Event('resize'));
      }
    };

    checkSlotFilled();

    const mutationObserver = new MutationObserver(checkSlotFilled);
    mutationObserver.observe(el, {
      attributes: true,
      childList: true,
      attributeFilter: ['style', 'data-ad-loaded', 'data-loaded', 'class'],
    });

    const fallbackTimer = setTimeout(() => {
      setAdStatus((prev) => (prev === 'loaded' ? 'loaded' : 'empty'));
    }, 4000);

    return () => {
      mutationObserver.disconnect();
      clearTimeout(fallbackTimer);
    };
  }, [isNative]);

  if (isNative) {
    const isCollapsed = adStatus === 'empty';

    return (
      <div
        className={
          isCollapsed
            ? 'w-full h-0 overflow-hidden opacity-0 pointer-events-none -my-3'
            : 'w-full bg-[#0d111a] border border-gray-800/80 rounded-2xl overflow-hidden shadow-sm transition-all duration-200'
        }
      >
        <native-ad-slot
          ref={slotRef}
          feed-id={NATIVE_FEED_ID}
          slot-key={`feed-slot-${index}`}
          style={{ display: 'block', width: '100%', minHeight: '350px' }}
        />
      </div>
    );
  }

  return (
    <article className="w-full bg-[#0d111a] border border-gray-800/80 rounded-2xl p-4 shadow-sm hover:border-gray-700/80 transition flex flex-col gap-3">
      <div className="flex items-center justify-between text-xs text-gray-500">
        <div className="flex items-center gap-2">
          <span className="bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px] font-bold px-2 py-0.5 rounded tracking-wide uppercase">
            Promoted
          </span>
          <span className="text-gray-400 font-medium text-xs">Google AdMob Partner</span>
        </div>
        <span className="text-[10px] text-gray-600">Ad #{Math.floor(index / 4) + 1}</span>
      </div>

      <div className="w-full bg-[#07090e] border border-dashed border-gray-800 rounded-xl p-5 flex flex-col items-center justify-center text-center min-h-[140px]">
        <div className="h-8 w-8 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center text-sm mb-2">
          ??
        </div>
        <h4 className="text-sm font-semibold text-gray-200">Featured Sponsored Placement</h4>
        <p className="text-xs text-gray-500 mt-1 max-w-sm">
          Relevant tools, products, and services curated for your news stream.
        </p>
      </div>

      <div className="flex items-center justify-between text-[11px] text-gray-500 pt-1 border-t border-gray-800/40">
        <span>Sponsored Content</span>
        <button className="text-blue-400 hover:text-blue-300 transition font-medium">
          Learn More ?
        </button>
      </div>
    </article>
  );
}

export default function Home() {
  const { user } = useAuth();
  const isPublisher = user?.accountType?.toLowerCase() === 'publisher';

  const [articles, setArticles] = useState<ArticleData[]>([]);
  const [filter, setFilter] = useState('trending');
  const [category, setCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [mobileFeedsOpen, setMobileFeedsOpen] = useState(false);
  const [mobileInsightsOpen, setMobileInsightsOpen] = useState(false);
  const [signalRConn, setSignalRConn] = useState<signalR.HubConnection | null>(null);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [selectedArticle, setSelectedArticle] = useState<ArticleData | null>(null);
  const [newsletterModalOpen, setNewsletterModalOpen] = useState(false);
  const [newsletterModalTab, setNewsletterModalTab] = useState<'post' | 'manage'>('post');

  const observerTarget = useRef<HTMLDivElement | null>(null);
  const isFetchingRef = useRef(false);
  const admobReadyRef = useRef(false);
  const nativeFeedStartedRef = useRef(false);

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

  useEffect(() => {
    let isCancelled = false;

    async function initSdk() {
      try {
        await initializeAdMob();
        if (!isCancelled) {
          admobReadyRef.current = true;
        }
      } catch (err) {
        console.warn('[NewsScope] AdMob SDK init warning:', err);
      }
    }

    initSdk();

    return () => {
      isCancelled = true;
      nativeFeedStartedRef.current = false;
      destroyNativeFeed();
    };
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    if (articles.length < 4 || nativeFeedStartedRef.current) return;

    const timer = setTimeout(async () => {
      if (nativeFeedStartedRef.current) return;
      if (!admobReadyRef.current) {
        await initializeAdMob();
        admobReadyRef.current = true;
      }
      nativeFeedStartedRef.current = true;
      await startNativeFeed();
    }, 250);

    return () => clearTimeout(timer);
  }, [articles.length]);

  useEffect(() => {
    const isOverlayOpen = Boolean(
      selectedArticle || mobileFeedsOpen || mobileInsightsOpen || newsletterModalOpen
    );
    if (isOverlayOpen) {
      pauseNativeFeed();
    } else {
      resumeNativeFeed();
    }
  }, [selectedArticle, mobileFeedsOpen, mobileInsightsOpen, newsletterModalOpen]);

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

  const handleOpenModal = (article: ArticleData) => {
    setSelectedArticle(article);
  };

  const handleCloseModal = () => {
    setSelectedArticle(null);
  };

  const openNewsletterModal = (tab: 'post' | 'manage') => {
    if (!isPublisher) return;
    setNewsletterModalTab(tab);
    setNewsletterModalOpen(true);
  };

  const handleNewsletterArticleCreated = (created: any) => {
    const formatted: ArticleData = {
      id: created.id,
      title: created.title,
      summary: created.summary || undefined,
      url: created.url,
      publishedAt: created.publishedAt || new Date().toISOString(),
      upvotesCount: 0,
      downvotesCount: 0,
      commentsCount: 0,
      category: 'Newsletters',
      source: {
        name: created.source?.name || 'Newsletter',
      },
    };

    setArticles((prev) => {
      if (prev.some((a) => a.id === formatted.id)) return prev;
      return [formatted, ...prev];
    });
  };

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

    connection.on('ArticleIngested', (incoming: any) => {
      if (
        categoryRef.current &&
        incoming.category &&
        incoming.category.toLowerCase() !== categoryRef.current.toLowerCase()
      ) {
        return;
      }

      const newArticle: ArticleData = {
        id: incoming.id,
        title: incoming.title,
        summary: incoming.summary || undefined,
        url: incoming.url,
        author: incoming.author || undefined,
        publishedAt: incoming.publishedAt || new Date().toISOString(),
        upvotesCount: 0,
        downvotesCount: 0,
        commentsCount: 0,
        category: incoming.category || undefined,
        isOpinion: incoming.isOpinion,
        opinionType: incoming.opinionType,
        isAnalyzing: true,
        source: {
          name: incoming.source?.name || incoming.sourceName || 'Verified Publisher',
        },
      };

      setArticles((prev) => {
        if (prev.some((a) => a.id === newArticle.id)) return prev;
        return [newArticle, ...prev];
      });
    });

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

  const handleFilterChange = (newTab: string) => {
    setMobileFeedsOpen(false);
    if (newTab === filter) return;
    setFilter(newTab);
    setArticles([]);
    setPage(1);
    setHasMore(true);
  };

  const handleCategoryChange = (newCategory: string | null) => {
    setMobileFeedsOpen(false);
    setCategory(newCategory === category ? null : newCategory);
    setArticles([]);
    setPage(1);
    setHasMore(true);
  };

  const handleTopicSelect = (tag: string) => {
    setMobileInsightsOpen(false);
    setSearchQuery(tag);
    searchRef.current = tag;
    setArticles([]);
    setPage(1);
    fetchArticles(1, true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    isFetchingRef.current = false;
    fetchArticles(1, true);
  }, [filter, category, fetchArticles]);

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

  const renderInsightsWidgets = () => (
    <div className="space-y-5">
      <div className="bg-[#0b0e14] border border-gray-800/80 rounded-2xl p-4">
        <h4 className="font-bold text-xs text-gray-300 tracking-wider mb-3">Top Today</h4>
        <div className="space-y-3 text-xs">
          {TOP_TODAY_LIST.map((item, idx) => (
            <div key={idx} className="flex items-start gap-3 group cursor-pointer">
              <span className="font-bold text-gray-500 text-xs mt-0.5">{idx + 1}</span>
              <div>
                <p className="text-gray-300 group-hover:text-blue-400 transition leading-snug line-clamp-2 text-xs">
                  {item.title}
                </p>
                <span className="text-[10px] text-gray-500 mt-1 inline-block">?? {item.score}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-[#0b0e14] border border-gray-800/80 rounded-2xl p-4">
        <h4 className="font-bold text-xs text-gray-300 tracking-wider mb-3">Trending Topics</h4>
        <div className="flex flex-wrap gap-1.5">
          {TRENDING_TOPICS_LIST.map((tag) => (
            <span
              key={tag}
              onClick={() => handleTopicSelect(tag)}
              className="bg-[#12161f] hover:bg-gray-800 text-gray-400 hover:text-white px-2.5 py-1 rounded-lg text-[11px] cursor-pointer transition border border-gray-800/50"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      <div className="bg-[#0b0e14] border border-gray-800/80 rounded-2xl p-4">
        <h4 className="font-bold text-xs text-gray-300 tracking-wider mb-3">Verified Sources</h4>
        <div className="space-y-2.5 text-xs">
          {VERIFIED_SOURCES_LIST.map((src, idx) => (
            <div key={idx} className="flex items-center justify-between text-gray-300">
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 rounded-full bg-gray-700 flex items-center justify-center text-[9px]">
                  {src.name[0]}
                </div>
                <span className="font-medium text-xs">{src.name}</span>
              </div>
              <span className="text-emerald-400 font-bold bg-emerald-950/40 px-2 py-0.5 rounded text-[11px] border border-emerald-900/30">
                {src.score}%
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const isNewslettersActive = category?.toLowerCase() === 'newsletters';

  return (
    <div className="min-h-screen bg-[#07090e] text-gray-100 flex flex-col font-sans pb-16 md:pb-0">
      <div className="grid grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)_310px] flex-1 w-full">
        {/* Desktop Left Sidebar */}
        <aside className="hidden lg:block border-r border-gray-800/60 p-4 space-y-6 sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider px-2 mb-2">Feeds</p>
            {FEEDS_LIST.map((item) => (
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
            {CATEGORIES_LIST.map((cat) => (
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

        {/* Center Column */}
        <main className="py-4 px-3 md:py-5 md:px-4 overflow-y-auto">
          {/* Mobile Search Bar */}
          <div className="mb-3 block md:hidden">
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

          {/* Mobile Drawer Triggers */}
          <div className="flex items-center justify-between gap-2 mb-4 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileFeedsOpen(true)}
              className="flex items-center gap-2 bg-[#12161f] hover:bg-gray-800 border border-gray-800 text-gray-200 px-3 py-2 rounded-xl text-xs font-semibold transition"
            >
              <span>?</span>
              <span>{category ? `Category: ${category}` : 'Feeds & Categories'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileInsightsOpen(true)}
              className="flex items-center gap-1.5 bg-[#12161f] hover:bg-gray-800 border border-gray-800 text-blue-400 px-3 py-2 rounded-xl text-xs font-semibold transition"
            >
              <span>??</span>
              <span>Top Today</span>
            </button>
          </div>

          {/* Filter Navigation Tabs */}
          <div className="flex items-center gap-1.5 mb-6 bg-[#0b0e14] p-1.5 rounded-xl border border-gray-800/80 w-fit flex-wrap">
            {[
              { key: 'trending', label: 'Hot' },
              { key: 'ai-scored', label: '? AI Scored' },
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
                  className={`px-3.5 sm:px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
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
                  ?
                </button>
              </span>
            </div>
          )}

          {/* Reddit-Style Newsletter Submission & Import Bar (Publisher Accounts Only) */}
          {isNewslettersActive && isPublisher && (
            <div className="mb-6 bg-[#0b0e14] border border-gray-800/90 rounded-2xl p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shadow-sm">
              <div className="flex items-center gap-3 flex-1">
                <div className="h-9 w-9 rounded-full bg-blue-600/20 border border-blue-500/30 text-blue-400 flex items-center justify-center text-base shrink-0">
                  ??
                </div>
                <button
                  type="button"
                  onClick={() => openNewsletterModal('post')}
                  className="flex-1 text-left bg-[#12161f] hover:bg-[#161b26] border border-gray-800 hover:border-gray-700 rounded-xl px-3.5 py-2 text-xs text-gray-400 hover:text-gray-200 transition"
                >
                  Submit or import your latest newsletter issue...
                </button>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openNewsletterModal('manage')}
                  className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#12161f] hover:bg-gray-800 border border-gray-700 text-gray-200 transition"
                >
                  + Add Publication
                </button>
                <button
                  type="button"
                  onClick={() => openNewsletterModal('post')}
                  className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition"
                >
                  Post / Import
                </button>
              </div>
            </div>
          )}

          {/* Article Feed List */}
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

                  {(index + 1) % 4 === 0 && <FeedAdCard index={index} />}
                </React.Fragment>
              ))}
            </div>
          )}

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
              {isNewslettersActive && isPublisher
                ? 'No newsletter issues posted yet. Add your publication above to share the first issue!'
                : 'No articles found.'}
            </div>
          )}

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

          <div className="mt-4 pt-6 border-t border-gray-800/60 lg:hidden">
            {renderInsightsWidgets()}
          </div>
        </main>

        {/* Desktop Right Sidebar */}
        <aside className="hidden lg:block border-l border-gray-800/60 p-4 sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto">
          {renderInsightsWidgets()}
        </aside>
      </div>

      {/* Mobile Slide-Over Drawer: Feeds & Categories */}
      {mobileFeedsOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex lg:hidden"
          onClick={() => setMobileFeedsOpen(false)}
        >
          <div
            className="w-72 max-w-[82vw] bg-[#0b0e14] border-r border-gray-800 h-full p-4 overflow-y-auto space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-gray-800">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-300">
                Browse NewsScope
              </span>
              <button
                onClick={() => setMobileFeedsOpen(false)}
                className="text-gray-400 hover:text-white p-1.5 rounded-lg hover:bg-gray-800 text-xs"
              >
                ?
              </button>
            </div>

            <div className="space-y-1">
              <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider px-2 mb-2">
                Feeds
              </p>
              {FEEDS_LIST.map((item) => (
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

            <div className="space-y-1 pb-8">
              <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider px-2 mb-2">
                Categories
              </p>
              {CATEGORIES_LIST.map((cat) => (
                <button
                  key={cat.label}
                  onClick={() => handleCategoryChange(cat.label)}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs transition ${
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
          </div>
        </div>
      )}

      {/* Mobile Slide-Over Drawer: Top Today, Trending Topics & Verified Sources */}
      {mobileInsightsOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex justify-end lg:hidden"
          onClick={() => setMobileInsightsOpen(false)}
        >
          <div
            className="w-80 max-w-[88vw] bg-[#07090e] border-l border-gray-800 h-full p-4 overflow-y-auto space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-gray-800">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-300">
                Top Today & Sources
              </span>
              <button
                onClick={() => setMobileInsightsOpen(false)}
                className="text-gray-400 hover:text-white p-1.5 rounded-lg hover:bg-gray-800 text-xs"
              >
                ?
              </button>
            </div>
            {renderInsightsWidgets()}
          </div>
        </div>
      )}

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
                ?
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

      {/* Newsletter Composer & Publication Manager Modal (Publisher Accounts Only) */}
      {isPublisher && (
        <NewsletterComposerModal
          isOpen={newsletterModalOpen}
          initialTab={newsletterModalTab}
          apiBaseUrl={API_BASE_URL}
          onClose={() => setNewsletterModalOpen(false)}
          onArticleCreated={handleNewsletterArticleCreated}
        />
      )}
    </div>
  );
}