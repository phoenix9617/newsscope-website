'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import {
  User as UserIcon,
  Mail,
  ShieldCheck,
  Newspaper,
  Calendar,
  ArrowLeft,
  ExternalLink,
  Loader2,
} from 'lucide-react';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5115';

export default function ProfilePage() {
  const { user, setIsAuthModalOpen } = useAuth();
  const [pubStats, setPubStats] = useState<{ publicationsCount: number; articlesCount: number } | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  const isPublisher = user?.accountType?.toLowerCase() === 'publisher';

  useEffect(() => {
    if (!user?.token || !isPublisher) return;

    let cancelled = false;
    async function loadPublisherStats() {
      setLoadingStats(true);
      try {
        const res = await fetch(`${API_BASE_URL}/api/newsletters/profile`, {
          headers: { Authorization: `Bearer ${user!.token}` },
        });
        if (res.ok && !cancelled) {
          const data = await res.json();
          setPubStats({
            publicationsCount: (data.publications || []).length,
            articlesCount: (data.articles || []).length,
          });
        }
      } catch {
      } finally {
        if (!cancelled) setLoadingStats(false);
      }
    }

    loadPublisherStats();
    return () => {
      cancelled = true;
    };
  }, [user, isPublisher]);

  if (!user) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] bg-[#07090e] text-gray-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl border border-gray-800 bg-[#0b0e14] p-6 text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-full bg-blue-600/20 border border-blue-500/30 text-blue-400 flex items-center justify-center">
            <UserIcon size={22} />
          </div>
          <h1 className="text-lg font-bold text-white">Sign in to view your Profile</h1>
          <p className="text-xs text-gray-400">
            Access your personal account details, role status, and publication management tools.
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            <Link
              href="/"
              className="px-4 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-semibold transition"
            >
              Back to Feed
            </Link>
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition"
            >
              Sign In / Create Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#07090e] text-gray-100 py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Top Back Link */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition"
          >
            <ArrowLeft size={14} />
            <span>Back to News Feed</span>
          </Link>

          {isPublisher && (
            <Link
              href="/publications"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-1.5 text-xs font-semibold text-white transition"
            >
              <Newspaper size={14} />
              <span>Manage Publications</span>
            </Link>
          )}
        </div>

        {/* Profile Header Card */}
        <div className="rounded-2xl border border-gray-800 bg-[#0b0e14] overflow-hidden shadow-xl">
          <div className="h-28 bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 border-b border-gray-800/80" />

          <div className="px-6 pb-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10">
              <div className="flex items-end gap-4">
                <div className="h-20 w-20 rounded-2xl bg-blue-600 border-4 border-[#0b0e14] text-white flex items-center justify-center text-3xl font-extrabold uppercase shadow-lg">
                  {user.username.charAt(0)}
                </div>
                <div className="pb-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-xl font-bold text-white">{user.username}</h1>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                        isPublisher
                          ? 'bg-blue-500/15 border-blue-500/30 text-blue-300'
                          : 'bg-zinc-800 border-zinc-700 text-zinc-300'
                      }`}
                    >
                      {isPublisher ? 'Publisher Account' : 'Reader Account'}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5">{user.email}</p>
                </div>
              </div>
            </div>

            {/* Account Details Grid */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#12161f] border border-gray-800/80 p-3.5 flex items-center gap-3">
                <UserIcon size={16} className="text-blue-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">
                    {isPublisher ? 'Primary Publication / Display Name' : 'Username'}
                  </p>
                  <p className="text-xs font-semibold text-white truncate">{user.username}</p>
                </div>
              </div>

              <div className="rounded-xl bg-[#12161f] border border-gray-800/80 p-3.5 flex items-center gap-3">
                <Mail size={16} className="text-blue-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">
                    Email Address
                  </p>
                  <p className="text-xs font-semibold text-white truncate">{user.email}</p>
                </div>
              </div>

              <div className="rounded-xl bg-[#12161f] border border-gray-800/80 p-3.5 flex items-center gap-3">
                <ShieldCheck size={16} className="text-emerald-400 shrink-0" />
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">
                    Account Role
                  </p>
                  <p className="text-xs font-semibold text-white">
                    {isPublisher
                      ? 'Publisher (Can publish & auto-import newsletters)'
                      : 'Reader (Vote, comment & follow)'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#12161f] border border-gray-800/80 p-3.5 flex items-center gap-3">
                <Calendar size={16} className="text-purple-400 shrink-0" />
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">
                    Account Status
                  </p>
                  <p className="text-xs font-semibold text-emerald-400">Active &amp; Verified</p>
                </div>
              </div>
            </div>

            {/* Publisher Portfolio (Only shown for Publisher accounts) */}
            {isPublisher ? (
              <div className="mt-6 rounded-xl bg-[#12161f] border border-gray-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Newspaper size={14} className="text-blue-400" />
                    <span>Publisher Portfolio</span>
                  </h3>
                  {loadingStats ? (
                    <p className="text-xs text-gray-400 mt-1 flex items-center gap-1.5">
                      <Loader2 size={12} className="animate-spin" /> Loading publication stats...
                    </p>
                  ) : (
                    <p className="text-xs text-gray-400 mt-1">
                      Managing{' '}
                      <span className="text-white font-semibold">
                        {pubStats?.publicationsCount ?? 0}
                      </span>{' '}
                      publication(s) with{' '}
                      <span className="text-white font-semibold">
                        {pubStats?.articlesCount ?? 0}
                      </span>{' '}
                      imported/published issue(s).
                    </p>
                  )}
                </div>

                <Link
                  href="/publications"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-semibold text-white transition shrink-0"
                >
                  <span>View All Publications</span>
                  <ExternalLink size={12} />
                </Link>
              </div>
            ) : (
              <div className="mt-6 rounded-xl bg-[#12161f] border border-gray-800/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-gray-400">
                  Want to publish a newsletter on NewsScope? Create a separate <span className="text-gray-200 font-semibold">Publisher Account</span> during sign-up.
                </p>
                <Link
                  href="/"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gray-800 hover:bg-gray-700 px-3.5 py-2 text-xs font-semibold text-gray-200 transition shrink-0"
                >
                  <ArrowLeft size={12} />
                  <span>Back to Home</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}