'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  ArrowUp, 
  ArrowDown, 
  MessageSquare, 
  ExternalLink, 
  Info, 
  Bookmark, 
  BookmarkCheck,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MessageCircleQuestion,
  Loader2,
  ShieldCheck,
  Scale,
  User as UserIcon,
  Trash2
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import type { HubConnection } from '@microsoft/signalr';

export interface ClaimFlagDto {
  id?: string;
  targetText: string;
  status: string;
  severity: string;
  articleStated: string;
  verifiedTruth: string;
  correctionNote?: string;
  sourceName?: string;
  sourceUrl?: string;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5115';

export interface CommentData {
  id: string;
  userId: string;
  username?: string;
  text: string;
  createdAt: string;
  upvotesCount?: number;
  downvotesCount?: number;
  userVote?: 'up' | 'down' | null;
  isDeleted?: boolean;
}

export interface ArticleData {
  id: string;
  title: string;
  summary?: string;
  url: string;
  author?: string;
  publishedAt: string;
  upvotesCount: number;
  downvotesCount: number;
  commentsCount: number;
  imageUrl?: string;
  category?: string;
  newsletterPublicationId?: string | null;
  isOpinion?: boolean;
  opinionType?: string;
  perspectiveSummary?: string;
  isAnalyzing?: boolean;
  source: {
    name: string;
    domain?: string;
    rssUrl?: string;
  };
  assessment?: {
    overallScore: number;
    claimVerification: number;
    sourceQuality: number;
    supportingEvidence: number;
    contextCompleteness: number;
    headlineAccuracy?: number;
    factualConsistency?: number;
    reasoningSummary: string;
    inaccuracies?: string[];
    claimFlags?: ClaimFlagDto[];
  } | null;
}

interface ArticleCardProps {
  article: ArticleData;
  connection?: HubConnection | null;
  isBookmarked?: boolean;
  canDeleteArticle?: boolean;
  onToggleBookmark?: (id: string) => void;
  onOpenModal?: (article: ArticleData) => void;
  onArticleDeleted?: (id: string) => void;
}

export function getScoreBadgeColor(score: number = 80, isOpinion: boolean = false) {
  if (isOpinion) {
    return 'bg-purple-950/60 text-purple-300 border-purple-800/50';
  }
  if (score >= 80) return 'bg-emerald-950/60 text-emerald-400 border-emerald-800/50';
  if (score >= 60) return 'bg-amber-950/60 text-amber-400 border-amber-800/50';
  return 'bg-rose-950/60 text-rose-400 border-rose-800/50';
}

export function getSeverityBadge(severity: string = 'LOW') {
  switch (severity?.toUpperCase()) {
    case 'HIGH':
      return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
    case 'MEDIUM':
      return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
    default:
      return 'bg-zinc-800 text-zinc-300 border-zinc-700';
  }
}

export const ArticleCard: React.FC<ArticleCardProps> = ({
  article,
  connection,
  isBookmarked = false,
  canDeleteArticle,
  onToggleBookmark,
  onOpenModal,
  onArticleDeleted,
}) => {
  const { user, setIsAuthModalOpen } = useAuth();

  const [upvotes, setUpvotes] = useState(article.upvotesCount);
  const [downvotes, setDownvotes] = useState(article.downvotesCount);
  const [userVote, setUserVote] = useState<'up' | 'down' | null>(null);
  const [showReasoning, setShowReasoning] = useState(false);
  const [showClaims, setShowClaims] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);
  const [isDeletingArticle, setIsDeletingArticle] = useState(false);
  const [isDeletedArticle, setIsDeletedArticle] = useState(false);

  // Uncontrolled input ref to prevent emulator double-typing
  const commentInputRef = useRef<HTMLInputElement | null>(null);

  // Synchronize counts with incoming props
  useEffect(() => {
    setUpvotes(article.upvotesCount);
    setDownvotes(article.downvotesCount);
  }, [article.upvotesCount, article.downvotesCount]);

  // Comment section state
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<CommentData[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentsCount, setCommentsCount] = useState(article.commentsCount);

  useEffect(() => {
    setCommentsCount(article.commentsCount);
  }, [article.commentsCount]);

