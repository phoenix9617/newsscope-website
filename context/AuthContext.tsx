'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { Capacitor, CapacitorHttp } from '@capacitor/core';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  token: string;
  accountType?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  login: (data: AuthUser) => void;
  logout: () => void;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  isLoading: boolean;
}

const STORAGE_KEY = 'newsscope_user';
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5115';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsedUser: AuthUser = JSON.parse(saved);
        setUser(parsedUser);

        // Ensure legacy token lookups remain synchronized
        if (parsedUser?.token) {
          localStorage.setItem('token', parsedUser.token);
          localStorage.setItem('jwt', parsedUser.token);
        }

        // Validate token integrity against backend
        validateSession(parsedUser);
      } catch {
        clearAuthStorage();
      }
    }
    setIsLoading(false);
  }, []);

  const validateSession = async (currentUser: AuthUser) => {
    try {
      const url = `${API_BASE_URL}/api/auth/me`;
      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${currentUser.token}`
      };

      let status = 200;
      let data: { accountType?: string } | null = null;

      if (Capacitor.isNativePlatform()) {
        const res = await CapacitorHttp.get({ url, headers });
        status = res.status;
        data = res.data ?? null;
      } else {
        const res = await fetch(url, { headers });
        status = res.status;
        if (res.ok) {
          data = await res.json();
        }
      }

      if (status === 401 || status === 403) {
        logout();
        return;
      }

      if (data?.accountType && data.accountType !== currentUser.accountType) {
        const updatedUser: AuthUser = {
          ...currentUser,
          accountType: data.accountType
        };
        setUser(updatedUser);
        if (typeof window !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedUser));
        }
      }
    } catch (err) {
      // Offline fallback: keep cached session if network unreachable
      console.warn('Session verification deferred (offline or server unreachable).', err);
    }
  };

  const clearAuthStorage = () => {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('token');
    localStorage.removeItem('jwt');
  };

  const login = (data: AuthUser) => {
    const normalizedUser: AuthUser = {
      ...data,
      accountType: data.accountType || 'Reader'
    };
    setUser(normalizedUser);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizedUser));
      localStorage.setItem('token', normalizedUser.token);
      localStorage.setItem('jwt', normalizedUser.token);
    }
    setIsAuthModalOpen(false);
  };

  const logout = () => {
    setUser(null);
    clearAuthStorage();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        logout,
        isAuthModalOpen,
        setIsAuthModalOpen,
        isLoading
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}