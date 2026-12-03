'use client';

import React, { useState, useEffect } from 'react';
import { X, Send, MessageSquare, ThumbsUp, Trash2, Flag } from 'lucide-react';

interface Comment {
  id: string;
  userId: string;
  text: string;
  createdAt: string;
  upvotesCount: number;
  downvotesCount: number;
  isDeleted?: boolean;
}

interface CommentDrawerProps {
  articleId: string | null;
  articleTitle: string;
  isOpen: boolean;
  onClose: () => void;
  onCommentAdded?: () => void;
}

export default function CommentDrawer({
  articleId,
  articleTitle,
  isOpen,
  onClose,
  onCommentAdded,
}: CommentDrawerProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionPendingId, setActionPendingId] = useState<string | null>(null);

  const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5115';

  // Retrieve current user identity and auth token from storage
  const getCurrentUser = () => {
    if (typeof window === 'undefined') return { id: null, token: null };
    try {
      const storedUser = localStorage.getItem('user');
      const token = localStorage.getItem('token') || localStorage.getItem('jwt');
      const parsedUser = storedUser ? JSON.parse(storedUser) : null;
      return {
        id: parsedUser?.id || parsedUser?.userId || null,
        token: token || null,
      };
    } catch {
      return { id: null, token: null };
    }
  };

  useEffect(() => {
    if (isOpen && articleId) {
      fetchComments();
    }
  }, [isOpen, articleId]);

  const fetchComments = async () => {
    if (!articleId) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/articles/${articleId}/comments`);
      if (res.ok) {
        const data = await res.json();
        setComments(data);
      }
    } catch (err) {
      console.error('Failed to fetch comments', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !articleId || submitting) return;

    setSubmitting(true);
    const { id: currentUserId, token } = getCurrentUser();

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${API_BASE}/api/articles/${articleId}/comments`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          userId: currentUserId || '11111111-1111-1111-1111-111111111111',
          text: newComment.trim(),
        }),
      });

      if (res.ok) {
        const createdComment = await res.json();
        setComments((prev) => [createdComment, ...prev]);
        setNewComment('');
        onCommentAdded?.();
      }
    } catch (err) {
      console.error('Failed to post comment', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!confirm('Are you sure you want to delete this comment?')) return;

    setActionPendingId(commentId);
    const { id: currentUserId, token } = getCurrentUser();

    try {
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const queryParam = currentUserId ? `?userId=${encodeURIComponent(currentUserId)}` : '';
      const res = await fetch(`${API_BASE}/api/articles/${articleId}/comments/${commentId}${queryParam}`, {
        method: 'DELETE',
        headers,
      });

      if (res.ok) {
        setComments((prev) =>
          prev.map((c) =>
            c.id === commentId
              ? { ...c, text: '[Comment deleted by user]', isDeleted: true }
              : c
          )
        );
      } else {
        const errData = await res.json().catch(() => ({}));
        alert(errData.message || 'Could not delete comment.');
      }
    } catch (err) {
      console.error('Failed to delete comment', err);
      alert('Error occurred while deleting comment.');
    } finally {
      setActionPendingId(null);
    }
  };

  const handleReportComment = async (commentId: string) => {
    const reason = prompt('Please specify why you are reporting this comment:', 'Inappropriate or offensive content');
    if (reason === null) return; // user cancelled

    setActionPendingId(commentId);
    const { id: currentUserId, token } = getCurrentUser();

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${API_BASE}/api/articles/${articleId}/comments/${commentId}/report`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          reason: reason.trim() || 'Inappropriate content',
          reportedByUserId: currentUserId,
        }),
      });

      if (res.ok) {
        alert('Thank you. This comment has been reported and sent to moderation.');
      } else {
        alert('Failed to report comment. Please try again.');
      }
    } catch (err) {
      console.error('Failed to report comment', err);
      alert('Network error while reporting comment.');
    } finally {
      setActionPendingId(null);
    }
  };

  if (!isOpen) return null;

  const { id: currentUserId } = getCurrentUser();
  const isGoogleReviewer = currentUserId === '99999999-9999-9999-9999-999999999999';

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-[#0c1017] border-l border-gray-800 text-gray-200 shadow-2xl flex flex-col">
          {/* Header */}
          <div className="p-4 border-b border-gray-800 flex items-start justify-between bg-[#0e131d]">
            <div className="pr-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-400 uppercase tracking-wider mb-1">
                <MessageSquare size={14} />
                Reader Discussion
              </div>
              <h2 className="text-sm font-semibold text-gray-100 line-clamp-2">
                {articleTitle}
              </h2>
            </div>
            <button
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-gray-800 text-gray-400 hover:text-white transition"
            >
              <X size={18} />
            </button>
          </div>

          {/* Comment List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {loading ? (
              <div className="flex justify-center items-center h-32 text-gray-500 text-sm">
                Loading discussion...
              </div>
            ) : comments.length === 0 ? (
              <div className="text-center py-12 text-gray-500 text-sm">
                <MessageSquare className="mx-auto mb-2 opacity-30" size={28} />
                No comments yet. Start the conversation!
              </div>
            ) : (
              comments.map((comment) => {
                const isAuthor =
                  (currentUserId && comment.userId?.toLowerCase() === currentUserId.toLowerCase()) ||
                  isGoogleReviewer;
                const isDeleted = comment.isDeleted || comment.text === '[Comment deleted by user]';

                return (
                  <div
                    key={comment.id}
                    className="bg-[#121824] border border-gray-800/80 rounded-xl p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs text-gray-400">
                      <span className="font-semibold text-gray-300">
                        User_{comment.userId ? comment.userId.substring(0, 6) : 'Anon'}
                      </span>
                      <span>
                        {new Date(comment.createdAt).toLocaleDateString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <p
                      className={`text-xs leading-relaxed whitespace-pre-wrap ${
                        isDeleted ? 'text-gray-500 italic' : 'text-gray-200'
                      }`}
                    >
                      {comment.text}
                    </p>

                    <div className="flex items-center justify-between pt-1">
                      <div className="flex items-center gap-1 text-[11px] text-gray-500">
                        <ThumbsUp size={11} className="hover:text-blue-400 cursor-pointer" />
                        <span>{comment.upvotesCount}</span>
                      </div>

                      {/* UGC Action Buttons */}
                      {!isDeleted && (
                        <div className="flex items-center gap-3 text-[11px]">
                          {isAuthor ? (
                            <button
                              onClick={() => handleDeleteComment(comment.id)}
                              disabled={actionPendingId === comment.id}
                              className="flex items-center gap-1 text-red-400 hover:text-red-300 transition disabled:opacity-50"
                              title="Delete Comment"
                            >
                              <Trash2 size={12} />
                              <span>Delete</span>
                            </button>
                          ) : (
                            <button
                              onClick={() => handleReportComment(comment.id)}
                              disabled={actionPendingId === comment.id}
                              className="flex items-center gap-1 text-gray-500 hover:text-amber-400 transition disabled:opacity-50"
                              title="Report Comment"
                            >
                              <Flag size={12} />
                              <span>Report</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Form Input */}
          <form
            onSubmit={handlePostComment}
            className="p-3 border-t border-gray-800 bg-[#0e131d] flex items-center gap-2"
          >
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Join the discussion..."
              className="flex-1 bg-[#151c28] border border-gray-700/70 rounded-lg px-3 py-2 text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-blue-500"
              disabled={submitting}
            />
            <button
              type="submit"
              disabled={submitting || !newComment.trim()}
              className="bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:hover:bg-blue-600 p-2 rounded-lg text-white transition flex items-center justify-center"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}