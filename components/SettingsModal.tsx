'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  X,
  Sliders,
  Eye,
  Shield,
  User as UserIcon,
  Trash2,
  AlertTriangle,
  Check,
} from 'lucide-react';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5115';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export interface UserPreferences {
  defaultFeed: 'trending' | 'ai-scored' | 'new';
  hideOpinions: boolean;
  minTrustScore: number;
  cardDensity: 'comfortable' | 'compact';
  openLinksInNewTab: boolean;
  collapseLowScoreComments: boolean;
  mutedKeywords: string[];
}

const DEFAULT_PREFERENCES: UserPreferences = {
  defaultFeed: 'trending',
  hideOpinions: false,
  minTrustScore: 0,
  cardDensity: 'comfortable',
  openLinksInNewTab: true,
  collapseLowScoreComments: true,
  mutedKeywords: [],
};

export default function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<'feed' | 'display' | 'community' | 'account'>('feed');
  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [keywordInput, setKeywordInput] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [saveToast, setSaveToast] = useState(false);

  // Load saved preferences on mount
  useEffect(() => {
    const saved = localStorage.getItem('newsscope_user_preferences');
    if (saved) {
      try {
        setPrefs(JSON.parse(saved));
      } catch {
        // fallback to default
      }
    }
  }, []);

  const updatePreference = <K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) => {
    const updated = { ...prefs, [key]: value };
    setPrefs(updated);
    localStorage.setItem('newsscope_user_preferences', JSON.stringify(updated));
    showSavedNotification();
  };

  const showSavedNotification = () => {
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 1800);
  };

  const handleAddKeyword = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = keywordInput.trim().toLowerCase();
    if (trimmed && !prefs.mutedKeywords.includes(trimmed)) {
      const updated = [...prefs.mutedKeywords, trimmed];
      updatePreference('mutedKeywords', updated);
      setKeywordInput('');
    }
  };

  const handleRemoveKeyword = (word: string) => {
    const updated = prefs.mutedKeywords.filter((k) => k !== word);
    updatePreference('mutedKeywords', updated);
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    setIsDeleting(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/account`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      });

      if (res.ok) {
        logout();
        onClose();
        alert('Your account, personal data, and comments have been deleted.');
      } else {
        alert('Failed to delete account. Please try again.');
      }
    } catch {
      alert('Network error while requesting account deletion.');
    } finally {
      setIsDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="relative flex flex-col md:flex-row w-full max-w-2xl h-[580px] rounded-2xl border border-zinc-800 bg-[#0b0e14] shadow-2xl overflow-hidden text-xs">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute right-3.5 top-3.5 z-10 rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white transition"
        >
          <X size={16} />
        </button>

        {/* Saved Toast */}
        {saveToast && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-3 py-1 text-[11px] font-medium text-emerald-400 backdrop-blur-md">
            <Check size={12} />
            Preferences Saved
          </div>
        )}

        {/* Left Tabs Sidebar */}
        <div className="w-full md:w-48 bg-zinc-950/80 border-b md:border-b-0 md:border-r border-zinc-800/80 p-3 flex flex-row md:flex-col gap-1 shrink-0">
          <div className="hidden md:block px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            NewsScope Settings
          </div>

          <button
            onClick={() => setActiveTab('feed')}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg font-medium transition ${
              activeTab === 'feed'
                ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
                : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
            }`}
          >
            <Sliders size={14} />
            Feed Curation
          </button>

          <button
            onClick={() => setActiveTab('display')}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg font-medium transition ${
              activeTab === 'display'
                ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
                : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
            }`}
          >
            <Eye size={14} />
            Reading & Display
          </button>

          <button
            onClick={() => setActiveTab('community')}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg font-medium transition ${
              activeTab === 'community'
                ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
                : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
            }`}
          >
            <Shield size={14} />
            Community
          </button>

          <button
            onClick={() => setActiveTab('account')}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg font-medium transition md:mt-auto ${
              activeTab === 'account'
                ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
                : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
            }`}
          >
            <UserIcon size={14} />
            Account & Privacy
          </button>
        </div>

        {/* Right Content Panel */}
        <div className="flex-1 p-5 overflow-y-auto space-y-6">
          {/* TAB 1: FEED CURATION */}
          {activeTab === 'feed' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-white mb-1">Feed Curation</h3>
                <p className="text-[11px] text-zinc-400">Control how news stories are ranked and filtered.</p>
              </div>

              {/* Default Feed */}
              <div className="space-y-2">
                <label className="text-zinc-300 font-medium">Default Starting Feed</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['trending', 'ai-scored', 'new'] as const).map((feed) => (
                    <button
                      key={feed}
                      onClick={() => updatePreference('defaultFeed', feed)}
                      className={`py-1.5 px-2 rounded-lg border text-center font-medium capitalize transition ${
                        prefs.defaultFeed === feed
                          ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:bg-zinc-800'
                      }`}
                    >
                      {feed === 'ai-scored' ? '✨ AI Scored' : feed}
                    </button>
                  ))}
                </div>
              </div>

              {/* Hide Opinions Toggle */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/60 border border-zinc-800/80">
                <div>
                  <p className="font-medium text-zinc-200">Hide Opinion & Editorial Pieces</p>
                  <p className="text-[11px] text-zinc-400">Only show direct factual reporting in your feeds.</p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.hideOpinions}
                  onChange={(e) => updatePreference('hideOpinions', e.target.checked)}
                  className="h-4 w-4 rounded bg-zinc-800 border-zinc-700 text-blue-600 focus:ring-0 cursor-pointer"
                />
              </div>

              {/* Minimum Credibility Slider */}
              <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800/80 space-y-2">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-medium text-zinc-200">Minimum Credibility Score</p>
                    <p className="text-[11px] text-zinc-400">Filter out low-scoring or unverified reports.</p>
                  </div>
                  <span className="font-bold text-blue-400 text-xs">{prefs.minTrustScore}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="85"
                  step="5"
                  value={prefs.minTrustScore}
                  onChange={(e) => updatePreference('minTrustScore', Number(e.target.value))}
                  className="w-full accent-blue-600 bg-zinc-800 rounded-lg cursor-pointer"
                />
              </div>

              {/* Muted Keywords */}
              <div className="space-y-2">
                <label className="text-zinc-300 font-medium">Muted Headline Keywords</label>
                <form onSubmit={handleAddKeyword} className="flex gap-2">
                  <input
                    type="text"
                    value={keywordInput}
                    onChange={(e) => setKeywordInput(e.target.value)}
                    placeholder="e.g. gossip, election, trade"
                    className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-white placeholder-zinc-500 focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium transition"
                  >
                    Add
                  </button>
                </form>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {prefs.mutedKeywords.map((word) => (
                    <span
                      key={word}
                      className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-full px-2.5 py-0.5 text-[11px] text-zinc-300"
                    >
                      {word}
                      <button
                        onClick={() => handleRemoveKeyword(word)}
                        className="text-zinc-500 hover:text-white"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                  {prefs.mutedKeywords.length === 0 && (
                    <p className="text-[11px] text-zinc-500 italic">No muted keywords configured.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: READING & DISPLAY */}
          {activeTab === 'display' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-white mb-1">Reading & Display</h3>
                <p className="text-[11px] text-zinc-400">Tailor the visual density and link behaviors.</p>
              </div>

              {/* Card Density */}
              <div className="space-y-2">
                <label className="text-zinc-300 font-medium">Article Card Density</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['comfortable', 'compact'] as const).map((density) => (
                    <button
                      key={density}
                      onClick={() => updatePreference('cardDensity', density)}
                      className={`py-2 px-3 rounded-lg border text-left capitalize transition ${
                        prefs.cardDensity === density
                          ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:bg-zinc-800'
                      }`}
                    >
                      <span className="block font-semibold">{density}</span>
                      <span className="text-[10px] text-zinc-500 block">
                        {density === 'comfortable' ? 'Full preview & thumbnails' : 'Slim view for rapid scanning'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Link Target */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/60 border border-zinc-800/80">
                <div>
                  <p className="font-medium text-zinc-200">Open Original Sources in New Window</p>
                  <p className="text-[11px] text-zinc-400">Keep NewsScope open in the background.</p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.openLinksInNewTab}
                  onChange={(e) => updatePreference('openLinksInNewTab', e.target.checked)}
                  className="h-4 w-4 rounded bg-zinc-800 border-zinc-700 text-blue-600 focus:ring-0 cursor-pointer"
                />
              </div>
            </div>
          )}

          {/* TAB 3: COMMUNITY & MODERATION */}
          {activeTab === 'community' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-white mb-1">Community & Discussion</h3>
                <p className="text-[11px] text-zinc-400">Moderate comment threads and user contributions.</p>
              </div>

              {/* Collapse Low-Scored Comments */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/60 border border-zinc-800/80">
                <div>
                  <p className="font-medium text-zinc-200">Collapse Downvoted Comments</p>
                  <p className="text-[11px] text-zinc-400">Automatically minimize negative-karma comments.</p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.collapseLowScoreComments}
                  onChange={(e) => updatePreference('collapseLowScoreComments', e.target.checked)}
                  className="h-4 w-4 rounded bg-zinc-800 border-zinc-700 text-blue-600 focus:ring-0 cursor-pointer"
                />
              </div>

              {/* Google Play UGC Policy Note */}
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
                <p className="font-semibold text-zinc-300">Reporting & Blocking</p>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  You can flag any comment by clicking the &quot;Report&quot; button directly on the post. Flagged comments are queued immediately for moderation review under our User-Generated Content safety standards.
                </p>
              </div>
            </div>
          )}

          {/* TAB 4: ACCOUNT & PRIVACY */}
          {activeTab === 'account' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-white mb-1">Account & Privacy</h3>
                <p className="text-[11px] text-zinc-400">Manage your profile or permanently wipe your account.</p>
              </div>

              {user ? (
                <>
                  <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800/80 space-y-2">
                    <div className="flex justify-between items-center py-1 border-b border-zinc-800/60">
                      <span className="text-zinc-500">Username</span>
                      <span className="text-zinc-200 font-semibold">{user.username}</span>
                    </div>
                    <div className="flex justify-between items-center py-1">
                      <span className="text-zinc-500">Email Address</span>
                      <span className="text-zinc-200 font-semibold">{user.email}</span>
                    </div>
                  </div>

                  {/* Google Play Required Deletion Section */}
                  <div className="rounded-xl border border-red-500/30 bg-red-950/20 p-4 space-y-3">
                    <div className="flex items-center gap-2 text-red-400 font-semibold">
                      <AlertTriangle size={15} />
                      <span>Danger Zone: Account Deletion</span>
                    </div>

                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                      In compliance with Google Play Developer policies, you may permanently purge your account. This will immediately erase your profile credentials, comment history, and voting records.
                    </p>

                    {!showDeleteConfirm ? (
                      <button
                        onClick={() => setShowDeleteConfirm(true)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600/20 text-red-400 border border-red-500/30 hover:bg-red-600/30 font-semibold transition"
                      >
                        <Trash2 size={13} />
                        Delete Account & Erase Data
                      </button>
                    ) : (
                      <div className="space-y-2 pt-2 border-t border-red-500/20">
                        <p className="text-[11px] font-bold text-red-300">
                          Are you sure? This action cannot be reversed.
                        </p>
                        <div className="flex gap-2">
                          <button
                            onClick={handleDeleteAccount}
                            disabled={isDeleting}
                            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold transition disabled:opacity-50"
                          >
                            {isDeleting ? 'Deleting...' : 'Yes, Delete Permanently'}
                          </button>
                          <button
                            onClick={() => setShowDeleteConfirm(false)}
                            className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-semibold transition"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="text-center py-12 text-zinc-500">
                  You are not currently signed in.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}