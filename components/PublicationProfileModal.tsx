'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  X,
  Globe,
  Rss,
  ExternalLink,
  Pencil,
  Check,
  Plus,
  Zap,
  Newspaper,
  Loader2,
  Trash2,
} from 'lucide-react';

export interface ProfilePublication {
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
  autoImportEnabled: boolean;
  autoImportFrequency?: string | null;
  autoImportDaysOfWeek?: string | null;
  autoImportDayOfMonth?: number | null;
  autoImportTime?: string | null;
  autoImportTimeZone?: string | null;
  lastAutoImportedAt?: string | null;
  createdAt: string;
}

export interface ImportedArticleItem {
  id: string;
  title: string;
  summary?: string | null;
  url: string;
  imageUrl?: string | null;
  publishedAt: string;
  upvotesCount: number;
  downvotesCount: number;
  commentsCount: number;
  newsletterPublicationId?: string | null;
  publicationName?: string | null;
  publicationLogo?: string | null;
}

interface PublicationProfileModalProps {
  isOpen: boolean;
  apiBaseUrl: string;
  onClose: () => void;
  onOpenComposer?: (tab: 'post' | 'manage') => void;
}

export function PublicationProfileModal({
  isOpen,
  apiBaseUrl,
  onClose,
  onOpenComposer,
}: PublicationProfileModalProps) {
  const { user } = useAuth();
  const token = user?.token || null;

  const [publications, setPublications] = useState<ProfilePublication[]>([]);
  const [articles, setArticles] = useState<ImportedArticleItem[]>([]);
  const [selectedPubId, setSelectedPubId] = useState<string>('all');
  const [loading, setLoading] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [deletingArticleId, setDeletingArticleId] = useState<string | null>(null);
  const [isEditingBranding, setIsEditingBranding] = useState(false);
  const [editDraft, setEditDraft] = useState<ProfilePublication | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const fetchProfile = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setStatusMsg(null);

    try {
      const res = await fetch(`${apiBaseUrl}/api/newsletters/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const text = await res.text();
        let msg = 'Could not load publication profile.';
        try {
          msg = JSON.parse(text)?.message || msg;
        } catch {
          if (text) msg = text;
        }
        throw new Error(msg);
      }

      const data = await res.json();
      const pubs: ProfilePublication[] = data.publications || [];
      setPublications(pubs);
      setArticles(data.articles || []);

      if (pubs.length === 1) {
        setSelectedPubId(pubs[0].id);
      }
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to load profile.' });
    } finally {
      setLoading(false);
    }
  }, [apiBaseUrl, token]);

  useEffect(() => {
    if (isOpen && token) {
      setIsEditingBranding(false);
      setEditDraft(null);
      fetchProfile();
    }
  }, [isOpen, token, fetchProfile]);

  if (!isOpen) return null;

  const activePub =
    selectedPubId === 'all'
      ? publications[0] || null
      : publications.find((p) => p.id === selectedPubId) || publications[0] || null;

  const visibleArticles =
    selectedPubId === 'all'
      ? articles
      : articles.filter((a) => a.newsletterPublicationId === selectedPubId);

  const handleImportLatest = async (pub: ProfilePublication) => {
    if (!token) return;
    setImportingId(pub.id);
    setStatusMsg(null);

    try {
      const res = await fetch(`${apiBaseUrl}/api/newsletters/publications/${pub.id}/import-latest`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });

      const text = await res.text();
      let json: any = null;
      try {
        json = JSON.parse(text);
      } catch {}

      if (!res.ok) {
        throw new Error(json?.message || text || 'Import failed.');
      }

      setStatusMsg({ type: 'success', text: json?.message || `Imported latest issue from ${pub.name}!` });
      await fetchProfile();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not import latest issue.' });
    } finally {
      setImportingId(null);
    }
  };

  const handleDeleteArticle = async (articleId: string) => {
    if (!token || deletingArticleId) return;
    setDeletingArticleId(articleId);
    setStatusMsg(null);

    try {
      const res = await fetch(`${apiBaseUrl}/api/newsletters/articles/${articleId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      const text = await res.text();
      let json: any = null;
      try {
        json = JSON.parse(text);
      } catch {}

      if (!res.ok) {
        throw new Error(json?.message || text || 'Failed to delete article.');
      }

      setArticles((prev) => prev.filter((a) => a.id !== articleId));
      setStatusMsg({ type: 'success', text: json?.message || 'Article deleted.' });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not delete article.' });
    } finally {
      setDeletingArticleId(null);
    }
  };

  const startEditBranding = () => {
    if (!activePub) return;
    setEditDraft({ ...activePub });
    setIsEditingBranding(true);
    setStatusMsg(null);
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDraft || !token) return;
    setSavingEdit(true);
    setStatusMsg(null);

    try {
      const res = await fetch(`${apiBaseUrl}/api/newsletters/publications/${editDraft.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editDraft),
      });

      if (!res.ok) {
        const text = await res.text();
        let msg = 'Failed to update publication branding.';
        try {
          msg = JSON.parse(text)?.message || msg;
        } catch {}
        throw new Error(msg);
      }

      setIsEditingBranding(false);
      setEditDraft(null);
      setStatusMsg({ type: 'success', text: 'Publication profile updated!' });
      await fetchProfile();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Update failed.' });
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-2xl border border-gray-800 bg-[#0b0e14] shadow-2xl overflow-y-auto max-h-[92vh] text-gray-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Bar */}
        <div className="sticky top-0 z-20 flex items-center justify-between px-5 py-3.5 bg-[#0b0e14]/95 backdrop-blur border-b border-gray-800">
          <div className="flex items-center gap-2">
            <Newspaper className="h-4 w-4 text-blue-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-gray-200">
              Publication Profile
            </span>
            <span className="rounded-full bg-blue-500/15 border border-blue-500/30 px-2 py-0.5 text-[10px] font-semibold text-blue-300">
              Publisher
            </span>
          </div>
          <div className="flex items-center gap-2">
            {onOpenComposer && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenComposer('manage');
                }}
                className="flex items-center gap-1 rounded-lg bg-[#141923] hover:bg-gray-800 border border-gray-700 px-2.5 py-1 text-[11px] font-semibold text-gray-200 transition"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Publication</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-white p-1.5 rounded-lg hover:bg-gray-800 transition"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-gray-400 gap-2">
            <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
            <p className="text-xs">Loading publication profile...</p>
          </div>
        ) : publications.length === 0 ? (
          /* Empty State when Publisher has no linked publication yet */
          <div className="p-8 text-center space-y-4">
            <div className="mx-auto h-28 w-full rounded-xl bg-gradient-to-r from-blue-900/40 via-indigo-900/30 to-slate-900 border border-gray-800 flex items-center justify-center">
              <span className="text-xs text-gray-400">Your Publication Cover Banner</span>
            </div>
            <div className="-mt-10 mx-auto h-16 w-16 rounded-2xl bg-[#12161f] border-2 border-gray-700 flex items-center justify-center text-xl font-bold text-blue-400 shadow-lg">
              {user?.username?.[0]?.toUpperCase() || 'P'}
            </div>
            <div>
              <h3 className="text-base font-bold text-white">{user?.username}</h3>
              <p className="text-xs text-gray-400 mt-1 max-w-md mx-auto">
                Link your newsletter website to automatically populate your banner, logo/icon, social links, and imported article feed.
              </p>
            </div>
            {onOpenComposer && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenComposer('manage');
                }}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl transition"
              >
                + Connect Your Publication
              </button>
            )}
          </div>
        ) : (
          <div>
            {/* Publication Switcher Pills (if publisher manages > 1 publication) */}
            {publications.length > 1 && (
              <div className="px-5 pt-3.5 flex items-center gap-2 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPubId('all');
                    setIsEditingBranding(false);
                  }}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition whitespace-nowrap ${
                    selectedPubId === 'all'
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'bg-[#12161f] border-gray-800 text-gray-400 hover:text-white'
                  }`}
                >
                  All Publications ({publications.length})
                </button>
                {publications.map((pub) => (
                  <button
                    key={pub.id}
                    type="button"
                    onClick={() => {
                      setSelectedPubId(pub.id);
                      setIsEditingBranding(false);
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold border transition whitespace-nowrap ${
                      selectedPubId === pub.id
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-[#12161f] border-gray-800 text-gray-400 hover:text-white'
                    }`}
                  >
                    {pub.logoUrl && (
                      <img src={pub.logoUrl} alt="" className="h-3.5 w-3.5 rounded-full object-cover" />
                    )}
                    <span>{pub.name}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Cover Banner */}
            <div className="relative mt-3 mx-5 h-36 sm:h-44 rounded-2xl overflow-hidden border border-gray-800 bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950">
              {activePub?.bannerUrl ? (
                <img
                  src={activePub.bannerUrl}
                  alt={`${activePub.name} banner`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center opacity-40 text-xs tracking-widest uppercase text-blue-300">
                  {activePub?.name || user?.username}
                </div>
              )}

              {activePub && (
                <button
                  type="button"
                  onClick={startEditBranding}
                  className="absolute top-3 right-3 flex items-center gap-1.5 rounded-xl bg-black/70 hover:bg-black/90 border border-white/15 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-sm transition"
                >
                  <Pencil className="h-3 w-3" />
                  <span>Edit Branding &amp; Links</span>
                </button>
              )}
            </div>

            {/* Profile Identity Row (Logo/Icon + Name + Publication Link + Socials) */}
            {activePub && (
              <div className="px-6 pb-5 border-b border-gray-800/80">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-9 relative z-10">
                  <div className="flex items-end gap-3.5">
                    {activePub.logoUrl ? (
                      <img
                        src={activePub.logoUrl}
                        alt={activePub.name}
                        className="h-20 w-20 rounded-2xl object-cover bg-[#12161f] border-4 border-[#0b0e14] shadow-xl shrink-0"
                      />
                    ) : (
                      <div className="h-20 w-20 rounded-2xl bg-blue-600 border-4 border-[#0b0e14] text-white flex items-center justify-center text-2xl font-bold shadow-xl shrink-0">
                        {activePub.name[0]?.toUpperCase()}
                      </div>
                    )}

                    <div className="pb-1">
                      <h2 className="text-lg font-bold text-white leading-tight">{activePub.name}</h2>
                      <a
                        href={activePub.websiteUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-blue-400 hover:underline mt-0.5"
                      >
                        <Globe className="h-3 w-3" />
                        <span>{activePub.websiteUrl.replace(/^https?:\/\//, '')}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="flex items-center gap-2">
                    <a
                      href={activePub.websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition inline-flex items-center gap-1.5"
                    >
                      <span>Visit Publication</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    {activePub.rssFeedUrl && (
                      <button
                        type="button"
                        disabled={importingId === activePub.id}
                        onClick={() => handleImportLatest(activePub)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-xs font-semibold transition inline-flex items-center gap-1"
                      >
                        <Zap className="h-3.5 w-3.5" />
                        <span>{importingId === activePub.id ? 'Importing...' : 'Import Latest'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Bio / Description */}
                {activePub.description && (
                  <p className="mt-3 text-xs text-gray-300 leading-relaxed">{activePub.description}</p>
                )}

                {/* Social & Feed Links Bar */}
                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                  <a
                    href={activePub.websiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#12161f] hover:bg-gray-800 border border-gray-800 px-2.5 py-1 text-[11px] font-medium text-gray-200 transition"
                  >
                    <Globe className="h-3 w-3 text-blue-400" />
                    <span>Website</span>
                  </a>

                  {activePub.rssFeedUrl && (
                    <a
                      href={activePub.rssFeedUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#12161f] hover:bg-gray-800 border border-gray-800 px-2.5 py-1 text-[11px] font-medium text-amber-300 transition"
                    >
                      <Rss className="h-3 w-3" />
                      <span>RSS Feed</span>
                    </a>
                  )}

                  {activePub.twitterUrl && (
                    <a
                      href={activePub.twitterUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#12161f] hover:bg-gray-800 border border-gray-800 px-2.5 py-1 text-[11px] font-medium text-gray-200 transition"
                    >
                      <span>𝕏</span>
                      <span>X / Twitter</span>
                    </a>
                  )}

                  {activePub.linkedInUrl && (
                    <a
                      href={activePub.linkedInUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#12161f] hover:bg-gray-800 border border-gray-800 px-2.5 py-1 text-[11px] font-medium text-sky-300 transition"
                    >
                      <span>in</span>
                      <span>LinkedIn</span>
                    </a>
                  )}

                  {activePub.youTubeUrl && (
                    <a
                      href={activePub.youTubeUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#12161f] hover:bg-gray-800 border border-gray-800 px-2.5 py-1 text-[11px] font-medium text-rose-400 transition"
                    >
                      <span>▶</span>
                      <span>YouTube</span>
                    </a>
                  )}

                  {activePub.instagramUrl && (
                    <a
                      href={activePub.instagramUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#12161f] hover:bg-gray-800 border border-gray-800 px-2.5 py-1 text-[11px] font-medium text-pink-300 transition"
                    >
                      <span>📷</span>
                      <span>Instagram</span>
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Status Banner */}
            {statusMsg && (
              <div
                className={`mx-6 mt-4 px-3.5 py-2.5 rounded-xl text-xs border ${
                  statusMsg.type === 'error'
                    ? 'bg-red-950/40 border-red-800/60 text-red-300'
                    : 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
                }`}
              >
                {statusMsg.text}
              </div>
            )}

            {/* Inline Branding & Socials Editor */}
            {isEditingBranding && editDraft && (
              <form
                onSubmit={handleSaveBranding}
                className="mx-6 mt-4 bg-[#12161f] border border-blue-500/40 rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-blue-300">
                    Edit Branding, Banner, Icon &amp; Social Links
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsEditingBranding(false)}
                    className="text-xs text-gray-400 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] text-gray-400 mb-1">Publication Name</label>
                    <input
                      type="text"
                      required
                      value={editDraft.name}
                      onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                      className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-gray-400 mb-1">Publication Link (Website)</label>
                    <input
                      type="url"
                      required
                      value={editDraft.websiteUrl}
                      onChange={(e) => setEditDraft({ ...editDraft, websiteUrl: e.target.value })}
                      className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-gray-400 mb-1">Icon / Logo Image URL</label>
                    <input
                      type="url"
                      value={editDraft.logoUrl || ''}
                      onChange={(e) => setEditDraft({ ...editDraft, logoUrl: e.target.value })}
                      placeholder="https://.../logo.png"
                      className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-gray-400 mb-1">Cover Banner Image URL</label>
                    <input
                      type="url"
                      value={editDraft.bannerUrl || ''}
                      onChange={(e) => setEditDraft({ ...editDraft, bannerUrl: e.target.value })}
                      placeholder="https://.../banner.jpg"
                      className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-gray-400 mb-1">X / Twitter URL</label>
                    <input
                      type="url"
                      value={editDraft.twitterUrl || ''}
                      onChange={(e) => setEditDraft({ ...editDraft, twitterUrl: e.target.value })}
                      placeholder="https://x.com/..."
                      className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-gray-400 mb-1">LinkedIn URL</label>
                    <input
                      type="url"
                      value={editDraft.linkedInUrl || ''}
                      onChange={(e) => setEditDraft({ ...editDraft, linkedInUrl: e.target.value })}
                      placeholder="https://linkedin.com/..."
                      className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-gray-400 mb-1">YouTube URL</label>
                    <input
                      type="url"
                      value={editDraft.youTubeUrl || ''}
                      onChange={(e) => setEditDraft({ ...editDraft, youTubeUrl: e.target.value })}
                      placeholder="https://youtube.com/@..."
                      className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-gray-400 mb-1">Instagram URL</label>
                    <input
                      type="url"
                      value={editDraft.instagramUrl || ''}
                      onChange={(e) => setEditDraft({ ...editDraft, instagramUrl: e.target.value })}
                      placeholder="https://instagram.com/..."
                      className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] text-gray-400 mb-1">Bio / Description</label>
                  <textarea
                    rows={2}
                    value={editDraft.description || ''}
                    onChange={(e) => setEditDraft({ ...editDraft, description: e.target.value })}
                    className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>{savingEdit ? 'Saving...' : 'Save Profile'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Imported & Published Articles Section */}
            <div className="p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-300">
                  Imported &amp; Published Articles ({visibleArticles.length})
                </h3>
                {onOpenComposer && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenComposer('post');
                    }}
                    className="text-[11px] font-semibold text-blue-400 hover:underline"
                  >
                    + Post or Import Issue
                  </button>
                )}
              </div>

              {visibleArticles.length === 0 ? (
                <div className="rounded-xl border border-gray-800/80 bg-[#12161f] p-6 text-center text-xs text-gray-400">
                  No articles imported yet for this publication. Click{' '}
                  <span className="text-emerald-400 font-semibold">Import Latest</span> above to pull your latest RSS issue.
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleArticles.map((art) => (
                    <div
                      key={art.id}
                      className="flex items-start gap-3.5 rounded-xl border border-gray-800/80 bg-[#12161f] hover:border-gray-700 p-3.5 transition group"
                    >
                      {art.imageUrl && (
                        <img
                          src={art.imageUrl}
                          alt=""
                          className="h-16 w-24 rounded-lg object-cover bg-gray-900 border border-gray-800 shrink-0"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 text-[10px] text-gray-400 mb-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-semibold text-blue-400 truncate">
                              {art.publicationName || activePub?.name}
                            </span>
                            <span>•</span>
                            <span className="shrink-0">
                              {new Date(art.publishedAt).toLocaleDateString()}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteArticle(art.id)}
                            disabled={deletingArticleId === art.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-950/50 hover:bg-rose-900/70 border border-rose-500/30 text-[10px] font-semibold text-rose-300 transition disabled:opacity-50 shrink-0"
                            title="Delete Article"
                            aria-label="Delete Article"
                          >
                            {deletingArticleId === art.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Trash2 className="h-3 w-3" />
                            )}
                            <span>{deletingArticleId === art.id ? 'Deleting...' : 'Delete'}</span>
                          </button>
                        </div>
                        <a
                          href={art.url}
                          target="_blank"
                          rel="noreferrer"
                          className="block"
                        >
                          <h4 className="text-xs font-bold text-gray-100 group-hover:text-blue-400 transition line-clamp-2">
                            {art.title}
                          </h4>
                          {art.summary && (
                            <p className="text-[11px] text-gray-400 mt-1 line-clamp-2">{art.summary}</p>
                          )}
                        </a>
                        <div className="mt-2 flex items-center gap-3 text-[10px] text-gray-500">
                          <span>▲ {art.upvotesCount}</span>
                          <span>💬 {art.commentsCount}</span>
                          <a
                            href={art.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-blue-400/80 hover:underline ml-auto inline-flex items-center gap-1"
                          >
                            Read Issue <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}