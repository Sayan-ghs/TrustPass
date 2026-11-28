import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  SignOut,
  ArrowsLeftRight,
  CalendarPlus,
  QrCode,
  ListChecks,
  ClockCounterClockwise,
} from '@phosphor-icons/react';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import { subscribeLiveBoard } from '../lib/socket';
import { useAuth } from '../context/AuthContext';
import type { AuditEntry, CheckInEntry, EventItem } from '../types';
import { EventForm } from './EventForm';
import { Scan } from './Scan';
import { CheckInBoard } from './CheckInBoard';
import { AuditTable } from './AuditTable';

type ConsoleTab = 'events' | 'scan' | 'checkins' | 'audit';

const TABS: Array<{ id: ConsoleTab; label: string; icon: React.ReactNode }> = [
  { id: 'events', label: 'EVENTS', icon: <CalendarPlus size={15} /> },
  { id: 'scan', label: 'SCAN', icon: <QrCode size={15} /> },
  { id: 'checkins', label: 'CHECK-INS', icon: <ListChecks size={15} /> },
  { id: 'audit', label: 'AUDIT', icon: <ClockCounterClockwise size={15} /> },
];

/**
 * Organizer Console (/organizer) — Dark Quadrix HUD workspace.
 * Houses EVENTS, SCAN, CHECK-INS (real-time Socket.IO / BroadcastChannel), and AUDIT tabs.
 */
export const OrganizerApp: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTabParam = (searchParams.get('tab') as ConsoleTab | null) || 'scan';
  const initialCode = searchParams.get('code') || '';
  const initialPin = searchParams.get('pin') || '';

  const [activeTab, setActiveTab] = useState<ConsoleTab>(
    TABS.some((t) => t.id === initialTabParam) ? initialTabParam : 'scan'
  );
  const [events, setEvents] = useState<EventItem[]>([]);
  const [checkins, setCheckins] = useState<CheckInEntry[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);

  const { user, logout, quickDemoLogin } = useAuth();
  const navigate = useNavigate();

  const loadData = useCallback(async () => {
    const [evRes, audRes] = await Promise.all([
      api.getEvents(),
      api.getAuditLogs(),
    ]);
    const evList = evRes.success && evRes.data ? evRes.data : [];
    setEvents(evList);
    if (audRes.success && audRes.data) setAudit(audRes.data);
    if (evList[0]?.id) {
      const chkRes = await api.getCheckIns(evList[0].id);
      if (chkRes.success && chkRes.data) setCheckins(chkRes.data);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Subscribe to real-time check-ins and pass revocations
  useEffect(() => {
    const unsubscribe = subscribeLiveBoard({
      onCheckIn: (entry) => {
        setCheckins((prev) => [entry, ...prev.filter((c) => c.passId !== entry.passId)]);
        void api.getAuditLogs().then((r) => {
          if (r.success && r.data) setAudit(r.data);
        });
      },
      onPassRevoked: ({ passId, shortCode }) => {
        setCheckins((prev) =>
          prev.map((c) => (c.passId === passId ? { ...c, revoked: true } : c))
        );
        toast.error(`Pass ${shortCode || passId} was revoked by candidate`);
        void api.getAuditLogs().then((r) => {
          if (r.success && r.data) setAudit(r.data);
        });
      },
    });
    return unsubscribe;
  }, []);

  const handleTabChange = (tab: ConsoleTab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  const handleSwitchToStudent = async () => {
    const switched = await quickDemoLogin('student');
    navigate(switched ? '/student' : '/student/signin');
  };

  return (
    <div className="min-h-screen bg-hud-grid text-white relative overflow-x-clip">
      {/* Subtle HUD scanline & amber radial ambience */}
      <div aria-hidden="true" className="fixed inset-0 hud-scanlines pointer-events-none opacity-60" />
      <div
        aria-hidden="true"
        className="fixed top-0 right-1/4 w-[520px] h-[320px] rounded-full pointer-events-none opacity-20 blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(255,159,67,0.45), transparent 70%)',
        }}
      />

      {/* Top Console Header */}
      <header className="relative z-20 border-b border-white/10 bg-[#0B0B0C]/85 backdrop-blur-xl sticky top-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Link to="/" className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
              <span className="w-8 h-8 rounded-[9px] bg-amber/15 border border-amber/35 text-amber flex items-center justify-center">
                <ShieldCheck size={17} weight="fill" />
              </span>
              <span className="font-sans font-semibold text-sm tracking-tight text-white">
                TrustPass
              </span>
            </Link>
            <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-widest text-mute border-l border-white/15 pl-4 truncate">
              Organizer Console · {user?.name || 'Verifier'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleSwitchToStudent}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-white/15 bg-white/[0.04] font-mono text-[11px] uppercase tracking-wider text-white/85 hover:border-mint hover:text-mint transition-colors cursor-pointer"
            >
              <ArrowsLeftRight size={13} />
              <span>Student Vault</span>
            </button>

            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/');
              }}
              aria-label="Sign out"
              className="w-9 h-9 rounded-full border border-white/15 bg-white/[0.04] flex items-center justify-center text-white/75 hover:text-white hover:border-white/35 cursor-pointer"
            >
              <SignOut size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Console Container */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-8 space-y-6">
        {/* Console Title + Tab Bar */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-amber">
              Verification Program
            </p>
            <h1 className="font-hud text-3xl sm:text-4xl uppercase tracking-wider text-white mt-1">
              Desk Operations
            </h1>
          </div>

          <div
            role="tablist"
            aria-label="Organizer console sections"
            className="inline-flex items-center gap-1 p-1 rounded-full bg-[#111215] border border-white/12 overflow-x-auto no-scrollbar"
          >
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleTabChange(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-mono text-[11px] uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber text-ink font-semibold'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Tab Viewport */}
        {activeTab === 'events' && (
          <EventForm
            events={events}
            onCreated={(ev) => setEvents((prev) => [ev, ...prev])}
          />
        )}

        {activeTab === 'scan' && (
          <Scan
            events={events}
            initialCode={initialCode}
            initialPin={initialPin}
            onDecisionLogged={(entry) => {
              setCheckins((prev) => [entry, ...prev.filter((c) => c.passId !== entry.passId)]);
              void api.getAuditLogs().then((r) => {
                if (r.success && r.data) setAudit(r.data);
              });
            }}
          />
        )}

        {activeTab === 'checkins' && <CheckInBoard checkins={checkins} />}

        {activeTab === 'audit' && <AuditTable entries={audit} />}
      </main>
    </div>
  );
};
