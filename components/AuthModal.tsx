'use client';

import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { X, Lock, Mail, User as UserIcon, Newspaper, Loader2 } from 'lucide-react';
import { Capacitor, CapacitorHttp } from '@capacitor/core';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5115';

export default function AuthModal() {
  const { isAuthModalOpen, setIsAuthModalOpen, login } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [accountType, setAccountType] = useState<'Reader' | 'Publisher'>('Reader');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isAuthModalOpen) return null;

  const isPublisher = accountType === 'Publisher';

  const resetForm = () => {
    setUsername('');
    setIdentifier('');
    setPassword('');
    setAccountType('Reader');
    setError('');
    setLoading(false);
  };

  const handleClose = () => {
    resetForm();
    setIsAuthModalOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(false);

    const cleanUsername = username.trim();
    const cleanIdentifier = identifier.trim();
    const cleanPassword = password.trim();

    if (isRegister && (!cleanUsername || cleanUsername.length < 3)) {
      setError(
        isPublisher
          ? 'Publication name must be at least 3 characters.'
          : 'Username must be at least 3 characters.'
      );
      return;
    }

    if (!cleanIdentifier) {
      setError(isRegister ? 'Email address is required.' : 'Username or email is required.');
      return;
    }

    if (!cleanPassword || cleanPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);

    const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login';
    const targetUrl = `${API_BASE_URL}${endpoint}`;

    const payload = isRegister
      ? { username: cleanUsername, email: cleanIdentifier, password: cleanPassword, accountType }
      : { identifier: cleanIdentifier, password: cleanPassword };

    try {
      let resData: any;
      let statusCode = 200;

      if (Capacitor.isNativePlatform()) {
        const response = await CapacitorHttp.post({
          url: targetUrl,
          headers: { 'Content-Type': 'application/json' },
          data: payload,
        });
        statusCode = response.status;
        resData = response.data;
      } else {
        const res = await fetch(targetUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        statusCode = res.status;
        const text = await res.text();
        try {
          resData = JSON.parse(text);
        } catch {
          resData = text;
        }
      }

      if (statusCode >= 200 && statusCode < 300) {
        login(resData);
        resetForm();
      } else {
        let msg = 'Authentication failed.';
        if (typeof resData === 'string') {
          msg = resData;
        } else if (resData?.message) {
          msg = resData.message;
        } else if (resData?.errors) {
          const firstKey = Object.keys(resData.errors)[0];
          msg = resData.errors[firstKey][0] || msg;
        }
        setError(msg);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to connect to the authentication server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-md rounded-2xl bg-[#0f131c] border border-gray-800 p-6 shadow-2xl">
        <button
          onClick={handleClose}
          className="absolute right-4 top-4 text-gray-400 hover:text-white p-1 rounded-md transition hover:bg-gray-800"
          aria-label="Close"
        >
          <X size={18} />
        </button>

        <h2 className="text-xl font-bold text-white mb-1">
          {isRegister ? 'Create an Account' : 'Welcome Back'}
        </h2>
        <p className="text-xs text-gray-400 mb-5">
          {isRegister
            ? isPublisher
              ? 'Register your publication to publish issues and auto-import via RSS.'
              : 'Join NewsScope to participate in discussions and track verified claims.'
            : 'Sign in to post comments and vote on articles.'}
        </p>

        {error && (
          <div className="mb-4 rounded-lg bg-rose-500/10 border border-rose-500/20 p-3 text-xs text-rose-400 leading-relaxed">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {isRegister && (
            <div>
              <label className="block text-[11px] font-semibold text-gray-300 mb-1.5">Account Type</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAccountType('Reader')}
                  className={`rounded-xl border px-3 py-2 text-left transition ${
                    accountType === 'Reader'
                      ? 'border-blue-500 bg-blue-600/15 text-white'
                      : 'border-gray-700/80 bg-[#141923] text-gray-400 hover:text-gray-200'
                  }`}
                >
                  <div className="text-xs font-semibold">Reader</div>
                  <div className="text-[10px] text-gray-400">Read, vote &amp; comment</div>
                </button>
                <button
                  type="button"
                  onClick={() => setAccountType('Publisher')}
                  className={`rounded-xl border px-3 py-2 text-left transition ${
                    accountType === 'Publisher'
                      ? 'border-blue-500 bg-blue-600/15 text-white'
                      : 'border-gray-700/80 bg-[#141923] text-gray-400 hover:text-gray-200'
                  }`}
                >
                  <div className="text-xs font-semibold">Publisher</div>
                  <div className="text-[10px] text-gray-400">Publish &amp; auto-import</div>
                </button>
              </div>
            </div>
          )}

          {isRegister && (
            <div>
              <label className="block text-[11px] font-semibold text-gray-300 mb-1">
                {isPublisher ? 'Publication Name' : 'Username'}
              </label>
              <div className="relative">
                {isPublisher ? (
                  <Newspaper className="absolute left-3 top-2.5 text-gray-500" size={16} />
                ) : (
                  <UserIcon className="absolute left-3 top-2.5 text-gray-500" size={16} />
                )}
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl bg-[#141923] border border-gray-700/80 pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 placeholder-gray-500"
                  placeholder={isPublisher ? 'Publication' : 'e.g. newsreader'}
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-gray-300 mb-1">
              {isRegister ? 'Email Address' : 'Email or Username'}
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 text-gray-500" size={16} />
              <input
                type={isRegister ? 'email' : 'text'}
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full rounded-xl bg-[#141923] border border-gray-700/80 pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 placeholder-gray-500"
                placeholder={isRegister ? 'name@example.com' : 'Enter email or username'}
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-gray-300 mb-1">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 text-gray-500" size={16} />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl bg-[#141923] border border-gray-700/80 pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 placeholder-gray-500"
                placeholder="••••••••"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 transition disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{loading ? 'Processing...' : isRegister ? 'Register' : 'Sign In'}</span>
          </button>
        </form>

        <div className="mt-5 text-center text-xs text-gray-400 border-t border-gray-800/80 pt-3">
          {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister);
              setError('');
            }}
            className="text-blue-400 font-semibold hover:underline"
          >
            {isRegister ? 'Sign in' : 'Create one'}
          </button>
        </div>
      </div>
    </div>
  );
}