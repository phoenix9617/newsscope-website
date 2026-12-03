'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import SettingsModal from './SettingsModal';
import {
  Search,
  Settings,
  LogOut,
  ChevronDown,
  Mail,
  X,
  ExternalLink,
  Shield,
  Trash2,
  FileText,
  Menu,
  User as UserIcon,
  Newspaper,
  Home,
} from 'lucide-react';

interface NavbarProps {
  onOpenMobileMenu?: () => void;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
}

export default function Navbar({
  onOpenMobileMenu,
  searchQuery,
  onSearchChange,
}: NavbarProps) {
  const router = useRouter();
  const { user, logout, setIsAuthModalOpen } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const isPublisher = user?.accountType?.toLowerCase() === 'publisher';

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleGoHome = (e: React.MouseEvent) => {
    e.preventDefault();
    setDropdownOpen(false);
    onSearchChange?.('');
    router.push('/');
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-zinc-800 bg-zinc-950/90 backdrop-blur-md pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 h-14 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Mobile Menu Button + Brand Logo */}
          <div className="flex items-center gap-2 shrink-0">
            {onOpenMobileMenu && (
              <button
                type="button"
                onClick={onOpenMobileMenu}
                aria-label="Open Feeds and Categories"
                className="lg:hidden p-2 -ml-1 rounded-xl text-zinc-300 hover:text-white hover:bg-zinc-900 border border-zinc-800/80 transition"
              >
                <Menu size={18} />
              </button>
            )}

            <Link
              href="/"
              onClick={handleGoHome}
              className="flex items-center gap-2 cursor-pointer"
            >
              <div className="h-9 w-9 rounded-xl overflow-hidden flex items-center justify-center shrink-0 shadow-lg shadow-blue-500/25 bg-[#081226] border border-blue-500/30">
                <svg viewBox="0 0 100 100" className="w-full h-full p-1" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <linearGradient id="blueGlow" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#38bdf8" />
                      <stop offset="100%" stopColor="#1d4ed8" />
                    </linearGradient>
                    <linearGradient id="innerDisk" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#1e293b" />
                      <stop offset="100%" stopColor="#0f172a" />
                    </linearGradient>
                  </defs>
                  <circle cx="48" cy="48" r="38" stroke="url(#blueGlow)" strokeWidth="6" strokeLinecap="round" />
                  <path d="M 52 14 C 70 20 84 36 84 54 C 84 66 78 74 72 80" stroke="#38bdf8" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
                  <path d="M 58 20 C 74 26 88 40 88 56" stroke="#67e8f9" strokeWidth="3" strokeLinecap="round" opacity="0.4" />
                  <circle cx="48" cy="48" r="24" fill="url(#innerDisk)" stroke="#38bdf8" strokeWidth="2.5" />
                  <text x="48" y="56" textAnchor="middle" fill="#60a5fa" fontSize="22" fontWeight="900" fontFamily="sans-serif">N</text>
                  <path d="M 57 39 Q 59 44 64 45 Q 59 46 57 51 Q 55 46 50 45 Q 55 44 57 39 Z" fill="#93c5fd" />
                  <line x1="72" y1="72" x2="88" y2="88" stroke="#38bdf8" strokeWidth="7" strokeLinecap="round" />
                </svg>
              </div>
              <span className="font-extrabold tracking-tight text-base text-white">
                News<span className="text-blue-500">Scope</span>
              </span>
            </Link>
          </div>

          {/* Desktop Search Bar */}
          <div className="hidden md:block flex-1 max-w-xl">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 text-zinc-500" size={16} />
              <input
                type="text"
                value={searchQuery ?? ''}
                onChange={(e) => onSearchChange?.(e.target.value)}
                placeholder="Search news, topics, or sources..."
                className="w-full rounded-full bg-zinc-900 border border-zinc-800 pl-9 pr-4 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-blue-500 transition"
              />
            </div>
          </div>

          {/* Right Area: Status & User Menu */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-medium text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Live
            </div>

            {user ? (
              <div className="relative" ref={dropdownRef}>
                {/* User Trigger Button */}
                <button
                  onClick={() => setDropdownOpen((prev) => !prev)}
                  className="flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-full pl-2 pr-2.5 sm:pr-3 py-1 text-xs text-zinc-200 transition focus:outline-none"
                >
                  <div className="h-6 w-6 rounded-full bg-blue-600/30 border border-blue-500/40 flex items-center justify-center text-blue-400 font-bold uppercase text-[11px]">
                    {user.username.charAt(0)}
                  </div>
                  <span className="font-medium max-w-[85px] sm:max-w-[110px] truncate">
                    {user.username}
                  </span>
                  <ChevronDown
                    size={13}
                    className={`text-zinc-400 transition-transform ${
                      dropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {/* Dropdown Menu */}
                {dropdownOpen && (
                  <div className="absolute right-0 mt-2 w-64 rounded-xl bg-zinc-900 border border-zinc-800 shadow-2xl py-1 text-xs z-50 animate-in fade-in zoom-in-95 duration-100">
                    <div className="px-3 py-2 border-b border-zinc-800/80">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] uppercase font-semibold text-zinc-500">Signed in as</p>
                        {isPublisher && (
                          <span className="rounded-full bg-blue-500/15 border border-blue-500/30 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-blue-300">
                            Publisher
                          </span>
                        )}
                      </div>
                      <p className="font-semibold text-white truncate">{user.username}</p>
                      <p className="text-[11px] text-zinc-400 truncate">{user.email}</p>
                    </div>

                    <div className="py-1">
                      {/* Home / News Feed */}
                      <Link
                        href="/"
                        onClick={handleGoHome}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-zinc-200 hover:bg-zinc-800/60 hover:text-white transition font-medium"
                      >
                        <Home size={15} className="text-blue-400" />
                        <span>Home Feed</span>
                      </Link>

                      {/* Personal Profile Page */}
                      <Link
                        href="/profile"
                        onClick={() => setDropdownOpen(false)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-zinc-200 hover:bg-zinc-800/60 hover:text-white transition font-medium"
                      >
                        <UserIcon size={15} className="text-blue-400" />
                        <span>Profile</span>
                      </Link>

                      {/* Publications Page (for Publisher accounts) */}
                      {isPublisher && (
                        <Link
                          href="/publications"
                          onClick={() => setDropdownOpen(false)}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-blue-300 hover:bg-zinc-800/60 hover:text-white transition font-medium"
                        >
                          <Newspaper size={15} className="text-blue-400" />
                          <span>Publications</span>
                        </Link>
                      )}

                      {/* In-App Settings */}
                      <button
                        onClick={() => {
                          setDropdownOpen(false);
                          setIsSettingsOpen(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-zinc-300 hover:bg-zinc-800/60 hover:text-white transition"
                      >
                        <Settings size={15} className="text-zinc-400" />
                        <span>Settings</span>
                      </button>

                      {/* Contact & Support */}
                      <button
                        onClick={() => {
                          setDropdownOpen(false);
                          setIsContactOpen(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-blue-400 hover:bg-zinc-800/60 hover:text-blue-300 transition"
                      >
                        <Mail size={15} className="text-blue-400" />
                        <span>Contact & Support</span>
                      </button>

                      <hr className="border-zinc-800 my-1" />

                      {/* Compliance & Policy Links */}
                      <div className="px-3 py-1 text-[10px] uppercase font-semibold text-zinc-500 tracking-wider">
                        Compliance & Safety
                      </div>

                      <a
                        href="https://newsscope.services/privacy.html"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full flex items-center justify-between px-3 py-2 text-zinc-300 hover:bg-zinc-800/60 hover:text-white transition"
                      >
                        <div className="flex items-center gap-2.5">
                          <Shield size={15} className="text-zinc-400" />
                          <span>Privacy Policy</span>
                        </div>
                        <ExternalLink size={12} className="text-zinc-500" />
                      </a>

                      <a
                        href="https://newsscope.services/deletion.html"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full flex items-center justify-between px-3 py-2 text-rose-400/90 hover:bg-zinc-800/60 hover:text-rose-300 transition"
                      >
                        <div className="flex items-center gap-2.5">
                          <Trash2 size={15} className="text-rose-400/80" />
                          <span>Delete Account & Data</span>
                        </div>
                        <ExternalLink size={12} className="text-zinc-500" />
                      </a>

                      <a
                        href="https://newsscope.services/moderation.html"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full flex items-center justify-between px-3 py-2 text-zinc-300 hover:bg-zinc-800/60 hover:text-white transition"
                      >
                        <div className="flex items-center gap-2.5">
                          <FileText size={15} className="text-zinc-400" />
                          <span>Moderation Guidelines</span>
                        </div>
                        <ExternalLink size={12} className="text-zinc-500" />
                      </a>

                      <hr className="border-zinc-800 my-1" />

                      {/* Sign Out */}
                      <button
                        onClick={() => {
                          logout();
                          setDropdownOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-zinc-400 hover:bg-zinc-800/60 hover:text-white transition"
                      >
                        <LogOut size={15} className="text-zinc-400" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={() => setIsAuthModalOpen(true)}
                className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-3.5 sm:px-4 py-1.5 rounded-lg transition shadow-md shadow-blue-600/20"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />

      {isContactOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setIsContactOpen(false)}
        >
          <div
            className="w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-2xl p-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800 mb-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Mail size={16} className="text-blue-400" />
                <span>Contact & Editorial Transparency</span>
              </h3>
              <button
                onClick={() => setIsContactOpen(false)}
                className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-zinc-800 transition text-xs"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4 text-xs text-zinc-300">
              <div className="bg-zinc-900/80 p-3.5 rounded-xl border border-zinc-800 space-y-2.5">
                <div className="flex justify-between items-center">
                  <span className="text-zinc-500 font-medium">Developer / Entity</span>
                  <span className="font-semibold text-white">New Reach Venture</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-zinc-500 font-medium">Application</span>
                  <span className="font-semibold text-white">NewsScope</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-zinc-500 font-medium">Official Contact Email</span>
                  <a
                    href="mailto:support@newsscope.services"
                    className="text-blue-400 font-mono underline hover:text-blue-300"
                  >
                    support@newsscope.services
                  </a>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-zinc-500 font-medium">Website</span>
                  <a
                    href="https://newsscope.services"
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-400 inline-flex items-center gap-1 hover:underline"
                  >
                    newsscope.services
                    <ExternalLink size={12} />
                  </a>
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-white mb-1">Publisher Attribution & Corrections</h4>
                <p className="text-zinc-400 leading-relaxed text-[11px]">
                  NewsScope indexes and analyzes stories from reputable global outlets. Original copyrights belong to the respective authors and publishers. For attribution requests, content corrections, or publisher exclusions, email us at <span className="text-zinc-200">support@newsscope.services</span>.
                </p>
              </div>

              <div className="pt-3 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <a
                  href="https://newsscope.services/privacy.html"
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-400 hover:underline flex items-center gap-1"
                >
                  Privacy Policy <ExternalLink size={10} />
                </a>
                <a
                  href="https://newsscope.services/deletion.html"
                  target="_blank"
                  rel="noreferrer"
                  className="text-rose-400 hover:underline flex items-center gap-1"
                >
                  Account Deletion <ExternalLink size={10} />
                </a>
                <a
                  href="https://newsscope.services/moderation.html"
                  target="_blank"
                  rel="noreferrer"
                  className="text-zinc-400 hover:underline flex items-center gap-1"
                >
                  Moderation <ExternalLink size={10} />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}