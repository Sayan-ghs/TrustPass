import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { LandingRole, User, UserRole } from '../types';
import { loadMockStore } from '../mocks/data';
import { authService, type VerifyOtpPayload } from '../services/authService';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  setSession: (token: string, user: User) => void;
  login: (payload: AuthPayload) => Promise<User>;
  register: (payload: AuthPayload & { name: string; email: string }) => Promise<User>;
  logout: () => void;
  hasRole: (role: UserRole | UserRole[]) => boolean;
  isStudent: boolean;
  isOrganizer: boolean;
  quickDemoLogin: (role: 'student' | 'organizer') => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const TOKEN_KEY = 'trustpass_token';
const USER_KEY = 'trustpass_user';

type AuthPayload = Omit<VerifyOtpPayload, 'role'> & { role: UserRole | LandingRole };

function toApiRole(role: UserRole | LandingRole): UserRole {
  if (role === 'student') return 'candidate';
  if (role === 'organizer') return 'verifier';
  return role;
}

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

  useEffect(() => {
    // Warm up the seeded mock store on app boot so demo logins and scanner verifications are instant.
    loadMockStore().catch(() => {});
  }, []);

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

  const authenticate = useCallback(
    async (payload: AuthPayload): Promise<User> => {
      setLoading(true);
      try {
        const session = await authService.verifyOtp({
          ...payload,
          role: toApiRole(payload.role),
        });
        setSession(session.token, session.user);
        return session.user;
      } finally {
        setLoading(false);
      }
    },
    [setSession]
  );

  const quickDemoLogin = useCallback(
    async (role: 'student' | 'organizer'): Promise<User> => {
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
    [setSession]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        loading,
        setSession,
        login: authenticate,
        register: authenticate,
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
