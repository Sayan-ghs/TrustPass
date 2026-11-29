import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  QrCode,
  ArrowsLeftRight,
  CalendarBlank,
  CheckCircle,
  Bank,
} from '@phosphor-icons/react';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import { authService } from '../services/authService';
import { useAuth } from '../context/AuthContext';
import type {
  EventHistoryItem,
  EventItem,
  EventReadiness,
  ParsedCallLetterDoc,
  PassArtifact,
  VaultDocument,
  VerificationStatusInfo,
} from '../types';
import { EventCard } from './EventCard';
import { UploadZone } from './UploadZone';
import { DocGrid } from './DocGrid';
import { CommandBar, type QuickActionType } from './CommandBar';
import { PassSheet } from './PassSheet';
import { DigilockerModal } from './DigilockerModal';
import { OnboardingModal } from './OnboardingModal';
import { JoinEventCard } from './JoinEventCard';
import { VerificationBadge } from '../components/VerificationBadge';
import { AccountMenu } from '../components/AccountMenu';
import { StudentNotificationsBell } from '../components/StudentNotificationsBell';

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

/**
 * Student App (/student) — Frosted glass, light, calm workspace.
 * On desktop: centered 430px primary mobile-column workflow beside a live Vault & Pass pane.
 * On mobile: full-screen single-column experience.
 */
