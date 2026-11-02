'use client';

import React, { useState, useEffect } from 'react';
import { X, Send, MessageSquare, ThumbsUp } from 'lucide-react';

interface Comment {
  id: string;
  userId: string;
  text: string;
  createdAt: string;
  upvotesCount: number;
  downvotesCount: number;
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

  const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5115';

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
    try {
      const res = await fetch(`${API_BASE}/api/articles/${articleId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: '11111111-1111-1111-1111-111111111111',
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

  if (!isOpen) return null;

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
              comments.map((comment) => (
                <div
                  key={comment.id}
                  className="bg-[#121824] border border-gray-800/80 rounded-xl p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs text-gray-400">
                    <span className="font-semibold text-gray-300">
                      User_{comment.userId.substring(0, 6)}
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
                  <p className="text-xs text-gray-200 leading-relaxed whitespace-pre-wrap">
                    {comment.text}
                  </p>
                  <div className="flex items-center gap-1 text-[11px] text-gray-500 pt-1">
                    <ThumbsUp size={11} className="hover:text-blue-400 cursor-pointer" />
                    <span>{comment.upvotesCount}</span>
                  </div>
                </div>
              ))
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