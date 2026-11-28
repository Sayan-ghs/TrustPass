import React, { createContext, useCallback, useContext, useState } from 'react';
import type { LandingRole } from '../types';

interface RoleContextValue {
  role: LandingRole;
  setRole: (role: LandingRole) => void;
  toggleRole: () => void;
}

const RoleContext = createContext<RoleContextValue | null>(null);
const ROLE_STORAGE_KEY = 'trustpass_landing_role';

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<LandingRole>(() => {
    const saved = localStorage.getItem(ROLE_STORAGE_KEY);
    return saved === 'organizer' ? 'organizer' : 'student';
  });

  const setRole = useCallback((next: LandingRole) => {
    localStorage.setItem(ROLE_STORAGE_KEY, next);
    setRoleState(next);
  }, []);

  const toggleRole = useCallback(() => {
    setRoleState((prev) => {
      const next = prev === 'student' ? 'organizer' : 'student';
      localStorage.setItem(ROLE_STORAGE_KEY, next);
      return next;
    });
  }, []);

  return (
    <RoleContext.Provider value={{ role, setRole, toggleRole }}>
      {children}
    </RoleContext.Provider>
  );
}

export function useRole(): RoleContextValue {
  const ctx = useContext(RoleContext);
  if (!ctx) {
    throw new Error('useRole must be used within RoleProvider');
  }
  return ctx;
}
