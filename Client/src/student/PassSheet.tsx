import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import {
  X,
  Backspace,
  ShieldCheck,
  Prohibit,
  Clock,
  Copy,
  ArrowUpRight,
} from '@phosphor-icons/react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import {
  buildMerkle,
  encrypt,
  generatePassKey,
  hash,
  shortHash,
  signPass,
  wrapKey,
} from '../crypto';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { EventItem, PassArtifact, PassDocumentPayload, VaultDocument } from '../types';

interface PassSheetProps {
  open: boolean;
  onClose: () => void;
  events: EventItem[];
  defaultEventId: string;
  vault: VaultDocument[];
  passes: PassArtifact[];
  onPassesChange: (next: PassArtifact[]) => void;
}

const TTL_OPTIONS = [
  { label: '1 hour', minutes: 60 },
  { label: '6 hours', minutes: 360 },
  { label: '12 hours', minutes: 720 },
];

function formatRemaining(expiresAt: string, nowMs: number): string {
  const diff = Math.max(0, Math.floor((new Date(expiresAt).getTime() - nowMs) / 1000));
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

/**
 * Framer Motion drag-to-dismiss bottom sheet for generating PIN-locked encrypted QR passes,
 * viewing live countdowns, revoking passes, and browsing pass history.
 */
export const PassSheet: React.FC<PassSheetProps> = ({
  open,
  onClose,
  events,
  defaultEventId,
  vault,
  passes,
  onPassesChange,
}) => {
  const [eventId, setEventId] = useState(defaultEventId);
  const [ttlMinutes, setTtlMinutes] = useState(360);
  const [pin, setPin] = useState('');
  const [generating, setGenerating] = useState(false);
  const [activePass, setActivePass] = useState<PassArtifact | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const { quickDemoLogin } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const fallbackId = defaultEventId || events[0]?.id || '';
    if (fallbackId && (!eventId || !events.some((e) => e.id === eventId))) {
      setEventId(fallbackId);
    }
  }, [defaultEventId, events, eventId]);

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open]);

  // Keyboard support for PIN keypad when sheet is open and creating a pass
  useEffect(() => {
    if (!open || activePass) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        setPin((prev) => (prev.length < 6 ? prev + e.key : prev));
      } else if (e.key === 'Backspace') {
        setPin((prev) => prev.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, activePass, onClose]);

  const handleGenerate = async () => {
    if (!eventId) {
      toast.error('No active event selected. Ask an organizer to create an event first.');
      return;
    }
    if (pin.length < 4 || pin.length > 6) {
      toast.error('Enter a 4 to 6 digit PIN');
      return;
    }
    if (vault.length === 0) {
      toast.error('Upload at least one document to your vault first');
      return;
    }
    setGenerating(true);
    try {
      const passKey = await generatePassKey();
      const docCiphertexts: PassDocumentPayload[] = [];
      const leafHashes: string[] = [];

      for (const doc of vault) {
        const meta = doc.metadata || ({} as VaultDocument['metadata']);
        const canonicalDoc = JSON.stringify({
          title: doc.title || doc.type,
          type: doc.type,
          holderName: meta.holderName || '',
          idNumber: meta.idNumber || '',
          issuer: meta.issuer || '',
          issueDate: meta.issueDate || '',
          previewSummary: meta.previewSummary || '',
        });
        const leaf = await hash(canonicalDoc);
        const enc = await encrypt(canonicalDoc, passKey);
        leafHashes.push(leaf);
        docCiphertexts.push({
          docId: doc.id,
          type: doc.type,
          title: doc.title,
          trustLevel: doc.trustLevel,
          sha256: leaf,
          iv: enc.iv,
          ciphertext: enc.ciphertext,
          proof: [],
          metadata: doc.metadata,
        });
      }

      const tree = await buildMerkle(leafHashes);
      const proofs: Record<string, PassDocumentPayload['proof']> = {};
      docCiphertexts.forEach((d, idx) => {
        const proof = tree.getProof(idx);
        d.proof = proof;
        proofs[d.docId] = proof;
      });

      const { wrappedPassKey, salt } = await wrapKey(passKey, pin);
      const passId = `pass-${Date.now().toString(36)}`;
      const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString();
      const { publicKey, signature } = await signPass({
        id: passId,
        eventId,
        merkleRoot: tree.root,
        expiresAt,
      });

      const res = await api.createPass({
        passId,
        eventId,
        merkleRoot: tree.root,
        leaves: tree.leaves,
        proofs,
        docCiphertexts,
        wrappedPassKey,
        salt,
        publicKey,
        signature,
        ttlMinutes,
        expiresAt,
        demoPinHint: pin,
      });

      if (!res.success || !res.data) {
        throw new Error(res.error || 'Could not create pass');
      }

      setActivePass(res.data);
      onPassesChange([res.data, ...passes]);
      setPin('');
      toast.success(`Pass ${res.data.shortCode} is live and synced to Organizer scanner`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to generate pass');
    } finally {
      setGenerating(false);
    }
  };

  const handleRevoke = async (passId: string) => {
    const res = await api.revokePass(passId);
    if (res.success && res.data) {
      const updated = passes.map((p) => (p.id === passId ? res.data! : p));
      onPassesChange(updated);
      if (activePass?.id === passId) {
        setActivePass(res.data);
      }
      toast.success('Pass revoked immediately');
    }
  };

  const handleVerifyInOrganizer = async (pass: PassArtifact) => {
    const switched = await quickDemoLogin('organizer');
    onClose();
    navigate(
      switched
        ? `/organizer?tab=scan&code=${pass.shortCode}&pin=${pass.demoPinHint || ''}`
        : '/organizer/signin'
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Generate encrypted event pass"
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.55 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110) onClose();
            }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-[#F7F8FC]/95 backdrop-blur-2xl border border-white text-slate-900 shadow-[0_24px_80px_rgba(15,23,42,0.35)] p-5 sm:p-6"
          >
            {/* Drag handle */}
            <div className="w-10 h-1.5 rounded-full bg-slate-300 mx-auto mb-4 cursor-grab active:cursor-grabbing" />

            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-900/8">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  {activePass ? 'Active Event Pass' : 'Generate Pass'}
                </h2>
                <p className="text-xs text-slate-500">
                  {activePass
                    ? 'Show this QR or 6-digit code + PIN at the desk'
                    : 'Encrypts a fresh Merkle bundle wrapped with your PIN'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActivePass(null);
                  onClose();
                }}
                aria-label="Close pass sheet"
                className="w-9 h-9 rounded-full bg-slate-900/6 hover:bg-slate-900/12 flex items-center justify-center text-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {activePass ? (
              <div className="py-5 space-y-4">
                <div className="rounded-[24px] bg-white border border-slate-900/10 p-5 text-center shadow-sm">
                  <div className="flex items-center justify-between text-xs mb-3">
                    <span className="font-medium text-slate-700 truncate">
                      {activePass.eventName}
                    </span>
                    <span
                      className={`font-mono text-[10px] uppercase tracking-wider font-semibold ${
                        activePass.status === 'active'
                          ? 'text-emerald-700'
                          : 'text-rose-600'
                      }`}
                    >
                      {activePass.status}
                    </span>
                  </div>

                  <div className="inline-block p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <QRCodeSVG
                      value={JSON.stringify({
                        passId: activePass.id,
                        shortCode: activePass.shortCode,
                        root: activePass.merkleRoot.slice(0, 16),
                      })}
                      size={172}
                      fgColor="#0B0B0C"
                      bgColor="#F8FAFC"
                    />
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 text-left">
                    <div className="rounded-2xl bg-slate-100/80 p-3">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                        Short Code
                      </span>
                      <div className="flex items-center justify-between mt-0.5">
                        <span className="font-mono text-lg font-bold tracking-widest text-slate-900 tabular">
                          {activePass.shortCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(activePass.shortCode);
                            toast.success('Short code copied');
                          }}
                          aria-label="Copy short code"
                          className="text-slate-500 hover:text-slate-900 cursor-pointer"
                        >
                          <Copy size={15} />
                        </button>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-slate-100/80 p-3">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                        Time Left
                      </span>
                      <div className="font-hud text-lg font-bold text-slate-900 tabular mt-0.5">
                        {activePass.status === 'revoked'
                          ? 'REVOKED'
                          : formatRemaining(activePass.expiresAt, nowMs)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    <span>Root {shortHash(activePass.merkleRoot)}</span>
                    <span>{activePass.docCiphertexts.length} encrypted docs</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={activePass.status !== 'active'}
                    onClick={() => handleRevoke(activePass.id)}
                    className="h-11 rounded-full border border-rose-500/35 bg-rose-50 text-rose-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-rose-100 disabled:opacity-45 cursor-pointer"
                  >
                    <Prohibit size={15} weight="bold" />
                    <span>Revoke pass</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleVerifyInOrganizer(activePass)}
                    className="h-11 rounded-full bg-slate-900 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-slate-800 cursor-pointer"
                  >
                    <span>Test in Scanner</span>
                    <ArrowUpRight size={14} weight="bold" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setActivePass(null)}
                  className="w-full py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Create another pass
                </button>
              </div>
            ) : (
              <div className="py-4 space-y-4">
                {/* Event select */}
                <div>
                  <label
                    htmlFor="pass-event-select"
                    className="block font-mono text-[10px] uppercase tracking-wider text-slate-500 mb-1.5"
                  >
                    Target Event
                  </label>
                  <select
                    id="pass-event-select"
                    value={eventId}
                    onChange={(e) => setEventId(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-2xl bg-white border border-slate-900/12 text-sm font-medium text-slate-900"
                  >
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.name} ({ev.date})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Expiry segmented control */}
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-slate-500 mb-1.5">
                    Pass Expiry
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {TTL_OPTIONS.map((opt) => (
                      <button
                        key={opt.minutes}
                        type="button"
                        onClick={() => setTtlMinutes(opt.minutes)}
                        className={`h-10 rounded-2xl text-xs font-semibold border transition-colors cursor-pointer ${
                          ttlMinutes === opt.minutes
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-900/10 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* PIN Display & Keypad */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                      Set 4–6 Digit Unlock PIN
                    </span>
                    <span className="font-mono text-xs text-slate-700 tabular">
                      {pin.length}/6 digits
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mb-2">
                    You&apos;ll need to tell this PIN to the person checking you in.
                  </p>

                  <div className="flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-2xl bg-white border border-slate-900/10 mb-3">
                    {Array.from({ length: 6 }).map((_, idx) => {
                      const filled = idx < pin.length;
                      return (
                        <span
                          key={idx}
                          className={`w-9 h-10 rounded-xl flex items-center justify-center font-mono text-lg font-bold border transition-all ${
                            filled
                              ? 'bg-slate-900 text-mint border-slate-900'
                              : idx < 4
                                ? 'bg-slate-50 border-slate-300 text-slate-300'
                                : 'bg-slate-50/50 border-dashed border-slate-200 text-slate-200'
                          }`}
                        >
                          {filled ? pin[idx] : '•'}
                        </span>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', 'DEL'].map(
                      (key) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            if (key === 'CLR') setPin('');
                            else if (key === 'DEL') setPin((p) => p.slice(0, -1));
                            else setPin((p) => (p.length < 6 ? p + key : p));
                          }}
                          aria-label={key === 'DEL' ? 'Delete digit' : key === 'CLR' ? 'Clear PIN' : `Digit ${key}`}
                          className="h-11 rounded-2xl bg-white border border-slate-900/10 text-sm font-semibold text-slate-800 hover:bg-slate-100 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
                        >
                          {key === 'DEL' ? <Backspace size={18} /> : key}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={generating || pin.length < 4}
                  onClick={handleGenerate}
                  className="w-full h-12 rounded-full bg-slate-900 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-slate-800 disabled:opacity-45 transition-colors cursor-pointer"
                >
                  <ShieldCheck size={18} weight="fill" className="text-mint" />
                  <span>{generating ? 'Wrapping key & signing…' : 'Generate Encrypted Pass'}</span>
                </button>
              </div>
            )}

            {/* Pass History List */}
            <div className="mt-2 pt-4 border-t border-slate-900/10">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  Pass History ({passes.length})
                </h3>
                <span className="font-mono text-[10px] text-slate-400">
                  Synced locally
                </span>
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {passes.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl bg-white/80 border border-slate-900/8 p-3 flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => setActivePass(p)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-900 tabular">
                          {p.shortCode}
                        </span>
                        <span className="text-xs text-slate-700 truncate">
                          {p.eventName}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                        <Clock size={12} />
                        <span className="tabular">
                          {p.status === 'active'
                            ? `${formatRemaining(p.expiresAt, nowMs)} left`
                            : p.status}
                        </span>
                        {p.demoPinHint && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-[10px]">PIN {p.demoPinHint}</span>
                          </>
                        )}
                      </div>
                    </button>

                    {p.status === 'active' ? (
                      <button
                        type="button"
                        onClick={() => handleRevoke(p.id)}
                        className="px-2.5 py-1 rounded-full text-[11px] font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 transition-colors cursor-pointer shrink-0"
                      >
                        Revoke
                      </button>
                    ) : (
                      <span className="font-mono text-[10px] uppercase text-slate-400 shrink-0">
                        {p.status}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
