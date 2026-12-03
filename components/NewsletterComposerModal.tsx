'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';

export interface NewsletterPublication {
  id: string;
  name: string;
  websiteUrl: string;
  rssFeedUrl?: string | null;
  logoUrl?: string | null;
  description?: string | null;
  twitterUrl?: string | null;
  linkedInUrl?: string | null;
  youTubeUrl?: string | null;
  instagramUrl?: string | null;
  autoImportEnabled: boolean;
  lastAutoImportedAt?: string | null;
  canPostToday?: boolean;
  nextAvailableAt?: string | null;
}

interface NewsletterComposerModalProps {
  isOpen: boolean;
  initialTab?: 'post' | 'manage';
  apiBaseUrl: string;
  onClose: () => void;
  onArticleCreated: (article: any) => void;
}

export function NewsletterComposerModal({
  isOpen,
  initialTab = 'post',
  apiBaseUrl,
  onClose,
  onArticleCreated,
}: NewsletterComposerModalProps) {
  const { user, login, setIsAuthModalOpen } = useAuth();
  const token = user?.token || null;
  const isPublisher = user?.accountType?.toLowerCase() === 'publisher';

  const [activeTab, setActiveTab] = useState<'post' | 'manage'>(initialTab);
  const [publications, setPublications] = useState<NewsletterPublication[]>([]);
  const [maxAllowed] = useState(20);
  const [loadingPubs, setLoadingPubs] = useState(false);
  const [upgradingAccount, setUpgradingAccount] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  // Tab 1: Post an Issue state
  const [selectedPubId, setSelectedPubId] = useState('');
  const [articleUrl, setArticleUrl] = useState('');
  const [articleTitle, setArticleTitle] = useState('');
  const [articleSummary, setArticleSummary] = useState('');
  const [articleImageUrl, setArticleImageUrl] = useState('');
  const [previewInfo, setPreviewInfo] = useState<{ postCount: number; maxPostsAllowed: number; canBePosted: boolean } | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isSubmittingPost, setIsSubmittingPost] = useState(false);

  // Tab 2: 1-Link Add Publication state
  const [newSiteUrl, setNewSiteUrl] = useState('');
  const [isAddingPub, setIsAddingPub] = useState(false);
  const [importingPubId, setImportingPubId] = useState<string | null>(null);
  const [editingPub, setEditingPub] = useState<NewsletterPublication | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, isOpen]);

  const parseErrorMessage = async (res: Response, fallback: string) => {
    const text = await res.text();
    try {
      const json = JSON.parse(text);
      return json?.message || fallback;
    } catch {
      return text || fallback;
    }
  };

  const fetchPublications = useCallback(async () => {
    if (!token || !isPublisher) return;

    setLoadingPubs(true);
    try {
      const res = await fetch(`${apiBaseUrl}/api/newsletters/publications`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseErrorMessage(res, 'Failed to load publications.'));

      const data = await res.json();
      const rawList: NewsletterPublication[] = Array.isArray(data) ? data : data.publications || [];
      const pubs = rawList.map((p) => ({
        ...p,
        canPostToday: p.canPostToday !== undefined ? p.canPostToday : true,
      }));

      setPublications(pubs);

      if (pubs.length > 0 && !pubs.some((p) => p.id === selectedPubId)) {
        const eligible = pubs.find((p) => p.canPostToday) || pubs[0];
        setSelectedPubId(eligible.id);
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to load publications.' });
    } finally {
      setLoadingPubs(false);
    }
  }, [apiBaseUrl, token, isPublisher, selectedPubId]);

  useEffect(() => {
    if (isOpen && token && isPublisher) {
      setStatusMessage(null);
      fetchPublications();
    }
  }, [isOpen, token, isPublisher, fetchPublications]);

  // Upgrade Reader Account -> Publisher Account
  const handleUpgradeToPublisher = async () => {
    if (!token) return;
    setUpgradingAccount(true);
    setStatusMessage(null);

    try {
      const res = await fetch(`${apiBaseUrl}/api/auth/upgrade-publisher`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        throw new Error(await parseErrorMessage(res, 'Could not upgrade account to Publisher.'));
      }

      const updatedUser = await res.json();
      login(updatedUser);
      setStatusMessage({ type: 'success', text: 'Account upgraded to Publisher!' });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Upgrade failed.' });
    } finally {
      setUpgradingAccount(false);
    }
  };

  // Add Publication via 1 Website Link
  const handleAddPublicationFromUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSiteUrl.trim() || !token) return;

    setIsAddingPub(true);
    setStatusMessage(null);

    try {
      const res = await fetch(`${apiBaseUrl}/api/newsletters/publications/from-url`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: newSiteUrl.trim() }),
      });

      if (!res.ok) {
        throw new Error(await parseErrorMessage(res, 'Could not extract publication details.'));
      }

      const created: NewsletterPublication = await res.json();
      const hydrated = { ...created, canPostToday: true };
      setPublications((prev) => [hydrated, ...prev]);
      setSelectedPubId(hydrated.id);
      setNewSiteUrl('');
      setStatusMessage({
        type: 'success',
        text: `Added "${hydrated.name}"${hydrated.rssFeedUrl ? ' with RSS feed auto-detected!' : '.'}`,
      });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to add publication.' });
    } finally {
      setIsAddingPub(false);
    }
  };

  // Manual 1-Click "Import Latest"
  const handleImportLatest = async (pub: NewsletterPublication) => {
    if (!token) return;
    setImportingPubId(pub.id);
    setStatusMessage(null);

    try {
      const res = await fetch(`${apiBaseUrl}/api/newsletters/publications/${pub.id}/import-latest`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        throw new Error(await parseErrorMessage(res, 'Import failed.'));
      }

      const data = await res.json();
      setStatusMessage({ type: 'success', text: data.message || `Imported latest issue from "${pub.name}"!` });
      if (data.article) onArticleCreated(data.article);
      await fetchPublications();
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Could not import latest issue.' });
    } finally {
      setImportingPubId(null);
    }
  };

  // Toggle Background Auto-Import
  const handleToggleAutoImport = async (pub: NewsletterPublication) => {
    if (!token) return;
    setStatusMessage(null);

    try {
      const res = await fetch(`${apiBaseUrl}/api/newsletters/publications/${pub.id}/auto-import`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ enabled: !pub.autoImportEnabled }),
      });

      if (!res.ok) {
        throw new Error(await parseErrorMessage(res, 'Failed to update auto-import.'));
      }

      setPublications((prev) =>
        prev.map((p) => (p.id === pub.id ? { ...p, autoImportEnabled: !pub.autoImportEnabled } : p))
      );
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Could not toggle auto-import.' });
    }
  };

  // Save Edited Publication
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPub || !token) return;
    setStatusMessage(null);

    try {
      const res = await fetch(`${apiBaseUrl}/api/newsletters/publications/${editingPub.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: editingPub.name,
          websiteUrl: editingPub.websiteUrl,
          rssFeedUrl: editingPub.rssFeedUrl,
          logoUrl: editingPub.logoUrl,
          description: editingPub.description,
          twitterUrl: editingPub.twitterUrl,
          linkedInUrl: editingPub.linkedInUrl,
          youTubeUrl: editingPub.youTubeUrl,
          instagramUrl: editingPub.instagramUrl,
        }),
      });

      if (!res.ok) throw new Error(await parseErrorMessage(res, 'Update failed.'));

      setEditingPub(null);
      setStatusMessage({ type: 'success', text: 'Publication updated.' });
      await fetchPublications();
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to update publication.' });
    }
  };

  // Delete Publication
  const handleDeletePublication = async (id: string, name: string) => {
    if (!token) return;
    try {
      const res = await fetch(`${apiBaseUrl}/api/newsletters/publications/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseErrorMessage(res, 'Delete failed.'));

      setPublications((prev) => prev.filter((p) => p.id !== id));
      setStatusMessage({ type: 'success', text: `Removed "${name}".` });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Delete failed.' });
    }
  };

  // Preview Manual Article URL
  const handlePreviewArticleUrl = async (urlToPreview: string) => {
    if (!urlToPreview.trim() || !token) return;
    setIsPreviewing(true);
    setStatusMessage(null);

    try {
      const res = await fetch(`${apiBaseUrl}/api/newsletters/preview-url`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: urlToPreview.trim() }),
      });

      if (!res.ok) throw new Error(await parseErrorMessage(res, 'Could not fetch article preview.'));
      const data = await res.json();

      if (data.title && !articleTitle) setArticleTitle(data.title);
      if (data.description && !articleSummary) setArticleSummary(data.description);
      if (data.imageUrl && !articleImageUrl) setArticleImageUrl(data.imageUrl);
      setPreviewInfo({
        postCount: data.postCount,
        maxPostsAllowed: data.maxPostsAllowed,
        canBePosted: data.canBePosted,
      });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Could not fetch article preview.' });
    } finally {
      setIsPreviewing(false);
    }
  };

  // Submit Manual Newsletter Issue
  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedPubId || !articleUrl.trim() || !articleTitle.trim()) return;

    setIsSubmittingPost(true);
    setStatusMessage(null);

    try {
      const res = await fetch(`${apiBaseUrl}/api/newsletters`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          publicationId: selectedPubId,
          url: articleUrl.trim(),
          title: articleTitle.trim(),
          summary: articleSummary.trim() || null,
        }),
      });

      if (!res.ok) {
        throw new Error(await parseErrorMessage(res, 'Failed to publish newsletter issue.'));
      }

      const data = await res.json();
      onArticleCreated(data);
      setArticleUrl('');
      setArticleTitle('');
      setArticleSummary('');
      setArticleImageUrl('');
      setPreviewInfo(null);
      onClose();
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Could not publish issue.' });
    } finally {
      setIsSubmittingPost(false);
    }
  };

  if (!isOpen) return null;

  const selectedPublication = publications.find((p) => p.id === selectedPubId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-gray-800 bg-[#0b0e14] p-5 md:p-6 shadow-2xl overflow-y-auto max-h-[90vh] text-gray-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-gray-800">
          <div className="flex items-center gap-2">
            <span className="text-lg">📰</span>
            <h2 className="text-base font-bold text-white">Newsletters &amp; Publications</h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white p-1.5 rounded-lg hover:bg-gray-800 transition text-sm"
          >
            ✕
          </button>
        </div>

        {/* Auth Gate: Not Signed In */}
        {!token ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-sm text-gray-300 font-medium">
              Sign in or create a free <span className="text-blue-400 font-semibold">Publisher</span> account to register your publications and post newsletter issues.
            </p>
            <p className="text-xs text-gray-500">
              Each Publisher account can manage up to 20 publications, auto-import via RSS, or submit up to 1 issue per publication every 24 hours.
            </p>
            <div className="pt-2 flex items-center justify-center gap-2">
              <button
                onClick={() => {
                  onClose();
                  setIsAuthModalOpen(true);
                }}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl transition"
              >
                Sign In / Create Publisher Account
              </button>
            </div>
          </div>
        ) : !isPublisher ? (
          /* Role Gate: Signed In as Reader, Not Publisher */
          <div className="py-10 text-center space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 px-3 py-1 text-[11px] font-semibold text-amber-300">
              Publisher Account Required
            </div>
            <p className="text-sm text-gray-200 font-medium max-w-md mx-auto">
              You are currently signed in as <span className="font-semibold text-white">{user?.username}</span> with a Reader account.
            </p>
            <p className="text-xs text-gray-400 max-w-md mx-auto">
              Only Publisher accounts can add newsletter publications, enable RSS auto-imports, and publish issues to the Newsletters feed.
            </p>
            {statusMessage && (
              <p className="text-xs text-red-400">{statusMessage.text}</p>
            )}
            <div className="pt-2 flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={upgradingAccount}
                onClick={handleUpgradeToPublisher}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-xl transition"
              >
                {upgradingAccount ? 'Upgrading...' : 'Switch to Publisher Account'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-semibold rounded-xl transition"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 my-4 bg-[#12161f] p-1 rounded-xl border border-gray-800/80">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('post');
                  setStatusMessage(null);
                }}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition ${
                  activeTab === 'post'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                Post or Import Issue
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('manage');
                  setStatusMessage(null);
                }}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition ${
                  activeTab === 'manage'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                My Publications ({publications.length}/{maxAllowed})
              </button>
            </div>

            {/* Status Alert */}
            {statusMessage && (
              <div
                className={`mb-4 px-3.5 py-2.5 rounded-xl text-xs border ${
                  statusMessage.type === 'error'
                    ? 'bg-red-950/40 border-red-800/60 text-red-300'
                    : 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
                }`}
              >
                {statusMessage.text}
              </div>
            )}

            {/* TAB 1: POST OR IMPORT ISSUE */}
            {activeTab === 'post' && (
              <div className="space-y-4">
                {loadingPubs ? (
                  <p className="text-xs text-gray-500 py-6 text-center animate-pulse">Loading your publications...</p>
                ) : publications.length === 0 ? (
                  <div className="bg-[#12161f] border border-gray-800 rounded-xl p-6 text-center space-y-3">
                    <p className="text-sm font-semibold text-gray-200">No publications linked yet</p>
                    <p className="text-xs text-gray-400">
                      Paste your newsletter homepage URL in &ldquo;My Publications&rdquo; to automatically extract your publication profile and RSS feed.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('manage')}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl transition"
                    >
                      + Add Your First Publication
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Publication Selector + 1-Click Import Latest */}
                    <div className="bg-[#12161f] border border-gray-800 rounded-xl p-3.5 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex-1">
                          <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                            Select Publication
                          </label>
                          <select
                            value={selectedPubId}
                            onChange={(e) => setSelectedPubId(e.target.value)}
                            className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-blue-500"
                          >
                            {publications.map((pub) => (
                              <option key={pub.id} value={pub.id}>
                                {pub.name} {pub.canPostToday !== false ? '(Ready to post)' : '(24h limit reached)'}
                              </option>
                            ))}
                          </select>
                        </div>

                        {selectedPublication && (
                          <div className="sm:self-end">
                            <button
                              type="button"
                              disabled={selectedPublication.canPostToday === false || importingPubId === selectedPublication.id}
                              onClick={() => handleImportLatest(selectedPublication)}
                              className="w-full sm:w-auto px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:bg-gray-800 disabled:text-gray-500 text-white transition flex items-center justify-center gap-1.5"
                            >
                              <span>⚡</span>
                              <span>
                                {importingPubId === selectedPublication.id ? 'Importing...' : 'Import Latest Issue'}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>

                      {selectedPublication && selectedPublication.canPostToday === false && selectedPublication.nextAvailableAt && (
                        <p className="text-[11px] text-amber-400">
                          Cooldown active: Next post available after{' '}
                          {new Date(selectedPublication.nextAvailableAt).toLocaleString()}.
                        </p>
                      )}
                    </div>

                    {/* Manual Submission Form */}
                    <form onSubmit={handleCreatePost} className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                          Or Paste Article Link Manually
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="url"
                            required
                            value={articleUrl}
                            onChange={(e) => setArticleUrl(e.target.value)}
                            onBlur={() => articleUrl && handlePreviewArticleUrl(articleUrl)}
                            placeholder="https://yournewsletter.substack.com/p/latest-issue"
                            className="flex-1 bg-[#12161f] border border-gray-800 rounded-xl px-3 py-2 text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-blue-500"
                          />
                          <button
                            type="button"
                            disabled={isPreviewing || !articleUrl}
                            onClick={() => handlePreviewArticleUrl(articleUrl)}
                            className="px-3 py-2 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 text-xs font-semibold rounded-xl text-gray-200 transition"
                          >
                            {isPreviewing ? 'Fetching...' : 'Auto-Fill'}
                          </button>
                        </div>

                        {previewInfo && (
                          <div className="mt-1.5 flex items-center justify-between text-[11px]">
                            <span className={previewInfo.canBePosted ? 'text-emerald-400' : 'text-red-400'}>
                              Global link shares: {previewInfo.postCount}/{previewInfo.maxPostsAllowed}
                            </span>
                            {!previewInfo.canBePosted && (
                              <span className="text-red-400 font-semibold">Maximum global shares reached</span>
                            )}
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                          Headline / Issue Title *
                        </label>
                        <input
                          type="text"
                          required
                          value={articleTitle}
                          onChange={(e) => setArticleTitle(e.target.value)}
                          placeholder="Enter newsletter issue title"
                          className="w-full bg-[#12161f] border border-gray-800 rounded-xl px-3 py-2 text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-blue-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                          Summary / Excerpt
                        </label>
                        <textarea
                          rows={2}
                          value={articleSummary}
                          onChange={(e) => setArticleSummary(e.target.value)}
                          placeholder="Brief overview of this issue..."
                          className="w-full bg-[#12161f] border border-gray-800 rounded-xl px-3 py-2 text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-blue-500"
                        />
                      </div>

                      <div className="pt-2 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={onClose}
                          className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-400 hover:text-white hover:bg-gray-800 transition"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={
                            isSubmittingPost ||
                            selectedPublication?.canPostToday === false ||
                            previewInfo?.canBePosted === false
                          }
                          className="px-5 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-500 disabled:bg-gray-800 disabled:text-gray-500 text-white transition"
                        >
                          {isSubmittingPost ? 'Publishing...' : 'Publish to Newsletters Feed'}
                        </button>
                      </div>
                    </form>
                  </>
                )}
              </div>
            )}

            {/* TAB 2: MY PUBLICATIONS (1-LINK ONBOARDING + IMPORT + AUTO-IMPORT) */}
            {activeTab === 'manage' && (
              <div className="space-y-5">
                {/* 1-Link Onboarding Bar */}
                <form
                  onSubmit={handleAddPublicationFromUrl}
                  className="bg-[#12161f] border border-gray-800 rounded-xl p-3.5 space-y-2.5"
                >
                  <label className="block text-xs font-semibold text-gray-200">
                    Add a Publication by Website Link ({publications.length}/{maxAllowed})
                  </label>
                  <p className="text-[11px] text-gray-400">
                    Paste your publication homepage (Substack, beehiiv, Ghost, WordPress, or custom site). We&apos;ll automatically extract the name, logo, description, social links, and RSS feed.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      required
                      disabled={publications.length >= maxAllowed || isAddingPub}
                      value={newSiteUrl}
                      onChange={(e) => setNewSiteUrl(e.target.value)}
                      placeholder="https://example.substack.com"
                      className="flex-1 bg-[#0b0e14] border border-gray-700 rounded-xl px-3 py-2 text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="submit"
                      disabled={publications.length >= maxAllowed || isAddingPub || !newSiteUrl.trim()}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-800 disabled:text-gray-500 text-white text-xs font-semibold rounded-xl transition whitespace-nowrap"
                    >
                      {isAddingPub ? 'Extracting...' : '+ Add Link'}
                    </button>
                  </div>
                </form>

                {/* Edit Publication Inline Drawer */}
                {editingPub && (
                  <form
                    onSubmit={handleSaveEdit}
                    className="bg-[#12161f] border border-blue-500/40 rounded-xl p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-blue-300">Edit Publication Details</span>
                      <button
                        type="button"
                        onClick={() => setEditingPub(null)}
                        className="text-xs text-gray-400 hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] text-gray-400 mb-1">Name</label>
                        <input
                          type="text"
                          required
                          value={editingPub.name}
                          onChange={(e) => setEditingPub({ ...editingPub, name: e.target.value })}
                          className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-gray-200"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-gray-400 mb-1">RSS Feed URL</label>
                        <input
                          type="url"
                          value={editingPub.rssFeedUrl || ''}
                          onChange={(e) => setEditingPub({ ...editingPub, rssFeedUrl: e.target.value })}
                          placeholder="https://.../feed"
                          className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-gray-200"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-gray-400 mb-1">Logo Image URL</label>
                        <input
                          type="url"
                          value={editingPub.logoUrl || ''}
                          onChange={(e) => setEditingPub({ ...editingPub, logoUrl: e.target.value })}
                          className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-gray-200"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-gray-400 mb-1">X / Twitter URL</label>
                        <input
                          type="url"
                          value={editingPub.twitterUrl || ''}
                          onChange={(e) => setEditingPub({ ...editingPub, twitterUrl: e.target.value })}
                          className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-gray-200"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] text-gray-400 mb-1">Description</label>
                      <input
                        type="text"
                        value={editingPub.description || ''}
                        onChange={(e) => setEditingPub({ ...editingPub, description: e.target.value })}
                        className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-gray-200"
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg"
                      >
                        Save Changes
                      </button>
                    </div>
                  </form>
                )}

                {/* Publications List */}
                <div className="space-y-3">
                  {publications.map((pub) => (
                    <div
                      key={pub.id}
                      className="bg-[#12161f] border border-gray-800/90 rounded-xl p-3.5 flex flex-col gap-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          {pub.logoUrl ? (
                            <img
                              src={pub.logoUrl}
                              alt={pub.name}
                              className="h-10 w-10 rounded-lg object-cover bg-gray-800 border border-gray-700 shrink-0"
                            />
                          ) : (
                            <div className="h-10 w-10 rounded-lg bg-blue-600/20 border border-blue-500/30 text-blue-300 flex items-center justify-center font-bold text-sm shrink-0">
                              {pub.name[0]}
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-xs font-bold text-white">{pub.name}</h4>
                              {pub.rssFeedUrl ? (
                                <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded">
                                  RSS Ready
                                </span>
                              ) : (
                                <span className="text-[10px] bg-amber-500/10 text-amber-400 border border-amber-500/20 px-1.5 py-0.5 rounded">
                                  No RSS
                                </span>
                              )}
                            </div>
                            <a
                              href={pub.websiteUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] text-blue-400 hover:underline break-all"
                            >
                              {pub.websiteUrl}
                            </a>
                            {pub.description && (
                              <p className="text-[11px] text-gray-400 mt-1 line-clamp-2">{pub.description}</p>
                            )}
                            {/* Extracted Social Pills */}
                            <div className="flex flex-wrap gap-2 mt-1.5 text-[10px] text-gray-400">
                              {pub.twitterUrl && (
                                <a href={pub.twitterUrl} target="_blank" rel="noreferrer" className="hover:text-white">
                                  𝕏 Twitter
                                </a>
                              )}
                              {pub.linkedInUrl && (
                                <a href={pub.linkedInUrl} target="_blank" rel="noreferrer" className="hover:text-white">
                                  in LinkedIn
                                </a>
                              )}
                              {pub.youTubeUrl && (
                                <a href={pub.youTubeUrl} target="_blank" rel="noreferrer" className="hover:text-white">
                                  ▶ YouTube
                                </a>
                              )}
                              {pub.instagramUrl && (
                                <a href={pub.instagramUrl} target="_blank" rel="noreferrer" className="hover:text-white">
                                  📷 Instagram
                                </a>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditingPub(pub)}
                            className="text-[11px] text-gray-400 hover:text-white px-2 py-1 rounded hover:bg-gray-800"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePublication(pub.id, pub.name)}
                            className="text-[11px] text-red-400 hover:text-red-300 px-2 py-1 rounded hover:bg-red-950/40"
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      {/* Bottom Action Bar: Manual Import Latest + Auto-Import Toggle */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-gray-800/80">
                        <button
                          type="button"
                          disabled={pub.canPostToday === false || !pub.rssFeedUrl || importingPubId === pub.id}
                          onClick={() => handleImportLatest(pub)}
                          className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 disabled:opacity-40 transition"
                        >
                          {importingPubId === pub.id
                            ? 'Importing...'
                            : pub.canPostToday !== false
                            ? '⚡ Import Latest'
                            : 'Posted Today (24h limit)'}
                        </button>

                        <label className="flex items-center gap-2 cursor-pointer text-[11px] text-gray-300 select-none">
                          <span>Auto-Import</span>
                          <input
                            type="checkbox"
                            checked={pub.autoImportEnabled}
                            disabled={!pub.rssFeedUrl}
                            onChange={() => handleToggleAutoImport(pub)}
                            className="accent-blue-500 h-3.5 w-3.5 rounded"
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}