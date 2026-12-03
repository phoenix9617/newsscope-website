'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { NewsletterComposerModal } from '@/components/NewsletterComposerModal';
import {
  ProfilePublication,
  ImportedArticleItem,
} from '@/components/PublicationProfileModal';
import {
  ArrowLeft,
  Plus,
  Globe,
  Pencil,
  Check,
  Zap,
  Trash2,
  Newspaper,
  Loader2,
  ChevronRight,
  AlertTriangle,
  X,
  Clock,
  Layers,
} from 'lucide-react';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5115';

interface BulkAddResultItem {
  url: string;
  status: 'added' | 'skipped' | 'error' | string;
  publicationId?: string;
  name?: string;
  message: string;
}

const DAYS_OF_WEEK = [
  { key: 'Mon', label: 'Mon' },
  { key: 'Tue', label: 'Tue' },
  { key: 'Wed', label: 'Wed' },
  { key: 'Thu', label: 'Thu' },
  { key: 'Fri', label: 'Fri' },
  { key: 'Sat', label: 'Sat' },
  { key: 'Sun', label: 'Sun' },
];

function formatTime12h(hhmm?: string | null) {
  if (!hhmm) return '9:00 AM';
  const [hStr, mStr] = hhmm.split(':');
  const h = parseInt(hStr, 10);
  if (isNaN(h)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr || '00'} ${suffix}`;
}

function describeSchedule(pub: ProfilePublication) {
  if (!pub.autoImportEnabled) return 'Off';
  const timeLabel = formatTime12h(pub.autoImportTime);
  const freq = pub.autoImportFrequency || 'Daily';
  if (freq === 'Weekdays') return `Mon–Fri at ${timeLabel}`;
  if (freq === 'Weekly') {
    const days = pub.autoImportDaysOfWeek || 'Mon';
    return `${days} at ${timeLabel}`;
  }
  if (freq === 'Monthly') {
    const day = pub.autoImportDayOfMonth || 1;
    return `Day ${day} of month at ${timeLabel}`;
  }
  return `Daily at ${timeLabel}`;
}

export default function PublicationsPage() {
  const router = useRouter();
  const { user, setIsAuthModalOpen } = useAuth();
  const token = user?.token || null;
  const isPublisher = user?.accountType?.toLowerCase() === 'publisher';

  const [publications, setPublications] = useState<ProfilePublication[]>([]);
  const [articles, setArticles] = useState<ImportedArticleItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [editingPub, setEditingPub] = useState<ProfilePublication | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerTab, setComposerTab] = useState<'post' | 'manage'>('manage');
  const [statusMsg, setStatusMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  // Bulk Add Publications Modal State
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkUrlsText, setBulkUrlsText] = useState('');
  const [submittingBulk, setSubmittingBulk] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkResults, setBulkResults] = useState<BulkAddResultItem[]>([]);

  // Auto-Import Schedule Modal State
  const [schedulePub, setSchedulePub] = useState<ProfilePublication | null>(null);
  const [schedEnabled, setSchedEnabled] = useState(true);
  const [schedRssUrl, setSchedRssUrl] = useState('');
  const [schedFrequency, setSchedFrequency] = useState<'Daily' | 'Weekdays' | 'Weekly' | 'Monthly'>('Daily');
  const [schedDaysOfWeek, setSchedDaysOfWeek] = useState<string[]>(['Mon']);
  const [schedDayOfMonth, setSchedDayOfMonth] = useState<number>(1);
  const [schedTime, setSchedTime] = useState('15:00');
  const [savingSchedule, setSavingSchedule] = useState(false);

  // Remove Publication Confirmation Modal State
  const [pubToRemove, setPubToRemove] = useState<ProfilePublication | null>(null);
  const [confirmRemoveName, setConfirmRemoveName] = useState('');
  const [removingPub, setRemovingPub] = useState(false);

  const fetchAll = useCallback(async () => {
    if (!token || !isPublisher) return null;
    setLoading(true);
    setStatusMsg(null);

    try {
      const res = await fetch(`${API_BASE_URL}/api/newsletters/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const text = await res.text();
        let msg = 'Failed to load publications.';
        try {
          msg = JSON.parse(text)?.message || msg;
        } catch {}
        throw new Error(msg);
      }

      const data = await res.json();
      const loadedPubs: ProfilePublication[] = data.publications || [];
      setPublications(loadedPubs);
      setArticles(data.articles || []);
      return loadedPubs;
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not load publications.' });
      return null;
    } finally {
      setLoading(false);
    }
  }, [token, isPublisher]);

  useEffect(() => {
    if (token && isPublisher) {
      fetchAll();
    }
  }, [token, isPublisher, fetchAll]);

  const handleComposerSuccess = async (createdPayload?: any) => {
    const createdId =
      createdPayload?.id ||
      createdPayload?.publicationId ||
      createdPayload?.publication?.id;

    if (composerTab === 'manage') {
      if (createdId) {
        router.push(`/publications/view?id=${createdId}`);
        return;
      }

      const previousIds = new Set(publications.map((p) => p.id));
      const refreshed = await fetchAll();
      const newlyAdded = refreshed?.find((p) => !previousIds.has(p.id));
      if (newlyAdded?.id) {
        router.push(`/publications/view?id=${newlyAdded.id}`);
      }
      return;
    }

    await fetchAll();
  };

  const parsedBulkUrls = bulkUrlsText
    .split(/[\n,]+/)
    .map((u) => u.trim())
    .filter(Boolean);

  const openBulkModal = () => {
    setBulkError(null);
    setBulkResults([]);
    setBulkModalOpen(true);
  };

  const closeBulkModal = () => {
    if (submittingBulk) return;
    setBulkModalOpen(false);
  };

  const handleBulkAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    if (parsedBulkUrls.length === 0) {
      setBulkError('Please enter at least one newsletter website URL.');
      return;
    }

    setSubmittingBulk(true);
    setBulkError(null);
    setBulkResults([]);

    try {
      const res = await fetch(`${API_BASE_URL}/api/newsletters/publications/bulk-from-url`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ urls: parsedBulkUrls }),
      });

      const text = await res.text();
      let json: any = null;
      try {
        json = JSON.parse(text);
      } catch {}

      if (!res.ok) {
        throw new Error(json?.message || text || 'Could not bulk add publications.');
      }

      const items: BulkAddResultItem[] = Array.isArray(json?.results) ? json.results : [];
      setBulkResults(items);

      const addedItems = items.filter((r) => r.status === 'added');
      const addedCount = Number(json?.addedCount ?? addedItems.length);
      if (addedCount > 0) {
        setBulkUrlsText('');
        if (addedCount === 1 && addedItems[0]?.publicationId) {
          setBulkModalOpen(false);
          router.push(`/publications/view?id=${addedItems[0].publicationId}`);
          return;
        }
        await fetchAll();
        setStatusMsg({
          type: 'success',
          text: `Added ${addedCount} publication${addedCount === 1 ? '' : 's'}. Importing up to 10 latest issues in the background.`,
        });
      }
    } catch (err: any) {
      setBulkError(err.message || 'Bulk import failed.');
    } finally {
      setSubmittingBulk(false);
    }
  };

  const openScheduleModal = (pub: ProfilePublication, forceEnable = false) => {
    setSchedulePub(pub);
    setSchedEnabled(forceEnable ? true : pub.autoImportEnabled);
    setSchedRssUrl(pub.rssFeedUrl || '');
    const freq = (pub.autoImportFrequency as any) || 'Daily';
    setSchedFrequency(['Daily', 'Weekdays', 'Weekly', 'Monthly'].includes(freq) ? freq : 'Daily');
    setSchedDaysOfWeek(
      pub.autoImportDaysOfWeek
        ? pub.autoImportDaysOfWeek.split(',').map((d) => d.trim()).filter(Boolean)
        : ['Mon']
    );
    setSchedDayOfMonth(pub.autoImportDayOfMonth || 1);
    setSchedTime(pub.autoImportTime || '15:00');
  };

  const toggleDayOfWeek = (dayKey: string) => {
    setSchedDaysOfWeek((prev) =>
      prev.includes(dayKey)
        ? prev.length > 1
          ? prev.filter((d) => d !== dayKey)
          : prev
        : [...prev, dayKey]
    );
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !schedulePub) return;
    setSavingSchedule(true);
    setStatusMsg(null);

    const browserTimeZone =
      Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

    try {
      const res = await fetch(`${API_BASE_URL}/api/newsletters/publications/${schedulePub.id}/auto-import`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          enabled: schedEnabled,
          rssFeedUrl: schedRssUrl.trim() || null,
          frequency: schedFrequency,
          daysOfWeek: schedFrequency === 'Weekly' ? schedDaysOfWeek.join(',') : null,
          dayOfMonth: schedFrequency === 'Monthly' ? schedDayOfMonth : null,
          time: schedTime,
          timeZone: browserTimeZone,
        }),
      });

      if (!res.ok) {
        const text = await res.text();
        let msg = 'Could not save auto-import schedule.';
        try {
          msg = JSON.parse(text)?.message || msg;
        } catch {}
        throw new Error(msg);
      }

      const updated = await res.json();
      setPublications((prev) =>
        prev.map((p) =>
          p.id === schedulePub.id
            ? {
                ...p,
                rssFeedUrl: updated.rssFeedUrl ?? (schedRssUrl.trim() || null),
                autoImportEnabled: updated.autoImportEnabled,
                autoImportFrequency: updated.autoImportFrequency,
                autoImportDaysOfWeek: updated.autoImportDaysOfWeek,
                autoImportDayOfMonth: updated.autoImportDayOfMonth,
                autoImportTime: updated.autoImportTime,
                autoImportTimeZone: updated.autoImportTimeZone,
              }
            : p
        )
      );

      setSchedulePub(null);
      setStatusMsg({
        type: 'success',
        text: schedEnabled
          ? `Auto-import scheduled for ${schedulePub.name}!`
          : `Auto-import turned off for ${schedulePub.name}.`,
      });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to save auto-import schedule.' });
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleQuickToggleAutoImport = async (pub: ProfilePublication) => {
    if (!pub.autoImportEnabled) {
      openScheduleModal(pub, true);
      return;
    }

    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/newsletters/publications/${pub.id}/auto-import`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          enabled: false,
          rssFeedUrl: pub.rssFeedUrl || null,
          frequency: pub.autoImportFrequency || 'Daily',
          daysOfWeek: pub.autoImportDaysOfWeek || null,
          dayOfMonth: pub.autoImportDayOfMonth || null,
          time: pub.autoImportTime || '15:00',
          timeZone: pub.autoImportTimeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        }),
      });
      if (!res.ok) throw new Error('Could not disable auto-import.');
      setPublications((prev) =>
        prev.map((p) => (p.id === pub.id ? { ...p, autoImportEnabled: false } : p))
      );
      setStatusMsg({ type: 'success', text: `Auto-import turned off for ${pub.name}.` });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to update auto-import.' });
    }
  };

  const handleImportLatest = async (pub: ProfilePublication) => {
    if (!token) return;
    setImportingId(pub.id);
    setStatusMsg(null);

    try {
      const res = await fetch(`${API_BASE_URL}/api/newsletters/publications/${pub.id}/import-latest`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });

      const text = await res.text();
      let json: any = null;
      try {
        json = JSON.parse(text);
      } catch {}

      if (!res.ok) throw new Error(json?.message || text || 'Import failed.');

      setStatusMsg({ type: 'success', text: json?.message || `Imported latest issue from ${pub.name}!` });
      await fetchAll();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not import latest issue.' });
    } finally {
      setImportingId(null);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPub || !token) return;
    setSavingEdit(true);
    setStatusMsg(null);

    try {
      const res = await fetch(`${API_BASE_URL}/api/newsletters/publications/${editingPub.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editingPub),
      });

      if (!res.ok) throw new Error('Failed to save changes.');

      setEditingPub(null);
      setStatusMsg({ type: 'success', text: 'Publication branding & links updated!' });
      await fetchAll();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Update failed.' });
    } finally {
      setSavingEdit(false);
    }
  };

  const openRemoveModal = (pub: ProfilePublication) => {
    setPubToRemove(pub);
    setConfirmRemoveName('');
  };

  const closeRemoveModal = () => {
    if (removingPub) return;
    setPubToRemove(null);
    setConfirmRemoveName('');
  };

  const handleConfirmRemovePublication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !pubToRemove) return;
    if (confirmRemoveName.trim() !== pubToRemove.name.trim()) return;

    setRemovingPub(true);
    setStatusMsg(null);

    try {
      const res = await fetch(`${API_BASE_URL}/api/newsletters/publications/${pubToRemove.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const text = await res.text();
        let msg = 'Could not remove publication.';
        try {
          msg = JSON.parse(text)?.message || msg;
        } catch {}
        throw new Error(msg);
      }

      const removedName = pubToRemove.name;
      setPublications((prev) => prev.filter((p) => p.id !== pubToRemove.id));
      setPubToRemove(null);
      setConfirmRemoveName('');
      setStatusMsg({ type: 'success', text: `Removed "${removedName}".` });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not remove publication.' });
    } finally {
      setRemovingPub(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] bg-[#07090e] text-gray-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl border border-gray-800 bg-[#0b0e14] p-6 text-center space-y-4">
          <h1 className="text-lg font-bold text-white">Publisher Sign-In Required</h1>
          <p className="text-xs text-gray-400">
            Sign in with a registered Publisher account to view and manage publications.
          </p>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <Link
              href="/"
              className="px-4 py-2 rounded-xl bg-[#12161f] hover:bg-gray-800 border border-gray-700 text-gray-200 text-xs font-semibold transition"
            >
              Back to Home
            </Link>
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition"
            >
              Sign In
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isPublisher) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] bg-[#07090e] text-gray-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl border border-gray-800 bg-[#0b0e14] p-6 text-center space-y-4">
          <h1 className="text-lg font-bold text-white">Publisher Account Required</h1>
          <p className="text-xs text-gray-400">
            Adding and managing publications is only available to registered Publisher accounts.
          </p>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <Link
              href="/"
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isRemoveNameMatch =
    Boolean(pubToRemove) && confirmRemoveName.trim() === pubToRemove!.name.trim();

  const remainingSlots = Math.max(0, 20 - publications.length);

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#07090e] text-gray-100 py-8 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition"
            >
              <ArrowLeft size={14} />
              <span>Back to Feed</span>
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setComposerTab('post');
                setComposerOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-[#12161f] hover:bg-gray-800 border border-gray-700 text-xs font-semibold text-gray-200 transition"
            >
              Post / Import Issue
            </button>
            <button
              type="button"
              onClick={openBulkModal}
              disabled={remainingSlots === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#12161f] hover:bg-gray-800 disabled:opacity-40 border border-blue-500/40 text-xs font-semibold text-blue-300 transition"
            >
              <Layers size={14} />
              <span>Bulk Add</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setComposerTab('manage');
                setComposerOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition"
            >
              <Plus size={14} />
              <span>Add Publication ({publications.length}/20)</span>
            </button>
          </div>
        </div>

        {/* Status Alert */}
        {statusMsg && (
          <div
            className={`px-4 py-3 rounded-xl text-xs border ${
              statusMsg.type === 'error'
                ? 'bg-red-950/40 border-red-800/60 text-red-300'
                : 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-gray-400 gap-2">
            <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
            <p className="text-xs">Loading your publications...</p>
          </div>
        ) : (
          /* ALL PUBLICATIONS COLUMN VIEW */
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-xl font-bold text-white flex items-center gap-2">
                  <Newspaper size={20} className="text-blue-400" />
                  <span>My Publications ({publications.length})</span>
                </h1>
                <p className="text-xs text-gray-400 mt-0.5">
                  Select any publication to open its full community profile, socials, and imported issues.
                </p>
              </div>
            </div>

            {publications.length === 0 ? (
              <div className="rounded-2xl border border-gray-800 bg-[#0b0e14] p-10 text-center space-y-3">
                <p className="text-sm font-semibold text-white">No publications added yet</p>
                <p className="text-xs text-gray-400 max-w-md mx-auto">
                  Paste a single newsletter homepage link or use Bulk Add to add multiple newsletters at once.
                </p>
                <div className="flex items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setComposerTab('manage');
                      setComposerOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition"
                  >
                    + Add Publication
                  </button>
                  <button
                    type="button"
                    onClick={openBulkModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#12161f] hover:bg-gray-800 border border-gray-700 text-gray-200 text-xs font-semibold transition"
                  >
                    <Layers size={14} />
                    <span>Bulk Add</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                {publications.map((pub) => {
                  const pubArticleCount = articles.filter(
                    (a) => a.newsletterPublicationId === pub.id
                  ).length;

                  return (
                    <div
                      key={pub.id}
                      className="rounded-2xl border border-gray-800 bg-[#0b0e14] hover:border-gray-700 overflow-hidden shadow-lg transition"
                    >
                      {/* Publication Banner Strip -> Routes to /publications/view?id=... */}
                      <Link
                        href={`/publications/view?id=${pub.id}`}
                        className="block relative h-36 bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 border-b border-gray-800 overflow-hidden"
                      >
                        {pub.bannerUrl && (
                          <>
                            <img
                              src={pub.bannerUrl}
                              alt=""
                              aria-hidden="true"
                              className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-35 scale-110"
                            />
                            <img
                              src={pub.bannerUrl}
                              alt={pub.name}
                              className="relative w-full h-full object-contain"
                            />
                          </>
                        )}
                        <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5">
                          <span className="rounded-full bg-black/75 border border-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-gray-200 backdrop-blur-sm">
                            {pubArticleCount} {pubArticleCount === 1 ? 'Issue' : 'Issues'}
                          </span>
                        </div>
                      </Link>

                      {/* Publication Details & Actions */}
                      <div className="px-5 pb-5 pt-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-3">
                          <Link
                            href={`/publications/view?id=${pub.id}`}
                            className="flex items-center gap-3.5 group"
                          >
                            {pub.logoUrl ? (
                              <img
                                src={pub.logoUrl}
                                alt={pub.name}
                                className="-mt-11 relative z-10 h-16 w-16 rounded-2xl object-cover bg-[#12161f] border-4 border-[#0b0e14] shadow-md shrink-0"
                              />
                            ) : (
                              <div className="-mt-11 relative z-10 h-16 w-16 rounded-2xl bg-blue-600 border-4 border-[#0b0e14] text-white flex items-center justify-center text-xl font-bold shadow-md shrink-0">
                                {pub.name[0]?.toUpperCase()}
                              </div>
                            )}
                            <div>
                              <h2 className="text-base font-bold text-white group-hover:text-blue-400 transition flex items-center gap-1.5">
                                <span>{pub.name}</span>
                                <ChevronRight size={15} className="text-gray-500 group-hover:text-blue-400" />
                              </h2>
                              <span className="text-xs text-blue-400">
                                {pub.websiteUrl.replace(/^https?:\/\//, '')}
                              </span>
                            </div>
                          </Link>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <Link
                              href={`/publications/view?id=${pub.id}`}
                              className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition"
                            >
                              Open Profile
                            </Link>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingPub(editingPub?.id === pub.id ? null : { ...pub })
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#12161f] hover:bg-gray-800 border border-gray-700 text-xs font-semibold text-gray-200 transition"
                            >
                              <Pencil size={12} />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              disabled={importingId === pub.id}
                              onClick={() => handleImportLatest(pub)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-xs font-semibold text-emerald-300 transition"
                            >
                              <Zap size={13} />
                              <span>{importingId === pub.id ? 'Importing...' : 'Import Latest'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openRemoveModal(pub)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-950/40 hover:bg-rose-900/60 border border-rose-500/30 text-xs font-semibold text-rose-300 transition"
                              title="Remove Publication"
                            >
                              <Trash2 size={13} />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>

                        {pub.description && (
                          <p className="text-xs text-gray-400 line-clamp-2 mb-3">{pub.description}</p>
                        )}

                        {/* Inline Edit Branding & Links Form */}
                        {editingPub && editingPub.id === pub.id && (
                          <form
                            onSubmit={handleSaveEdit}
                            className="my-4 bg-[#12161f] border border-blue-500/40 rounded-2xl p-4 space-y-3"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-blue-300">
                                Edit Branding, Banner, Icon &amp; Socials
                              </span>
                              <button
                                type="button"
                                onClick={() => setEditingPub(null)}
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
                                  value={editingPub.name}
                                  onChange={(e) => setEditingPub({ ...editingPub, name: e.target.value })}
                                  className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] text-gray-400 mb-1">Publication Website URL</label>
                                <input
                                  type="url"
                                  required
                                  value={editingPub.websiteUrl}
                                  onChange={(e) => setEditingPub({ ...editingPub, websiteUrl: e.target.value })}
                                  className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] text-gray-400 mb-1">
                                  RSS Feed URL (Optional)
                                </label>
                                <input
                                  type="url"
                                  value={editingPub.rssFeedUrl || ''}
                                  onChange={(e) => setEditingPub({ ...editingPub, rssFeedUrl: e.target.value })}
                                  placeholder="Leave blank for free Beehiiv / Substack"
                                  className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] text-gray-400 mb-1">Icon / Logo URL</label>
                                <input
                                  type="url"
                                  value={editingPub.logoUrl || ''}
                                  onChange={(e) => setEditingPub({ ...editingPub, logoUrl: e.target.value })}
                                  className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] text-gray-400 mb-1">Cover Banner URL</label>
                                <input
                                  type="url"
                                  value={editingPub.bannerUrl || ''}
                                  onChange={(e) => setEditingPub({ ...editingPub, bannerUrl: e.target.value })}
                                  className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] text-gray-400 mb-1">X / Twitter URL</label>
                                <input
                                  type="url"
                                  value={editingPub.twitterUrl || ''}
                                  onChange={(e) => setEditingPub({ ...editingPub, twitterUrl: e.target.value })}
                                  className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] text-gray-400 mb-1">LinkedIn URL</label>
                                <input
                                  type="url"
                                  value={editingPub.linkedInUrl || ''}
                                  onChange={(e) => setEditingPub({ ...editingPub, linkedInUrl: e.target.value })}
                                  className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] text-gray-400 mb-1">YouTube URL</label>
                                <input
                                  type="url"
                                  value={editingPub.youTubeUrl || ''}
                                  onChange={(e) => setEditingPub({ ...editingPub, youTubeUrl: e.target.value })}
                                  className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                />
                              </div>
                              <div className="sm:col-span-2">
                                <label className="block text-[10px] text-gray-400 mb-1">Instagram URL</label>
                                <input
                                  type="url"
                                  value={editingPub.instagramUrl || ''}
                                  onChange={(e) => setEditingPub({ ...editingPub, instagramUrl: e.target.value })}
                                  className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="block text-[10px] text-gray-400 mb-1">Description</label>
                              <textarea
                                rows={2}
                                value={editingPub.description || ''}
                                onChange={(e) => setEditingPub({ ...editingPub, description: e.target.value })}
                                className="w-full bg-[#0b0e14] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                            </div>

                            <div className="flex justify-end">
                              <button
                                type="submit"
                                disabled={savingEdit}
                                className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg"
                              >
                                <Check size={13} />
                                <span>{savingEdit ? 'Saving...' : 'Save Changes'}</span>
                              </button>
                            </div>
                          </form>
                        )}

                        {/* Bottom Bar: Links + Auto-Import Toggle & Schedule */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-800/80 text-[11px]">
                          <div className="flex flex-wrap items-center gap-3 text-gray-400">
                            <a
                              href={pub.websiteUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:text-white inline-flex items-center gap-1"
                            >
                              <Globe size={12} /> Website
                            </a>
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

                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => openScheduleModal(pub)}
                              className="inline-flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300 hover:underline"
                            >
                              <Clock size={12} />
                              <span>{describeSchedule(pub)}</span>
                            </button>

                            <label className="flex items-center gap-2 cursor-pointer text-gray-200 select-none font-medium">
                              <span>Auto-Import</span>
                              <input
                                type="checkbox"
                                checked={pub.autoImportEnabled}
                                onChange={() => handleQuickToggleAutoImport(pub)}
                                className="accent-blue-500 h-4 w-4 rounded cursor-pointer"
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bulk Add Publications Modal */}
      {bulkModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={closeBulkModal}
        >
          <form
            onSubmit={handleBulkAddSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-gray-800 bg-[#0b0e14] p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3 pb-2 border-b border-gray-800">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-400 flex items-center justify-center shrink-0">
                  <Layers size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Bulk Add Publications</h3>
                  <p className="text-[11px] text-gray-400">
                    {remainingSlots} of 20 publication slots remaining on your account.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeBulkModal}
                disabled={submittingBulk}
                className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-gray-800 transition"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-semibold text-gray-300">
                  Newsletter Website URLs (one per line or comma-separated)
                </label>
                <span className="text-[10px] text-blue-400 font-medium">
                  {parsedBulkUrls.length} URL{parsedBulkUrls.length === 1 ? '' : 's'} detected
                </span>
              </div>
              <textarea
                rows={6}
                autoFocus
                disabled={submittingBulk}
                value={bulkUrlsText}
                onChange={(e) => setBulkUrlsText(e.target.value)}
                placeholder={'https://example1.beehiiv.com\nhttps://example2.substack.com\nhttps://atlasnews.news'}
                className="w-full rounded-xl bg-[#12161f] border border-gray-700 px-3 py-2.5 text-xs text-white focus:outline-none focus:border-blue-500"
              />
              <p className="text-[10px] text-gray-500 mt-1">
                Each added publication will automatically import up to its 10 latest issues in the background.
              </p>
            </div>

            {bulkError && (
              <div className="px-3.5 py-2.5 rounded-xl bg-red-950/40 border border-red-800/60 text-xs text-red-300">
                {bulkError}
              </div>
            )}

            {bulkResults.length > 0 && (
              <div className="space-y-1.5 max-h-48 overflow-y-auto rounded-xl bg-[#12161f] border border-gray-800 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1">
                  Bulk Add Results
                </p>
                {bulkResults.map((item, idx) => (
                  <div
                    key={`${item.url}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-lg bg-[#0b0e14] border border-gray-800/80 px-3 py-2 text-xs"
                  >
                    <span className="truncate text-gray-200 max-w-[50%]" title={item.url}>
                      {item.name || item.url}
                    </span>
                    <span
                      className={`text-[11px] font-medium text-right ${
                        item.status === 'added'
                          ? 'text-emerald-400'
                          : item.status === 'skipped'
                          ? 'text-amber-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {item.message}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-800">
              <button
                type="button"
                onClick={closeBulkModal}
                disabled={submittingBulk}
                className="px-3.5 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-xs font-semibold text-gray-200 transition"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={submittingBulk || parsedBulkUrls.length === 0 || remainingSlots === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-white transition"
              >
                {submittingBulk && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>
                  {submittingBulk
                    ? 'Adding...'
                    : `Add ${parsedBulkUrls.length > 0 ? parsedBulkUrls.length : ''} Publication${
                        parsedBulkUrls.length === 1 ? '' : 's'
                      }`}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Auto-Import Schedule Modal */}
      {schedulePub && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => !savingSchedule && setSchedulePub(null)}
        >
          <form
            onSubmit={handleSaveSchedule}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-gray-800 bg-[#0b0e14] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-2 border-b border-gray-800">
              <div className="flex items-center gap-2">
                <Clock size={16} className="text-blue-400" />
                <h3 className="text-sm font-bold text-white">Auto-Import Schedule</h3>
              </div>
              <button
                type="button"
                onClick={() => setSchedulePub(null)}
                className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-gray-800"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[#12161f] border border-gray-800 px-3.5 py-2.5">
              <div>
                <p className="text-xs font-semibold text-white">Enable Auto-Import</p>
                <p className="text-[11px] text-gray-400">
                  Automatically pull the newest issue for {schedulePub.name}
                </p>
              </div>
              <input
                type="checkbox"
                checked={schedEnabled}
                onChange={(e) => setSchedEnabled(e.target.checked)}
                className="accent-blue-500 h-4 w-4 rounded cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-gray-300 mb-1">
                RSS Feed URL <span className="text-gray-500 font-normal">(Optional — auto-scans site if blank)</span>
              </label>
              <input
                type="url"
                value={schedRssUrl}
                onChange={(e) => setSchedRssUrl(e.target.value)}
                placeholder="Leave blank for free Beehiiv / Substack sites"
                className="w-full rounded-xl bg-[#12161f] border border-gray-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-gray-300 mb-1.5">
                Import Schedule
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'Daily', label: 'Every Day' },
                  { id: 'Weekdays', label: 'Monday – Friday' },
                  { id: 'Weekly', label: 'Specific Days' },
                  { id: 'Monthly', label: 'Day of Month' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSchedFrequency(opt.id as any)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition text-left ${
                      schedFrequency === opt.id
                        ? 'border-blue-500 bg-blue-600/20 text-white'
                        : 'border-gray-800 bg-[#12161f] text-gray-400 hover:text-gray-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {schedFrequency === 'Weekly' && (
              <div>
                <label className="block text-[11px] font-semibold text-gray-300 mb-1.5">
                  Select Day(s) of the Week
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {DAYS_OF_WEEK.map((d) => {
                    const active = schedDaysOfWeek.includes(d.key);
                    return (
                      <button
                        key={d.key}
                        type="button"
                        onClick={() => toggleDayOfWeek(d.key)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                          active
                            ? 'bg-blue-600 border-blue-500 text-white'
                            : 'bg-[#12161f] border-gray-800 text-gray-400 hover:text-white'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {schedFrequency === 'Monthly' && (
              <div>
                <label className="block text-[11px] font-semibold text-gray-300 mb-1">
                  Day of the Month (1 – 31)
                </label>
                <select
                  value={schedDayOfMonth}
                  onChange={(e) => setSchedDayOfMonth(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#12161f] border border-gray-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
                >
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                    <option key={day} value={day}>
                      Day {day} of every month
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-gray-300 mb-1">
                Time to Import (Your Local Time)
              </label>
              <input
                type="time"
                required
                value={schedTime}
                onChange={(e) => setSchedTime(e.target.value)}
                className="w-full rounded-xl bg-[#12161f] border border-gray-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
              />
              <p className="text-[10px] text-gray-500 mt-1">
                Tip: If your newsletter goes out at 2:00 PM, set auto-import for 3:00 PM so your site has time to publish the new issue.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-800">
              <button
                type="button"
                onClick={() => setSchedulePub(null)}
                className="px-3.5 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-xs font-semibold text-gray-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingSchedule}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
              >
                {savingSchedule && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Save Schedule</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Type-to-Confirm Remove Publication Modal */}
      {pubToRemove && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={closeRemoveModal}
        >
          <form
            onSubmit={handleConfirmRemovePublication}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-rose-500/30 bg-[#0b0e14] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Remove Publication</h3>
                  <p className="text-[11px] text-gray-400">This action cannot be undone.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeRemoveModal}
                className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-gray-800 transition"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs text-gray-300 leading-relaxed">
              Are you sure you want to remove{' '}
              <span className="font-bold text-white">{pubToRemove.name}</span> publication?
            </p>

            <div>
              <label className="block text-[11px] text-gray-400 mb-1.5">
                Type <span className="font-semibold text-white">{pubToRemove.name}</span> to confirm:
              </label>
              <input
                type="text"
                autoFocus
                value={confirmRemoveName}
                onChange={(e) => setConfirmRemoveName(e.target.value)}
                placeholder={pubToRemove.name}
                className="w-full rounded-xl bg-[#12161f] border border-gray-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeRemoveModal}
                disabled={removingPub}
                className="px-3.5 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-xs font-semibold text-gray-200 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isRemoveNameMatch || removingPub}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-white transition"
              >
                {removingPub && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Yes</span>
              </button>
            </div>
          </form>
        </div>
      )}

      <NewsletterComposerModal
        isOpen={composerOpen}
        initialTab={composerTab}
        apiBaseUrl={API_BASE_URL}
        onClose={() => setComposerOpen(false)}
        onArticleCreated={handleComposerSuccess}
      />
    </div>
  );
}