  // SignalR: Real-time Comment Streaming & Votes
  useEffect(() => {
    if (!connection) return;

    const handleCommentCreated = (incomingArticleId: string, newComment: any) => {
      if (incomingArticleId.toLowerCase() === article.id.toLowerCase()) {
        setComments((prev) => {
          if (prev.some((c) => c.id.toLowerCase() === newComment.id.toLowerCase())) {
            return prev;
          }
          return [newComment, ...prev];
        });
        setCommentsCount((count) => count + 1);
      }
    };

    const handleCommentVoted = (
      incomingArticleId: string,
      commentId: string,
      upvotesCount: number,
      downvotesCount: number
    ) => {
      if (incomingArticleId.toLowerCase() === article.id.toLowerCase()) {
        setComments((prev) =>
          prev.map((c) =>
            c.id.toLowerCase() === commentId.toLowerCase()
              ? { ...c, upvotesCount, downvotesCount }
              : c
          )
        );
      }
    };

    connection.on('CommentCreated', handleCommentCreated);
    connection.on('CommentVoted', handleCommentVoted);

    return () => {
      connection.off('CommentCreated', handleCommentCreated);
      connection.off('CommentVoted', handleCommentVoted);
    };
  }, [connection, article.id]);

  if (isDeletedArticle) return null;

  const isOpinionArticle = article.isOpinion || article.category?.toLowerCase() === 'opinion';
  const netScore = upvotes - downvotes;