export const StudentApp: React.FC = () => {
  const { user, token, setSession, quickDemoLogin } = useAuth();
  const navigate = useNavigate();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [readiness, setReadiness] = useState<EventReadiness | null>(null);
  const [vault, setVault] = useState<VaultDocument[]>([]);
  const [passes, setPasses] = useState<PassArtifact[]>([]);
  const [eventExpanded, setEventExpanded] = useState(true);
  const [passSheetOpen, setPassSheetOpen] = useState(false);
  const [selectedDocType, setSelectedDocType] = useState('aadhaar');
  const [callLetterMode, setCallLetterMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const [digilockerMode, setDigilockerMode] = useState<'mock' | 'real'>('mock');
  const [digilockerOpen, setDigilockerOpen] = useState(false);
  const [digilockerConnecting, setDigilockerConnecting] = useState(false);
  const [verificationInfo, setVerificationInfo] = useState<VerificationStatusInfo | null>(null);
  const [onboardingDismissedLocal, setOnboardingDismissedLocal] = useState(false);
  const [eventHistory, setEventHistory] = useState<EventHistoryItem[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const uploadSectionRef = useRef<HTMLDivElement | null>(null);

  const loadAll = useCallback(async (preferredEventId?: string) => {
    setLoading(true);
    try {
      const [evRes, vaultRes, passRes] = await Promise.all([
        api.getEvents(),
        api.getVault(),
        api.getMyPasses(),
      ]);
      const evList = evRes.data || [];
      setEvents(evList);
      setVault(vaultRes.data || []);
      setPasses(passRes.data || []);

      const targetId = preferredEventId || (evList.some((e) => e.id === selectedEventId) ? selectedEventId : evList[0]?.id) || '';
      if (targetId) {
        setSelectedEventId(targetId);
        const readyRes = await api.getEventReadiness(targetId);
        if (readyRes.success && readyRes.data) {
          setReadiness(readyRes.data);
        }
      } else {
        setSelectedEventId('');
        setReadiness(null);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to reach server (retrying may help)');
    } finally {
      setLoading(false);
    }
  }, [selectedEventId]);

  const refreshVerification = useCallback(async () => {
    try {
      const r = await api.getVerificationStatus();
      if (r.success && r.data) {
        setVerificationInfo(r.data);
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshHistory = useCallback(async () => {
    try {
      const r = await api.getMyEventHistory();
      if (r.success && r.data) {
        setEventHistory(r.data.history || []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadAll();
    void refreshVerification();
    void refreshHistory();
    api
      .getDigilockerConfig()
      .then((r) => {
        if (r.success && r.data?.mode) setDigilockerMode(r.data.mode);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const dl = searchParams.get('digilocker');
    if (!dl) return;
    if (dl === 'connected') {
      setDigilockerOpen(true);
    } else if (dl === 'denied') {
      toast.error('DigiLocker access was denied. You can retry anytime.');
    } else if (dl === 'error') {
      toast.error('DigiLocker connection failed. Please try again.');
    }
    const next = new URLSearchParams(searchParams);
    next.delete('digilocker');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const handleConnectDigilocker = async () => {
    setDigilockerConnecting(true);
    try {
      const res = await api.connectDigilocker();
      if (!res.success || !res.data?.url) {
        throw new Error(res.error || 'Could not start DigiLocker connection');
      }
      window.location.assign(res.data.url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'DigiLocker connection failed');
      setDigilockerConnecting(false);
    }
  };

  const handleChecklistApplied = (checklist: {
    event: { name: string | null; organizer: string | null; date: string | null; venue: string | null; reportingTime: string | null };
    requiredDocs: ParsedCallLetterDoc[];
  }) => {
    const items = checklist.requiredDocs.map((r) => {
      const matchedDoc = vault.find((v) => v.type === r.type);
      const status = matchedDoc
        ? matchedDoc.trustLevel === 'issuer_verified'
          ? ('ready' as const)
          : ('self_declared' as const)
        : ('missing' as const);
      return {
        type: r.type,
        label: r.type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        mandatory: r.mandatory,
        status,
        note: r.notes || (r.mandatory ? 'Mandatory' : 'Optional'),
      };
    });
    const mandatoryItems = items.filter((i) => i.mandatory);
    const readyCount = mandatoryItems.filter((i) => i.status !== 'missing').length;
    const scorePercent =
      mandatoryItems.length === 0 ? 100 : Math.round((readyCount / mandatoryItems.length) * 100);
    setReadiness({
      eventId: selectedEventId || 'personal-checklist',
      eventName: checklist.event.name || 'Scanned Call Letter Checklist',
      eventDate: checklist.event.date || 'Upcoming',
      scorePercent,
      readyCount,
      totalCount: items.length,
      items,
      mismatches: [],
    });
    setEventExpanded(true);
  };

  const refreshReadiness = useCallback(async (eventId: string) => {
    if (!eventId) return;
    const res = await api.getEventReadiness(eventId);
    if (res.success && res.data) {
      setReadiness(res.data);
    }
  }, []);

  const handleSelectEvent = (id: string) => {
    setSelectedEventId(id);
    // Refresh both the full vault and the selected event's readiness so cross-event uploads are always in sync.
    void api.getVault().then((r) => {
      if (r.success && r.data) setVault(r.data);
    });
    void refreshReadiness(id);
  };

  const handleUploaded = (doc: VaultDocument) => {
    setVault((prev) => [doc, ...prev.filter((d) => d.id !== doc.id && d.sha256 !== doc.sha256)]);
    void refreshReadiness(selectedEventId);
  };

  const handleDeleteDoc = async (docId: string) => {
    const remainingLeaves = vault.filter((d) => d.id !== docId).map((d) => d.sha256);
    const res = await api.deleteVaultDoc(docId, remainingLeaves);
    if (res.success) {
      setVault((prev) => prev.filter((d) => d.id !== docId));
      toast.success('Document removed from vault');
      void refreshReadiness(selectedEventId);
      void refreshVerification();
    }
  };

  const handleQuickUploadType = (docType: string) => {
    setCallLetterMode(false);
    setSelectedDocType(docType);
    uploadSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => fileInputRef.current?.click(), 260);
  };

  const handleQuickAction = (action: QuickActionType) => {
    switch (action) {
      case 'upload_aadhaar':
        handleQuickUploadType('aadhaar');
        break;
      case 'scan_photo':
        setCallLetterMode(false);
        setSelectedDocType('passport_photo');
        cameraInputRef.current?.click();
        break;
      case 'upload_call_letter':
        setCallLetterMode(true);
        uploadSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        break;
      case 'check_mismatches':
        setEventExpanded(true);
        if (readiness && readiness.mismatches.length > 0) {
          toast.error(`${readiness.mismatches.length} mismatch found in your checklist`);
        } else {
          toast.success('No cross-document mismatches detected');
        }
        break;
      case 'generate_pass':
        setPassSheetOpen(true);
        break;
    }
  };

  const handleCommandSubmit = (query: string) => {
    const q = query.toLowerCase();
    if (q.includes('pass') || q.includes('qr')) {
      setPassSheetOpen(true);
    } else if (q.includes('call') || q.includes('letter') || q.includes('parse')) {
      handleQuickAction('upload_call_letter');
    } else if (q.includes('photo') || q.includes('camera')) {
      handleQuickAction('scan_photo');
    } else if (q.includes('mismatch') || q.includes('check') || q.includes('ready')) {
      handleQuickAction('check_mismatches');
    } else if (q.includes('aadhaar') || q.includes('pan') || q.includes('upload')) {
      handleQuickAction('upload_aadhaar');
    } else {
      toast(`Vault ready: ${readiness?.scorePercent ?? 0}% complete for ${readiness?.eventName ?? 'your event'}`);
    }
  };

  const handleSwitchToOrganizer = async () => {
    const switched = await quickDemoLogin('organizer');
    navigate(switched ? '/organizer' : '/organizer/signin');
  };

  const firstName = user?.name?.trim()?.split(' ')[0] || 'Student';
  const score = readiness?.scorePercent ?? 0;
  const activePassCount = passes.filter((p) => p.status === 'active').length;
  const ringCircumference = 2 * Math.PI * 11;
  const ringOffset = ringCircumference - (score / 100) * ringCircumference;

  return (
    <div className="min-h-screen student-backdrop text-slate-900 relative overflow-x-clip">
      {/* Diagonal prismatic light streak */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none overflow-hidden"
      >
        <div
          className="absolute -top-32 -left-24 w-[140%] h-[360px] -rotate-12 opacity-35 blur-3xl"
          style={{
            background:
              'linear-gradient(90deg, rgba(124,240,180,0.45) 0%, rgba(167,199,255,0.45) 34%, rgba(244,187,255,0.45) 66%, rgba(255,213,165,0.45) 100%)',
          }}
        />
        <div
          className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[900px] h-[180px] rounded-full opacity-35 blur-3xl"
          style={{
            background: 'radial-gradient(ellipse, rgba(120,130,180,0.35), transparent 70%)',
          }}
        />
      </div>

      {/* Top Navigation Strip */}
      <header className="relative z-20 max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-3 flex items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full backdrop-blur-xl bg-white/55 border border-white/75 text-slate-900 shadow-sm whitespace-nowrap shrink-0"
        >
          <ShieldCheck size={17} weight="fill" className="text-emerald-600" />
          <span className="text-sm font-semibold tracking-tight">TrustPass</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSwitchToOrganizer}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full backdrop-blur-xl bg-white/60 border border-white/75 text-xs font-medium text-slate-700 hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowsLeftRight size={14} />
            <span>Organizer Console</span>
          </button>

          <button
            type="button"
            onClick={() => setPassSheetOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <QrCode size={14} weight="bold" className="text-mint" />
            <span>My Passes ({activePassCount})</span>
          </button>

          <StudentNotificationsBell onEventApproved={() => void refreshHistory()} />

          <AccountMenu variant="light" />
        </div>
      </header>

      {/* Main Content: 430px Primary Column + Desktop Right Readiness/Vault Pane */}
      <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-3 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-[430px_minmax(0,1fr)] gap-7 items-start justify-center">
          {/* LEFT / PRIMARY 430px COLUMN */}
          <div className="w-full max-w-[430px] mx-auto lg:mx-0 space-y-5">
            {/* Top Glass Pills + Avatar */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full backdrop-blur-xl bg-white/60 border border-white/75 shadow-sm">
                  <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true">
                    <circle
                      cx="14"
                      cy="14"
                      r="11"
                      fill="none"
                      stroke="rgba(15,23,42,0.12)"
                      strokeWidth="3"
                    />
                    <circle
                      cx="14"
                      cy="14"
                      r="11"
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      transform="rotate(-90 14 14)"
                    />
                  </svg>
                  <span className="text-xs font-semibold text-slate-800 tabular">
                    {score}% ready
                  </span>
                </div>

                {readiness && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full backdrop-blur-xl bg-white/60 border border-white/75 text-xs font-medium text-slate-700 shadow-sm">
                    <CalendarBlank size={14} className="text-slate-500" />
                    <span>{readiness.eventDate}</span>
                  </div>
                )}
              </div>

              <div
                title={user?.name || 'Student'}
                className="w-10 h-10 rounded-full bg-slate-900 text-mint font-semibold text-sm flex items-center justify-center border-2 border-white shadow-sm shrink-0"
              >
                {firstName.slice(0, 1).toUpperCase()}
              </div>
            </div>

            {/* Greeting */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-[34px] leading-[1.12] font-medium tracking-tight text-slate-900">
                  {getGreeting()}, {firstName}
                </h1>
                <VerificationBadge
                  info={verificationInfo}
                  fallbackStatus={user?.verificationStatus}
                  compact
                />
              </div>
              <p className="text-sm text-slate-600">
                Everything is encrypted on this device before upload.
              </p>
            </div>

            {/* Join Event by Room ID (shows empty state if no joined events yet) */}
            <JoinEventCard
              hasJoinedEvents={events.length > 0}
              onJoined={(joinedEvent) => {
                setEvents((prev) => [
                  joinedEvent,
                  ...prev.filter((e) => e.id !== joinedEvent.id),
                ]);
                setSelectedEventId(joinedEvent.id);
                setEventExpanded(true);
                void api.getVault().then((r) => {
                  if (r.success && r.data) setVault(r.data);
                });
                void refreshReadiness(joinedEvent.id);
              }}
            />

            {/* Expandable Event Card */}
            {loading ? (
              <div className="h-36 rounded-[28px] bg-white/50 animate-pulse" />
            ) : (
              <EventCard
                events={events}
                selectedEventId={selectedEventId}
                onSelectEvent={handleSelectEvent}
                readiness={readiness}
                expanded={eventExpanded}
                onToggleExpand={() => setEventExpanded((v) => !v)}
                onQuickUploadType={handleQuickUploadType}
              />
            )}

            {/* Upload Zone */}
            <div ref={uploadSectionRef}>
              <UploadZone
                selectedDocType={selectedDocType}
                onDocTypeChange={setSelectedDocType}
                callLetterMode={callLetterMode}
                onCallLetterModeChange={setCallLetterMode}
                existingHashes={vault.map((d) => d.sha256)}
                holderName={user?.name || 'Student'}
                onUploaded={handleUploaded}
                onParsedEventCreated={(newEventId) => void loadAll(newEventId)}
                onChecklistApplied={handleChecklistApplied}
                fileInputRef={fileInputRef}
                cameraInputRef={cameraInputRef}
              />
            </div>

            {/* Mobile Vault preview (desktop shows full vault on the right pane) */}
            <div className="lg:hidden space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-semibold text-slate-900">
                  Encrypted Vault ({vault.length})
                </h2>
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  Zero Plaintext
                </span>
              </div>
              <DocGrid docs={vault} onDelete={handleDeleteDoc} />
            </div>

            {/* Sticky Suggestion Chips + Glass Command Bar */}
            <CommandBar
              onQuickAction={handleQuickAction}
              onCommandSubmit={handleCommandSubmit}
            />
          </div>

          {/* RIGHT PANE (Desktop): Readiness Overview, Active Pass Summary & Full Vault Grid */}
          <aside className="hidden lg:block space-y-6 pt-2">
            {/* Active Pass Quick Banner */}
            <div className="backdrop-blur-2xl bg-white/55 border border-white/75 rounded-[28px] p-6 shadow-[0_20px_60px_rgba(80,90,140,0.14)] flex items-center justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-emerald-700">
                  Zero-Knowledge Vault
                </p>
                <h2 className="text-xl font-semibold text-slate-900 mt-1">
                  {vault.length} documents sealed · {activePassCount} active{' '}
                  {activePassCount === 1 ? 'pass' : 'passes'}
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Generate a time-limited PIN pass and test scanning it live in the Organizer Console.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPassSheetOpen(true)}
                className="px-5 py-3 rounded-full bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-2 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <QrCode size={16} weight="bold" className="text-mint" />
                <span>Generate Pass</span>
              </button>
            </div>

            {/* Readiness Highlights */}
            {readiness && (
              <div className="grid grid-cols-3 gap-4">
                <div className="backdrop-blur-2xl bg-white/50 border border-white/70 rounded-[22px] p-4">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    Readiness
                  </span>
                  <div className="text-2xl font-semibold text-slate-900 mt-1 tabular">
                    {readiness.scorePercent}%
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {readiness.readyCount} of {readiness.totalCount} docs ready
                  </p>
                </div>
                <div className="backdrop-blur-2xl bg-white/50 border border-white/70 rounded-[22px] p-4">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    Issuer Signed
                  </span>
                  <div className="text-2xl font-semibold text-emerald-700 mt-1 tabular">
                    {vault.filter((d) => d.trustLevel === 'issuer_verified').length}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 inline-flex items-center gap-1">
                    <CheckCircle size={12} weight="fill" className="text-emerald-600" />
                    Cryptographic issuer
                  </p>
                </div>
                <div className="backdrop-blur-2xl bg-white/50 border border-white/70 rounded-[22px] p-4">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    Alerts
                  </span>
                  <div className="text-2xl font-semibold text-rose-600 mt-1 tabular">
                    {readiness.mismatches.length}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {readiness.mismatches.length > 0
                      ? 'Review name mismatch'
                      : 'All fields consistent'}
                  </p>
                </div>
              </div>
            )}

            {/* Vault Grid */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-base font-semibold text-slate-900">
                    Your Encrypted Vault
                  </h2>
                  <VerificationBadge info={verificationInfo} fallbackStatus={user?.verificationStatus} />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={digilockerConnecting}
                    onClick={() => void handleConnectDigilocker()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 border border-slate-900/12 text-xs font-medium text-slate-800 hover:bg-white transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Bank size={14} className="text-emerald-700" />
                    <span>{digilockerConnecting ? 'Connecting…' : 'Connect with DigiLocker'}</span>
                    {digilockerMode === 'mock' && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-800 font-mono text-[9px] uppercase tracking-wider">
                        Demo mode
                      </span>
                    )}
                  </button>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
                    AES-256-GCM · SHA-256
                  </span>
                </div>
              </div>
              <DocGrid docs={vault} onDelete={handleDeleteDoc} />
            </div>

            {/* Your Events History */}
            {eventHistory.length > 0 && (
              <div className="backdrop-blur-2xl bg-white/50 border border-white/70 rounded-[24px] p-5 space-y-3">
                <h2 className="text-sm font-semibold text-slate-900">Your events</h2>
                <div className="divide-y divide-slate-900/8">
                  {eventHistory.map((item) => (
                    <div key={item.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate">{item.eventName}</p>
                        <p className="text-[11px] text-slate-500">
                          {item.eventDate
                            ? new Date(item.eventDate).toLocaleDateString('en-GB', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })
                            : ''}
                          {item.roomId ? ` · Room ${item.roomId}` : ''}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] uppercase tracking-wider font-semibold ${
                          item.status === 'approved'
                            ? 'bg-emerald-500/20 text-emerald-800'
                            : item.status === 'rejected'
                              ? 'bg-rose-500/15 text-rose-700'
                              : item.status === 'flagged'
                                ? 'bg-amber-500/20 text-amber-800'
                                : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {item.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </main>

      {/* Generate Pass Drag-to-Dismiss Sheet */}
      <PassSheet
        open={passSheetOpen}
        onClose={() => setPassSheetOpen(false)}
        events={events}
        defaultEventId={selectedEventId}
        vault={vault}
        passes={passes}
        onPassesChange={setPasses}
      />

      <DigilockerModal
        open={digilockerOpen}
        onClose={() => setDigilockerOpen(false)}
        existingVault={vault}
        holderName={user?.name || 'Student'}
        onImported={(importedDocs) => {
          setVault((prev) => {
            const importedIds = new Set(importedDocs.map((d) => d.id));
            const importedHashes = new Set(importedDocs.map((d) => d.sha256));
            return [
              ...importedDocs,
              ...prev.filter((d) => !importedIds.has(d.id) && !importedHashes.has(d.sha256)),
            ];
          });
          void refreshReadiness(selectedEventId);
          void refreshVerification();
          void api.markOnboardingSeen();
          if (token) {
            authService
              .getMe()
              .then((fresh) => setSession(token, fresh))
              .catch(() => {});
          }
        }}
      />

      <OnboardingModal
        open={Boolean(user && user.onboardingSeen === false && !onboardingDismissedLocal && !digilockerOpen)}
        digilockerMode={digilockerMode}
        connecting={digilockerConnecting}
        onConnect={() => {
          setOnboardingDismissedLocal(true);
          void api.markOnboardingSeen();
          void handleConnectDigilocker();
        }}
        onMaybeLater={async () => {
          setOnboardingDismissedLocal(true);
          await api.markOnboardingSeen();
          if (token && user) {
            setSession(token, { ...user, onboardingSeen: true });
          }
        }}
      />
    </div>
  );
};
