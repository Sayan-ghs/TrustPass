import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { LandingRole, User, UserRole } from '../types';
import { USE_MOCK } from '../lib/api';
import { loadMockStore } from '../mocks/data';
import {
  authService,
  type OrganizerLoginPayload,
  type OrganizerRegisterPayload,
  type StudentLoginPayload,
  type StudentRegisterPayload,
} from '../services/authService';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  setSession: (token: string, user: User) => void;
  studentLogin: (payload: StudentLoginPayload) => Promise<User>;
  studentRegister: (payload: StudentRegisterPayload) => Promise<User>;
  organizerLogin: (payload: OrganizerLoginPayload) => Promise<User>;
  organizerRegister: (payload: OrganizerRegisterPayload) => Promise<User>;
  logout: () => void;
  hasRole: (role: UserRole | UserRole[]) => boolean;
  isStudent: boolean;
  isOrganizer: boolean;
  quickDemoLogin: (role: LandingRole) => Promise<User | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const TOKEN_KEY = 'trustpass_token';
const USER_KEY = 'trustpass_user';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<User | null>(() => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);

  const setSession = useCallback((nextToken: string, nextUser: User) => {
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    if (USE_MOCK) {
      loadMockStore().catch(() => {});
      return;
    }
    // Refresh current user from DB on boot when a real token exists so stale names never persist.
    if (token && !token.startsWith('tp_demo_jwt_') && !token.startsWith('tp_mock_jwt_')) {
      authService
        .getMe()
        .then((freshUser) => {
          localStorage.setItem(USER_KEY, JSON.stringify(freshUser));
          setUser(freshUser);
        })
        .catch(() => {
          // If token is invalid/expired, 401 interceptor handles clearing session.
        });
    } else if (token && (token.startsWith('tp_demo_jwt_') || token.startsWith('tp_mock_jwt_'))) {
      // Clear legacy fake demo tokens when running against real backend.
      logout();
    }
  }, [token, logout]);

  const studentLogin = useCallback(
    async (payload: StudentLoginPayload): Promise<User> => {
      setLoading(true);
      try {
        const session = await authService.studentLogin(payload);
        setSession(session.token, session.user);
        return session.user;
      } finally {
        setLoading(false);
      }
    },
    [setSession]
  );

  const studentRegister = useCallback(
    async (payload: StudentRegisterPayload): Promise<User> => {
      setLoading(true);
      try {
        const session = await authService.studentRegister(payload);
        setSession(session.token, session.user);
        return session.user;
      } finally {
        setLoading(false);
      }
    },
    [setSession]
  );

  const organizerLogin = useCallback(
    async (payload: OrganizerLoginPayload): Promise<User> => {
      setLoading(true);
      try {
        const session = await authService.organizerLogin(payload);
        setSession(session.token, session.user);
        return session.user;
      } finally {
        setLoading(false);
      }
    },
    [setSession]
  );

  const organizerRegister = useCallback(
    async (payload: OrganizerRegisterPayload): Promise<User> => {
      setLoading(true);
      try {
        const session = await authService.organizerRegister(payload);
        setSession(session.token, session.user);
        return session.user;
      } finally {
        setLoading(false);
      }
    },
    [setSession]
  );

  const quickDemoLogin = useCallback(
    async (role: 'student' | 'organizer'): Promise<User | null> => {
      if (!USE_MOCK) {
        // Never forge fake JWTs against the live API; sign out so user authenticates properly.
        logout();
        return null;
      }
      setLoading(true);
      try {
        const store = await loadMockStore();
        const targetRole: UserRole = role === 'student' ? 'candidate' : 'verifier';
        const demoUser =
          targetRole === 'candidate' ? store.users.candidate : store.users.verifier;
        const demoToken = `tp_demo_jwt_${btoa(`${demoUser.id}:${demoUser.role}:${Date.now()}`)}`;
        setSession(demoToken, demoUser);
        return demoUser;
      } finally {
        setLoading(false);
      }
    },
    [setSession, logout]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        loading,
        setSession,
        studentLogin,
        studentRegister,
        organizerLogin,
        organizerRegister,
        logout,
        hasRole: (role) => {
          if (!user) return false;
          return Array.isArray(role) ? role.includes(user.role) : user.role === role;
        },
        isStudent: user?.role === 'candidate',
        isOrganizer: user?.role === 'verifier' || user?.role === 'admin',
        quickDemoLogin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