  const publisherName = article.source?.name?.trim() || 'Verified News Publisher';
  const formattedPublishDate = article.publishedAt
    ? new Date(article.publishedAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : '';

  const getAuthToken = () =>
    (user as any)?.token ||
    (typeof window !== 'undefined'
      ? localStorage.getItem('token') || localStorage.getItem('jwt')
      : null);

  const getActiveUserId = () =>
    (user as any)?.id || (user as any)?.userId || '';

  const showArticleDeleteButton =
    typeof canDeleteArticle === 'boolean'
      ? canDeleteArticle && Boolean(user)
      : Boolean(user) && Boolean(article.newsletterPublicationId);

  const handleDeleteArticle = async () => {
    if (isDeletingArticle) return;
    if (!user) {
      if (setIsAuthModalOpen) setIsAuthModalOpen(true);
      return;
    }

    const token = getAuthToken();
    const targetUrl = `${API_BASE_URL}/api/newsletters/articles/${article.id}`;

    setIsDeletingArticle(true);
    try {
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      if (Capacitor.isNativePlatform()) {
        const res = await CapacitorHttp.delete({ url: targetUrl, headers });
        if (res.status >= 300) {
          const msg =
            typeof res.data === 'object' && res.data?.message
              ? res.data.message
              : `HTTP ${res.status}`;
          throw new Error(msg);
        }
      } else {
        const res = await fetch(targetUrl, {
          method: 'DELETE',
          headers,
        });
        if (!res.ok) {
          const errText = await res.text();
          let errMsg = errText || `HTTP ${res.status}`;
          try {
            errMsg = JSON.parse(errText)?.message || errMsg;
          } catch {}
          throw new Error(errMsg);
        }
      }

      setIsDeletedArticle(true);
      if (onArticleDeleted) onArticleDeleted(article.id);
    } catch (err: any) {
      console.error('Failed to delete article:', err);
      alert(`Delete Article Error: ${err.message || 'Could not delete article'}`);
    } finally {
      setIsDeletingArticle(false);
    }
  };

  const handleVote = async (type: 'up' | 'down') => {
    if (!user) {
      if (setIsAuthModalOpen) setIsAuthModalOpen(true);
      return;
    }

    const prevVote = userVote;
    const prevUp = upvotes;
    const prevDown = downvotes;

    const nextVote = userVote === type ? null : type;
    setUserVote(nextVote);

    let nextUp = prevUp;
    let nextDown = prevDown;

    if (prevVote === 'up') nextUp--;
    if (prevVote === 'down') nextDown--;

    if (nextVote === 'up') nextUp++;
    if (nextVote === 'down') nextDown++;

    setUpvotes(nextUp);
    setDownvotes(nextDown);

    const voteTypeValue = nextVote === 'up' ? 1 : nextVote === 'down' ? -1 : 0;
    const activeUserId = getActiveUserId();
    const targetUrl = `${API_BASE_URL}/api/articles/${article.id}/vote`;
    const token = getAuthToken();

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      let data: any;
      if (Capacitor.isNativePlatform()) {
        const response = await CapacitorHttp.post({
          url: targetUrl,
          headers,
          data: { userId: activeUserId, voteType: voteTypeValue }
        });
        data = response.data;
      } else {
        const res = await fetch(targetUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({ userId: activeUserId, voteType: voteTypeValue }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        data = await res.json();
      }

      if (typeof data.upvotesCount === 'number' && typeof data.downvotesCount === 'number') {
        setUpvotes(data.upvotesCount);
        setDownvotes(data.downvotesCount);
      }
    } catch (err) {
      console.error('Voting failed, reverting state:', err);
      setUserVote(prevVote);
      setUpvotes(prevUp);
      setDownvotes(prevDown);
    }
  };

  const loadComments = async () => {
    if (showComments) {
      setShowComments(false);
      return;
    }

    setShowComments(true);
    setLoadingComments(true);

    try {
      const activeUserId = getActiveUserId();
      const query = activeUserId ? `?userId=${encodeURIComponent(activeUserId)}` : '';
      const targetUrl = `${API_BASE_URL}/api/articles/${article.id}/comments${query}`;
      let data: CommentData[] = [];

      if (Capacitor.isNativePlatform()) {
        const res = await CapacitorHttp.get({ url: targetUrl });
        data = res.data;
      } else {
        const res = await fetch(targetUrl);
        if (res.ok) data = await res.json();
      }
      setComments(data);
    } catch (err) {
      console.error('Failed to load comments:', err);
    } finally {
      setLoadingComments(false);
    }
  };

  const submitComment = async (e?: React.FormEvent) => {
    if (e && e.preventDefault) e.preventDefault();
    if (isSubmitting) return;

    const commentText = commentInputRef.current?.value?.trim() || '';
    if (!commentText) return;

    if (!user) {
      if (setIsAuthModalOpen) setIsAuthModalOpen(true);
      return;
    }

    const activeUserId = getActiveUserId();
    const token = getAuthToken();
    const targetUrl = `${API_BASE_URL}/api/articles/${article.id}/comments`;

    setIsSubmitting(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      let savedComment: CommentData;
      if (Capacitor.isNativePlatform()) {
        const res = await CapacitorHttp.post({
          url: targetUrl,
          headers,
          data: { userId: activeUserId, text: commentText }
        });
        if (res.status >= 300) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data)}`);
        savedComment = res.data;
      } else {
        const res = await fetch(targetUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({ userId: activeUserId, text: commentText }),
        });
        if (!res.ok) {
          const errBody = await res.text();
          throw new Error(`HTTP ${res.status}: ${errBody}`);
        }
        savedComment = await res.json();
      }

      setComments((prev) => {
        if (prev.some((c) => c.id.toLowerCase() === savedComment.id.toLowerCase())) return prev;
        return [savedComment, ...prev];
      });

      if (commentInputRef.current) commentInputRef.current.value = '';
      setCommentsCount((count) => count + 1);
    } catch (err: any) {
      console.error('Failed to post comment:', err);
      alert(`Comment Error: ${err.message || 'Server rejected comment'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVoteComment = async (commentId: string, voteDirection: 'up' | 'down') => {
    if (!user) {
      if (setIsAuthModalOpen) setIsAuthModalOpen(true);
      return;
    }

    const targetComment = comments.find((c) => c.id === commentId);
    if (!targetComment) return;

    const currentVote = targetComment.userVote;
    const isCancelling = currentVote === voteDirection;
    const nextVoteType = isCancelling ? 0 : voteDirection === 'up' ? 1 : 2;

    const originalUpvotes = targetComment.upvotesCount || 0;
    const originalDownvotes = targetComment.downvotesCount || 0;

    let optimisticUpvotes = originalUpvotes;
    let optimisticDownvotes = originalDownvotes;

    if (currentVote === 'up') optimisticUpvotes = Math.max(0, optimisticUpvotes - 1);
    if (currentVote === 'down') optimisticDownvotes = Math.max(0, optimisticDownvotes - 1);

    if (!isCancelling) {
      if (voteDirection === 'up') optimisticUpvotes++;
      if (voteDirection === 'down') optimisticDownvotes++;
    }

    setComments((prev) =>
      prev.map((c) =>
        c.id === commentId
          ? {
              ...c,
              userVote: isCancelling ? null : voteDirection,
              upvotesCount: optimisticUpvotes,
              downvotesCount: optimisticDownvotes,
            }
          : c
      )
    );

    const activeUserId = getActiveUserId();
    const targetUrl = `${API_BASE_URL}/api/articles/${article.id}/comments/${commentId}/vote`;
    const token = getAuthToken();

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      let data: any;
      if (Capacitor.isNativePlatform()) {
        const response = await CapacitorHttp.post({
          url: targetUrl,
          headers,
          data: { userId: activeUserId, voteType: nextVoteType },
        });
        if (response.status >= 300) throw new Error(`HTTP ${response.status}`);
        data = response.data;
      } else {
        const res = await fetch(targetUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({ userId: activeUserId, voteType: nextVoteType }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        data = await res.json();
      }

      if (typeof data.upvotesCount === 'number' && typeof data.downvotesCount === 'number') {
        setComments((prev) =>
          prev.map((c) =>
            c.id === commentId
              ? {
                  ...c,
                  upvotesCount: data.upvotesCount,
                  downvotesCount: data.downvotesCount,
                  userVote: data.userVote === 'up' || data.userVote === 'down' ? data.userVote : null,
                }
              : c
          )
        );
      }
    } catch (err) {
      console.error('Failed to vote comment, reverting state:', err);
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId
            ? {
                ...c,
                userVote: currentVote,
                upvotesCount: originalUpvotes,
                downvotesCount: originalDownvotes,
              }
            : c
        )
      );
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!user || deletingCommentId) return;

    const activeUserId = getActiveUserId();
    const token = getAuthToken();
    const targetUrl = `${API_BASE_URL}/api/articles/${article.id}/comments/${commentId}${
      activeUserId ? `?userId=${encodeURIComponent(activeUserId)}` : ''
    }`;

    setDeletingCommentId(commentId);
    try {
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      if (Capacitor.isNativePlatform()) {
        const res = await CapacitorHttp.delete({ url: targetUrl, headers });
        if (res.status >= 300) throw new Error(`HTTP ${res.status}`);
      } else {
        const res = await fetch(targetUrl, {
          method: 'DELETE',
          headers,
        });
        if (!res.ok) {
          const errBody = await res.text();
          throw new Error(`HTTP ${res.status}: ${errBody}`);
        }
      }

      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId
            ? { ...c, text: '[Comment deleted by user]', isDeleted: true }
            : c
        )
      );
      setCommentsCount((count) => Math.max(0, count - 1));
    } catch (err: any) {
      console.error('Failed to delete comment:', err);
      alert(`Delete Error: ${err.message || 'Could not delete comment'}`);
    } finally {
      setDeletingCommentId(null);
    }
  };

  const scores = article.assessment;
  const claimFlags = article.assessment?.claimFlags || [];
  const currentUserId = String(getActiveUserId() || '').toLowerCase();

  return (
    <div className="w-full max-w-2xl rounded-xl border border-gray-800/80 bg-[#0b0e14] text-gray-100 shadow-md hover:border-gray-700/80 transition flex flex-row overflow-hidden relative">
      {/* Article Vote Sidebar */}
      <div className="w-11 bg-[#0e121a] flex flex-col items-center py-3 px-1 border-r border-gray-800/80 select-none flex-shrink-0">
        <button
          onClick={() => handleVote('up')}
          className={`p-1 rounded hover:bg-gray-800 transition ${
            userVote === 'up' ? 'text-orange-500 font-bold' : 'text-gray-400 hover:text-orange-500'
          }`}
          aria-label="Upvote Article"
        >
          <ArrowUp className="h-5 w-5" />
        </button>

        <span
          className={`text-xs font-bold my-1 ${
            userVote === 'up' ? 'text-orange-500' : userVote === 'down' ? 'text-blue-500' : 'text-gray-300'
          }`}
        >
          {netScore.toLocaleString()}
        </span>

        <button
          onClick={() => handleVote('down')}
          className={`p-1 rounded hover:bg-gray-800 transition ${
            userVote === 'down' ? 'text-blue-500 font-bold' : 'text-gray-400 hover:text-blue-500'
          }`}
          aria-label="Downvote Article"
        >
          <ArrowDown className="h-5 w-5" />
        </button>
      </div>

      {/* Content Area */}
      <div className="flex-1 p-4 flex flex-col justify-between min-w-0">
        <div>
          {/* Header Metadata: Explicit Publisher & Fresh Date Attribution */}
          <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
            <div className="flex items-center gap-1.5 text-xs text-gray-400 flex-wrap">
              {article.newsletterPublicationId ? (
                <a
                  href={`/publications/view?id=${encodeURIComponent(article.newsletterPublicationId)}`}
                  onClick={(e) => e.stopPropagation()}
                  className="relative z-20 font-semibold text-blue-400 hover:text-blue-300 hover:underline transition cursor-pointer"
                >
                  {publisherName}
                </a>
              ) : (
                <span className="font-semibold text-blue-400">
                  {publisherName}
                </span>
              )}

              {article.author && (
                <>
                  <span>•</span>
                  <span className="text-gray-300">By {article.author}</span>
                </>
              )}

              {formattedPublishDate && (
                <>
                  <span>•</span>
                  <time dateTime={article.publishedAt} className="text-gray-400">
                    {formattedPublishDate}
                  </time>
                </>
              )}

              {article.category && (
                <>
                  <span>•</span>
                  <span className="bg-gray-800/80 px-2 py-0.5 rounded text-[10px] text-gray-300">
                    {article.category}
                  </span>
                </>
              )}

              {isOpinionArticle && (
                <span className="bg-purple-950/80 border border-purple-800/60 text-purple-300 px-2 py-0.5 rounded text-[10px] font-semibold">
                  {article.opinionType || 'Opinion'}
                </span>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-1.5">
              {article.isAnalyzing && (
                <span className="flex items-center gap-1 text-[11px] font-medium text-amber-400 bg-amber-950/40 border border-amber-800/50 px-2 py-0.5 rounded-full">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Analyzing
                </span>
              )}

              {onToggleBookmark && (
                <button
                  onClick={() => onToggleBookmark(article.id)}
                  className="text-gray-400 hover:text-white p-1 rounded-md transition hover:bg-gray-800"
                  title={isBookmarked ? 'Remove Bookmark' : 'Bookmark Article'}
                >
                  {isBookmarked ? (
                    <BookmarkCheck className="h-4 w-4 text-blue-400" />
                  ) : (
                    <Bookmark className="h-4 w-4" />
                  )}
                </button>
              )}

              {showArticleDeleteButton && (
                <button
                  type="button"
                  onClick={handleDeleteArticle}
                  disabled={isDeletingArticle}
                  className="text-gray-400 hover:text-rose-400 p-1 rounded-md transition hover:bg-gray-800 disabled:opacity-50"
                  title="Delete Article"
                  aria-label="Delete Article"
                >
                  {isDeletingArticle ? (
                    <Loader2 className="h-4 w-4 animate-spin text-rose-400" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Title & Thumbnail */}
          <div className="flex flex-col sm:flex-row gap-3 mb-2">
            <h2 className="text-base font-semibold leading-snug text-gray-100 hover:text-blue-400 flex-1">
              <span
                onClick={() => onOpenModal && onOpenModal(article)}
                className="cursor-pointer hover:underline"
              >
                {article.title}
              </span>
            </h2>

            {article.imageUrl && !imgError && (
              <div className="w-full sm:w-28 h-20 rounded-lg bg-gray-900 border border-gray-800 overflow-hidden flex-shrink-0">
                <img
                  src={article.imageUrl}
                  alt={article.title}
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>

          {/* Summary */}
          {article.summary && (
            <p className="mb-3 text-xs text-gray-400 leading-relaxed line-clamp-3">
              {article.summary}
            </p>
          )}
        </div>

        {/* AI Assessment Section */}
        {scores ? (
          <div className={`my-2 rounded-xl border p-3 transition-all duration-200 ${
            isOpinionArticle 
              ? 'bg-[#100b18] border-purple-900/50' 
              : 'bg-[#09110f] border-emerald-900/50'
          }`}>
            <div className={`flex items-center justify-between ${showReasoning ? 'border-b pb-2' : ''} ${
              isOpinionArticle ? 'border-purple-900/40' : 'border-emerald-900/40'
            }`}>
              <div className={`flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider ${
                isOpinionArticle ? 'text-purple-400' : 'text-emerald-400'
              }`}>
                <span>
                  {showReasoning 
                    ? (isOpinionArticle ? 'AI Opinion & Reasoning Analysis' : 'AI Evidence Assessment')
                    : (isOpinionArticle ? 'AORA' : 'AEA')
                  }
                </span>

                <button
                  onClick={() => setShowReasoning(!showReasoning)}
                  className="flex items-center gap-1 text-gray-400 hover:text-gray-200 transition text-[10px] normal-case font-normal ml-1"
                  title="Toggle Breakdown"
                >
                  <Info className="h-3 w-3" />
                  <span>{showReasoning ? 'Hide Details' : 'View Details'}</span>
                  {showReasoning ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                </button>
              </div>

              <div
                className={`text-xs font-bold px-2 py-0.5 rounded border ${getScoreBadgeColor(
                  scores.overallScore,
                  isOpinionArticle
                )}`}
              >
                {scores.overallScore} <span className="text-[10px] opacity-70">/ 100</span>
              </div>
            </div>

            {showReasoning && (
              <div className="pt-2.5 space-y-3">
                {article.perspectiveSummary && (
                  <div className="rounded-lg bg-purple-950/30 border border-purple-800/40 p-2.5 text-xs text-purple-200 leading-relaxed flex items-start gap-2">
                    <Scale className="h-4 w-4 text-purple-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-purple-100">Perspective: </strong>
                      {article.perspectiveSummary}
                    </div>
                  </div>
                )}

                {isOpinionArticle && (
                  <div className="flex items-center gap-2 rounded-lg bg-purple-950/40 border border-purple-800/40 p-2 text-xs text-purple-200">
                    <MessageCircleQuestion className="h-4 w-4 text-purple-400 flex-shrink-0" />
                    <span>
                      <strong>Opinion Piece:</strong> Evaluated on argumentation structure and evidence grounding.
                    </span>
                  </div>
                )}

                <div className="space-y-1.5 text-xs">
                  {[
                    { label: 'Evidence', value: scores.supportingEvidence },
                    { label: 'Sources', value: scores.sourceQuality },
                    { label: 'Context', value: scores.contextCompleteness },
                    { label: 'Claims', value: scores.claimVerification },
                    ...(scores.headlineAccuracy !== undefined ? [{ label: 'Headline', value: scores.headlineAccuracy }] : []),
                    ...(scores.factualConsistency !== undefined ? [{ label: 'Factual', value: scores.factualConsistency }] : [])
                  ].map((metric) => (
                    <div key={metric.label} className="flex items-center justify-between gap-3">
                      <span className="w-16 text-[11px] text-gray-400">{metric.label}</span>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-900">
                        <div
                          className={`h-full transition-all duration-300 ${
                            metric.value >= 80 ? (isOpinionArticle ? 'bg-purple-500' : 'bg-emerald-500') : metric.value >= 60 ? 'bg-amber-500' : 'bg-rose-500'
                          }`}
                          style={{ width: `${metric.value}%` }}
                        />
                      </div>
                      <span className="w-6 text-right font-mono text-[11px] text-gray-300">{metric.value}</span>
                    </div>
                  ))}
                </div>

                <div className={`border-t pt-2.5 space-y-3 text-xs ${
                  isOpinionArticle ? 'border-purple-900/40' : 'border-emerald-900/40'
                }`}>
                  <div>
                    <p className={`font-semibold mb-1 ${isOpinionArticle ? 'text-purple-400/90' : 'text-emerald-400/90'}`}>
                      Reasoning Summary
                    </p>
                    <p className={`italic text-gray-300 leading-relaxed bg-black/20 p-2.5 rounded-lg border ${
                      isOpinionArticle ? 'border-purple-900/30' : 'border-emerald-900/30'
                    }`}>
                      &ldquo;{scores.reasoningSummary}&rdquo;
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 font-semibold">
                      {scores.inaccuracies && scores.inaccuracies.length > 0 ? (
                        <>
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                          <span className="text-amber-400">
                            {isOpinionArticle ? 'Logic Concerns' : 'Flagged Inaccuracies'} ({scores.inaccuracies.length})
                          </span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className={`h-3.5 w-3.5 ${isOpinionArticle ? 'text-purple-400' : 'text-emerald-400'}`} />
                          <span className={isOpinionArticle ? 'text-purple-400' : 'text-emerald-400'}>
                            {isOpinionArticle ? 'No Major Logical Flaws Flagged' : 'No Inaccuracies Flagged'}
                          </span>
                        </>
                      )}
                    </div>

                    {scores.inaccuracies && scores.inaccuracies.length > 0 && (
                      <ul className="space-y-1 pl-1">
                        {scores.inaccuracies.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-gray-300 bg-amber-500/5 border border-amber-500/10 p-2 rounded-lg">
                            <span className="text-amber-400 font-mono">•</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : null}

        {/* Claim Flags Drawer */}
        {claimFlags.length > 0 && (
          <div className="my-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5">
            <button
              onClick={() => setShowClaims(!showClaims)}
              className="flex items-center justify-between w-full text-xs font-semibold text-zinc-300 hover:text-white transition"
            >
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <span>Verified Claims & Discrepancies ({claimFlags.length})</span>
              </div>
              <span className="text-[11px] text-zinc-500 flex items-center gap-1">
                {showClaims ? 'Hide' : 'Inspect'}
                {showClaims ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              </span>
            </button>

            {showClaims && (
              <div className="mt-2.5 space-y-2 border-t border-zinc-800/80 pt-2 text-xs">
                {claimFlags.map((claim, idx) => (
                  <div key={idx} className="rounded-md bg-zinc-900/80 border border-zinc-800 p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-zinc-400 truncate max-w-[70%]">
                        &ldquo;{claim.targetText}&rdquo;
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.2 rounded text-[10px] uppercase font-bold bg-zinc-800 text-zinc-300">
                          {claim.status}
                        </span>
                        <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold border ${getSeverityBadge(claim.severity)}`}>
                          {claim.severity}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                      <div className="rounded bg-black/30 p-2 border border-zinc-800/60">
                        <p className="text-[10px] font-bold text-rose-400 mb-0.5 uppercase">Article Stated</p>
                        <p className="text-zinc-300">{claim.articleStated}</p>
                      </div>
                      <div className="rounded bg-black/30 p-2 border border-zinc-800/60">
                        <p className="text-[10px] font-bold text-emerald-400 mb-0.5 uppercase">Verified Context</p>
                        <p className="text-zinc-300">{claim.verifiedTruth}</p>
                      </div>
                    </div>

                    {claim.correctionNote && (
                      <p className="text-zinc-400 text-[11px] pt-1">
                        <span className="font-medium text-zinc-300">Correction: </span>
                        {claim.correctionNote}
                      </p>
                    )}

                    {claim.sourceName && (
                      <div className="pt-0.5 text-[10px] text-zinc-500">
                        Source:{' '}
                        {claim.sourceUrl ? (
                          <a
                            href={claim.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-400 hover:underline"
                          >
                            {claim.sourceName}
                          </a>
                        ) : (
                          claim.sourceName
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Action Toolbar Footer with Explicit Publisher Attribution */}
        <div className="flex items-center justify-between text-xs font-semibold text-gray-400 mt-2 pt-2 border-t border-gray-800/60">
          <button
            onClick={loadComments}
            className={`flex items-center gap-1.5 px-2 py-1 rounded-lg transition hover:bg-gray-800 ${
              showComments ? 'text-white bg-gray-800' : 'hover:text-gray-200'
            }`}
          >
            <MessageSquare className="h-4 w-4" />
            <span>{commentsCount} Comments</span>
          </button>

          {/* Canonical Outbound Publisher Link */}
          {article.url && (
            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-900 border border-gray-800 text-blue-400 hover:bg-gray-800 hover:text-blue-300 transition"
            >
              <span>Read on {publisherName}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {/* Expandable Comments Section */}
        {showComments && (
          <div className="mt-3 border-t border-gray-800/80 pt-3">
            {user ? (
              <form onSubmit={submitComment} className="flex gap-2 mb-3">
                <input
                  ref={commentInputRef}
                  type="text"
                  defaultValue=""
                  placeholder="What are your thoughts?"
                  className="flex-1 rounded-xl border border-gray-800 bg-[#12161f] px-3 py-1.5 text-xs text-gray-200 placeholder-gray-500 focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => submitComment()}
                  disabled={isSubmitting}
                  className="rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
                >
                  {isSubmitting ? 'Posting...' : 'Comment'}
                </button>
              </form>
            ) : (
              <div className="mb-3 rounded-xl border border-gray-800/80 bg-[#12161f]/60 p-3 text-center text-xs text-gray-400">
                <span>Please </span>
                <button
                  type="button"
                  onClick={() => setIsAuthModalOpen && setIsAuthModalOpen(true)}
                  className="text-blue-400 font-semibold hover:underline"
                >
                  Sign In
                </button>
                <span> to participate in the conversation.</span>
              </div>
            )}

            {/* Comment Stream */}
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {loadingComments ? (
                <div className="text-center text-xs text-gray-500 py-3">Loading comments...</div>
              ) : comments.length === 0 ? (
                <div className="text-center text-xs text-gray-500 py-3">
                  No comments yet. Be the first to comment!
                </div>
              ) : (
                comments.map((comment) => {
                  const commentScore = (comment.upvotesCount || 0) - (comment.downvotesCount || 0);
                  const canDelete =
                    Boolean(user) &&
                    !comment.isDeleted &&
                    (String(comment.userId || '').toLowerCase() === currentUserId ||
                      currentUserId === '99999999-9999-9999-9999-999999999999' ||
                      String((user as any)?.role || '').toLowerCase() === 'admin');

                  return (
                    <div
                      key={comment.id}
                      className="flex items-start gap-2.5 rounded-xl bg-[#12161f] p-2.5 text-xs border border-gray-800/50"
                    >
                      {/* Comment Vote Controls */}
                      <div className="flex flex-col items-center select-none pt-0.5">
                        <button
                          type="button"
                          onClick={() => handleVoteComment(comment.id, 'up')}
                          className={`p-0.5 rounded hover:bg-gray-800 transition ${
                            comment.userVote === 'up'
                              ? 'text-orange-500'
                              : 'text-gray-400 hover:text-orange-500'
                          }`}
                          aria-label="Upvote Comment"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>

                        <span
                          className={`text-[10px] font-bold ${
                            comment.userVote === 'up'
                              ? 'text-orange-500'
                              : comment.userVote === 'down'
                              ? 'text-blue-500'
                              : 'text-gray-400'
                          }`}
                        >
                          {commentScore}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleVoteComment(comment.id, 'down')}
                          className={`p-0.5 rounded hover:bg-gray-800 transition ${
                            comment.userVote === 'down'
                              ? 'text-blue-500'
                              : 'text-gray-400 hover:text-blue-500'
                          }`}
                          aria-label="Downvote Comment"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Comment Body */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <UserIcon className="h-3 w-3 text-gray-500 shrink-0" />
                            <span className="font-semibold text-gray-300 text-[11px] truncate">
                              {comment.username || 'Community Member'}
                            </span>
                            <span className="text-[10px] text-gray-600">•</span>
                            <span className="text-[10px] text-gray-500 shrink-0">
                              {new Date(comment.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>

                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(comment.id)}
                              disabled={deletingCommentId === comment.id}
                              className="p-1 rounded text-gray-500 hover:text-rose-400 hover:bg-gray-800/80 transition disabled:opacity-50"
                              title="Delete Comment"
                              aria-label="Delete Comment"
                            >
                              {deletingCommentId === comment.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </div>

                        <p
                          className={`leading-relaxed break-words ${
                            comment.isDeleted ? 'italic text-gray-500' : 'text-gray-200'
                          }`}
                        >
                          {comment.text}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};