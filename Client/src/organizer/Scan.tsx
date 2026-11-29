import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Scanner as QrCameraScanner } from '@yudiel/react-qr-scanner';
import {
  Camera,
  CheckCircle,
  WarningCircle,
  XCircle,
  LockOpen,
  ShieldWarning,
  Flag,
  Check,
  Prohibit,
  Eye,
} from '@phosphor-icons/react';
import toast from 'react-hot-toast';
import { api, USE_MOCK } from '../lib/api';
import { connectSocket, joinPassRoom } from '../lib/socket';
import { decryptToText, shortHash, unwrapKey } from '../crypto';
import type {
  CheckInEntry,
  DecisionStatus,
  EventItem,
  PassArtifact,
  VerificationResult,
} from '../types';

interface ScanProps {
  events: EventItem[];
  initialCode?: string;
  initialPin?: string;
  onDecisionLogged: (entry: CheckInEntry) => void;
}

interface DecryptedDocView {
  docId: string;
  title: string;
  trustLevel: string;
  holderName: string;
  idNumber: string;
  issuer: string;
  issueDate: string;
  previewSummary: string;
  sha256: string;
}

/**
 * Organizer SCAN tab:
 * - Live QR scanner (@yudiel/react-qr-scanner) + manual short code & PIN inputs
 * - Live synced passes selector for instant Student-to-Organizer testing
 * - Six animated cryptographic verification check stamps
 * - Real Web Crypto PIN unwrap & AES-GCM document decryption viewer
 * - Tamper simulation with red glitch shake + Approve / Flag / Reject decisions
 */
export const Scan: React.FC<ScanProps> = ({
  events,
  initialCode = '',
  initialPin = '',
  onDecisionLogged,
}) => {
  const [selectedEventId, setSelectedEventId] = useState(events[0]?.id || '');
  const [cameraActive, setCameraActive] = useState(false);
  const [codeInput, setCodeInput] = useState(initialCode || (USE_MOCK ? '842916' : ''));
  const [pinInput, setPinInput] = useState(initialPin || (USE_MOCK ? '2468' : ''));
  const [availablePasses, setAvailablePasses] = useState<PassArtifact[]>([]);
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [decryptedDocs, setDecryptedDocs] = useState<DecryptedDocView[]>([]);
  const [decryptError, setDecryptError] = useState<string | null>(null);
  const [tamperMode, setTamperMode] = useState(false);
  const [tamperShakeKey, setTamperShakeKey] = useState(0);
  const [note, setNote] = useState('');
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [reviewedSelfDeclared, setReviewedSelfDeclared] = useState(false);
  const [accessRequests, setAccessRequests] = useState<
    Record<string, { id: string; status: 'pending' | 'granted' | 'denied'; requestedAt: string }>
  >({});
  const [requestingDocType, setRequestingDocType] = useState<string | null>(null);
  const [inspectedDocType, setInspectedDocType] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedEventId && events[0]?.id) {
      setSelectedEventId(events[0].id);
    }
  }, [events, selectedEventId]);

  const refreshAvailablePasses = async () => {
    if (!USE_MOCK) return;
    const res = await api.getMyPasses();
    if (res.success && res.data) {
      setAvailablePasses(res.data);
    }
  };

  useEffect(() => {
    void refreshAvailablePasses();
  }, []);

  // Live socket subscription for document access grant/deny updates on the currently unlocked pass
  useEffect(() => {
    if (USE_MOCK || !result?.pass?.id) return;
    const socket = connectSocket();
    if (!socket) return;

    void joinPassRoom(socket, result.pass.id).catch(() => {});

    socket.on(
      'access:granted',
      (payload: { requestId?: string; passId?: string; documentType?: string; respondedAt?: string }) => {
        if (payload.passId === result.pass.id && payload.documentType) {
          setAccessRequests((prev) => ({
            ...prev,
            [payload.documentType!]: {
              id: payload.requestId || prev[payload.documentType!]?.id || '',
              status: 'granted',
              requestedAt: payload.respondedAt || new Date().toISOString(),
            },
          }));
          toast.success(`Student granted access to ${payload.documentType}`);
        }
      }
    );

    socket.on(
      'access:denied',
      (payload: { requestId?: string; passId?: string; documentType?: string; respondedAt?: string }) => {
        if (payload.passId === result.pass.id && payload.documentType) {
          setAccessRequests((prev) => ({
            ...prev,
            [payload.documentType!]: {
              id: payload.requestId || prev[payload.documentType!]?.id || '',
              status: 'denied',
              requestedAt: payload.respondedAt || new Date().toISOString(),
            },
          }));
          toast.error(`Student denied access to ${payload.documentType}`);
        }
      }
    );

    return () => {
      socket.disconnect();
    };
  }, [result?.pass?.id]);

  const handleRequestAccess = async (docType: string) => {
    if (!result?.pass?.id) return;
    setRequestingDocType(docType);
    try {
      const res = await api.requestDocumentAccess(result.pass.id, docType);
      if (res.success && res.data?.request) {
        setAccessRequests((prev) => ({
          ...prev,
          [docType]: {
            id: res.data!.request.id,
            status: res.data!.request.status,
            requestedAt: res.data!.request.requestedAt,
          },
        }));
        toast.success(`Requested student consent for ${docType}`);
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error;
      toast.error(msg || (err instanceof Error ? err.message : 'Could not request access'));
    } finally {
      setRequestingDocType(null);
    }
  };

  const runVerification = async (
    targetCode: string,
    targetPin: string,
    simulateTamperFlag: boolean
  ) => {
    if (!targetCode.trim()) {
      toast.error('Enter or scan a pass short code');
      return;
    }
    setVerifying(true);
    setDecryptError(null);
    setDecryptedDocs([]);
    setReviewedSelfDeclared(false);
    try {
      const res = await api.verifyPass(
        targetCode.trim(),
        selectedEventId || undefined,
        simulateTamperFlag
      );
      if (!res.success || !res.data) {
        setResult(null);
        toast.error(res.error || 'Pass verification failed');
        return;
      }

      setResult(res.data);
      setAccessRequests(res.data.accessRequests || {});
      setInspectedDocType(null);
      if (simulateTamperFlag) {
        setTamperShakeKey((k) => k + 1);
      }

      // Attempt real Web Crypto PIN unwrap & AES-GCM document decryption if PIN provided
      if (targetPin.trim()) {
        try {
          const passKey = await unwrapKey(
            res.data.pass.wrappedPassKey,
            res.data.pass.salt,
            targetPin.trim()
          );
          const unlocked: DecryptedDocView[] = [];
          for (const doc of res.data.pass.docCiphertexts) {
            const plainJson = await decryptToText(doc.ciphertext, doc.iv, passKey);
            const parsed = JSON.parse(plainJson) as Partial<DecryptedDocView>;
            unlocked.push({
              docId: doc.docId,
              title: parsed.title || doc.title,
              trustLevel: doc.trustLevel,
              holderName: parsed.holderName || doc.metadata.holderName,
              idNumber: parsed.idNumber || doc.metadata.idNumber,
              issuer: parsed.issuer || doc.metadata.issuer,
              issueDate: parsed.issueDate || doc.metadata.issueDate,
              previewSummary: parsed.previewSummary || doc.metadata.previewSummary || '',
              sha256: doc.sha256,
            });
          }
          setDecryptedDocs(unlocked);
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          setDecryptError(
            msg.toLowerCase().includes('incorrect') || msg.toLowerCase().includes('pin')
              ? 'Incorrect PIN — documents remain encrypted'
              : 'Incorrect PIN — could not unwrap pass key'
          );
        }
      }
    } catch (err: any) {
      setResult(null);
      const serverMsg = err?.response?.data?.error;
      toast.error(serverMsg || (err instanceof Error ? err.message : 'Pass not found or expired'));
    } finally {
      setVerifying(false);
    }
  };

  // Auto-run when deep-linked from Student PassSheet ("Test in Scanner")
  useEffect(() => {
    if (initialCode) {
      setCodeInput(initialCode);
      if (initialPin) setPinInput(initialPin);
      void runVerification(initialCode, initialPin || '2468', false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode, initialPin]);

  const handleQrScan = (detectedCodes: Array<{ rawValue: string }>) => {
    const raw = detectedCodes?.[0]?.rawValue;
    if (!raw) return;
    let parsedCode = raw;
    try {
      const obj = JSON.parse(raw) as { shortCode?: string; passId?: string };
      parsedCode = obj.shortCode || obj.passId || raw;
    } catch {
      // Raw short code string
    }
    setCodeInput(parsedCode);
    setCameraActive(false);
    toast.success(`Scanned pass ${parsedCode}`);
    void runVerification(parsedCode, pinInput, tamperMode);
  };

  const handleDecision = async (decision: DecisionStatus) => {
    if (!result) return;
    setSubmittingDecision(true);
    try {
      const flags = result.checks
        .filter((c) => c.status !== 'pass')
        .map((c) => `${c.label}: ${c.detail}`);
      const res = await api.submitDecision(result.pass.id, {
        decision,
        flags,
        note: note.trim(),
      });
      if (!res.success || !res.data) {
        throw new Error(res.error || 'Could not log decision');
      }
      onDecisionLogged(res.data);
      setNote('');
      toast.success(`Candidate ${decision.toUpperCase()} · Live check-in board updated`);
    } catch (err: any) {
      const serverMsg = err?.response?.data?.error;
      toast.error(serverMsg || (err instanceof Error ? err.message : 'Failed to log decision'));
    } finally {
      setSubmittingDecision(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[400px_minmax(0,1fr)] gap-6 items-start">
      {/* LEFT: QR Scanner + Manual Short Code & PIN Input */}
      <div className="rounded-[18px] bg-[#111215]/90 border border-white/12 p-5 space-y-5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-amber">
              Desk Terminal
            </p>
            <h2 className="font-hud text-2xl uppercase tracking-wider text-white mt-0.5">
              Scan Pass
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCameraActive((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-mono text-[11px] uppercase tracking-wider border transition-colors cursor-pointer ${
              cameraActive
                ? 'bg-rose/15 border-rose/45 text-rose'
                : 'bg-white/5 border-white/15 text-white hover:border-amber'
            }`}
          >
            <Camera size={14} />
            <span>{cameraActive ? 'Stop Cam' : 'Live QR Cam'}</span>
          </button>
        </div>

        {/* Camera QR Scanner Viewport */}
        {cameraActive && (
          <div className="rounded-[14px] overflow-hidden border border-amber/40 bg-black aspect-square relative">
            <QrCameraScanner
              onScan={handleQrScan}
              onError={() => {
                toast.error('Camera unavailable in this browser; use manual short code below');
                setCameraActive(false);
              }}
            />
            <div className="absolute bottom-2 inset-x-2 text-center font-mono text-[10px] uppercase tracking-wider bg-black/75 text-amber py-1 rounded">
              Align Student TrustPass QR
            </div>
          </div>
        )}

        {/* Active Event Context */}
        <div>
          <label
            htmlFor="scan-event-select"
            className="block font-mono text-[10px] uppercase tracking-wider text-mute mb-1.5"
          >
            Desk Event Context
          </label>
          <select
            id="scan-event-select"
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="w-full h-10 px-3 rounded-[10px] bg-black/60 border border-white/15 text-xs text-white focus:border-amber focus:outline-none"
          >
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.name} ({ev.date})
              </option>
            ))}
          </select>
        </div>

        {/* Manual Short Code + PIN Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runVerification(codeInput, pinInput, tamperMode);
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="manual-short-code"
                className="block font-mono text-[10px] uppercase tracking-wider text-mute mb-1.5"
              >
                6-Digit Short Code
              </label>
              <input
                id="manual-short-code"
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="842916"
                className="w-full h-11 px-3 rounded-[10px] bg-black/60 border border-white/15 font-mono text-sm tracking-widest text-white tabular focus:border-amber focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="manual-pin"
                className="block font-mono text-[10px] uppercase tracking-wider text-mute mb-1.5"
              >
                Candidate PIN
              </label>
              <input
                id="manual-pin"
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Ask candidate for PIN"
                className="w-full h-11 px-3 rounded-[10px] bg-black/60 border border-white/15 font-mono text-sm tracking-widest text-white tabular focus:border-amber focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={verifying}
              className="flex-1 h-11 rounded-full bg-amber text-ink font-mono text-xs font-semibold uppercase tracking-wider hover:bg-amber/90 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {verifying ? 'Verifying Proofs…' : 'Verify & Unlock'}
            </button>
            <button
              type="button"
              onClick={() => {
                const nextTamper = !tamperMode;
                setTamperMode(nextTamper);
                void runVerification(codeInput, pinInput, nextTamper);
              }}
              className={`h-11 px-3.5 rounded-full font-mono text-[10px] uppercase tracking-wider border transition-colors cursor-pointer whitespace-nowrap ${
                tamperMode
                  ? 'bg-rose/20 border-rose text-rose'
                  : 'bg-white/5 border-white/15 text-white/75 hover:border-rose/60 hover:text-rose'
              }`}
            >
              {tamperMode ? 'Tamper On' : 'Sim Tamper'}
            </button>
          </div>
        </form>

        {/* Synced Local Passes Quick Picker */}
        <div className="pt-3 border-t border-white/10 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-mute">
              Synced Local Passes
            </span>
            <button
              type="button"
              onClick={() => void refreshAvailablePasses()}
              className="font-mono text-[10px] uppercase tracking-wider text-mint hover:underline cursor-pointer"
            >
              Refresh
            </button>
          </div>
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {availablePasses.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setCodeInput(p.shortCode);
                  if (p.demoPinHint) setPinInput(p.demoPinHint);
                  setTamperMode(false);
                  void runVerification(p.shortCode, p.demoPinHint || pinInput, false);
                }}
                className="w-full text-left px-3 py-2 rounded-[10px] bg-black/45 border border-white/10 hover:border-mint/50 transition-colors flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="font-mono text-xs text-white tabular">
                    {p.shortCode}{' '}
                    <span className="text-mute">· {p.candidateName}</span>
                  </div>
                  <div className="font-mono text-[10px] text-white/50 truncate">
                    {p.eventName} {p.demoPinHint ? `· PIN ${p.demoPinHint}` : ''}
                  </div>
                </div>
                <span
                  className={`font-mono text-[9px] uppercase tracking-wider shrink-0 ${
                    p.status === 'active' ? 'text-mint' : 'text-rose'
                  }`}
                >
                  {p.status}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* RIGHT: Six Automated Checks + Decrypted Document Viewer + Decision Bar */}
      <div className="space-y-5">
        {!result ? (
          <div className="rounded-[18px] bg-[#111215]/90 border border-white/12 p-10 text-center space-y-3">
            <p className="font-mono text-[11px] uppercase tracking-widest text-amber">
              Awaiting Pass Scan
            </p>
            <h3 className="font-hud text-3xl uppercase tracking-wider text-white">
              Ready to Verify
            </h3>
            <p className="text-sm text-mute max-w-md mx-auto">
              Scan a student QR pass or verify preloaded pass{' '}
              <span className="font-mono text-white">842916</span> (PIN{' '}
              <span className="font-mono text-white">2468</span>) to inspect all six cryptographic checks and unlock encrypted documents.
            </p>
          </div>
        ) : (
          <>
            {/* Verification Header & Six Animated Check Stamps */}
            <div
              key={tamperShakeKey}
              className={`rounded-[18px] bg-[#111215]/90 border p-5 md:p-6 space-y-5 ${
                result.allClear
                  ? 'border-mint/35'
                  : 'border-rose/60 animate-glitch-shake'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-white/10">
                <div>
                  <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-mute">
                    <span>Pass {result.pass.shortCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>Root {shortHash(result.pass.merkleRoot)}</span>
                  </div>
                  <h3 className="text-xl font-semibold text-white mt-1">
                    {result.pass.candidateName}
                  </h3>
                  <p className="text-xs text-mute mt-0.5">{result.pass.eventName}</p>
                </div>

                <div
                  className={`px-3.5 py-2 rounded-[10px] border font-hud text-lg uppercase tracking-wider ${
                    result.allClear
                      ? 'bg-mint/12 border-mint/40 text-mint'
                      : 'bg-rose/15 border-rose/50 text-rose'
                  }`}
                >
                  {result.allClear ? 'ALL CLEAR' : 'INTEGRITY ALERT'}
                </div>
              </div>

              {/* Six Check Rows */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {result.checks.map((chk, idx) => {
                  const isPass = chk.status === 'pass';
                  const isWarn = chk.status === 'warn';
                  return (
                    <motion.div
                      key={chk.id}
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.07, duration: 0.22 }}
                      className={`rounded-[12px] p-3 border flex items-start gap-2.5 ${
                        isPass
                          ? 'bg-mint/[0.04] border-mint/20'
                          : isWarn
                            ? 'bg-amber/[0.06] border-amber/30'
                            : 'bg-rose/[0.1] border-rose/50'
                      }`}
                    >
                      <div className="mt-0.5 shrink-0">
                        {isPass && <CheckCircle size={17} weight="fill" className="text-mint" />}
                        {isWarn && <WarningCircle size={17} weight="fill" className="text-amber" />}
                        {!isPass && !isWarn && (
                          <XCircle size={17} weight="fill" className="text-rose" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-mono text-[11px] uppercase tracking-wider text-white font-semibold">
                          {chk.label}
                        </div>
                        <p className="text-xs text-white/65 mt-0.5 leading-snug">
                          {chk.detail}
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
              </div>

              {/* Document Trust Summary (Government verified vs Self declared) */}
              {result.pass.docCiphertexts.length > 0 && (
                <div className="rounded-[12px] bg-black/40 border border-white/10 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-mute">
                    <span>Committed Documents ({result.pass.docCiphertexts.length})</span>
                    {result.pass.candidateVerificationStatus && (
                      <span
                        className={
                          result.pass.candidateVerificationStatus === 'verified'
                            ? 'text-mint'
                            : result.pass.candidateVerificationStatus === 'partial'
                              ? 'text-amber'
                              : 'text-white/60'
                        }
                      >
                        Profile: {result.pass.candidateVerificationStatus}
                      </span>
                    )}
                  </div>
                  <div className="space-y-2">
                    {result.pass.docCiphertexts.map((doc) => {
                      const isGov = doc.trustLevel === 'issuer_verified';
                      const reqState = accessRequests[doc.type]?.status;
                      return (
                        <div
                          key={doc.docId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/35 border border-white/8 px-3 py-2"
                        >
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                              isGov
                                ? 'bg-mint/10 border-mint/40 text-mint'
                                : 'bg-amber/10 border-amber/40 text-amber'
                            }`}
                          >
                            <span>{doc.title}</span>
                            <span className="font-mono text-[9px] uppercase tracking-wider opacity-85">
                              · {isGov ? 'Government verified' : 'Self declared'}
                            </span>
                          </span>

                          <div className="flex items-center gap-2">
                            {reqState === 'pending' ? (
                              <span className="font-mono text-[10px] uppercase tracking-wider text-amber px-2.5 py-1 rounded-full bg-amber/10 border border-amber/30">
                                Pending student response…
                              </span>
                            ) : reqState === 'granted' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setInspectedDocType((cur) => (cur === doc.type ? null : doc.type))
                                }
                                className="font-mono text-[10px] uppercase tracking-wider text-ink bg-mint px-2.5 py-1 rounded-full font-semibold cursor-pointer"
                              >
                                {inspectedDocType === doc.type ? 'Hide detail' : 'Granted — View'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={requestingDocType === doc.type}
                                onClick={() => void handleRequestAccess(doc.type)}
                                className="font-mono text-[10px] uppercase tracking-wider text-white/85 hover:text-amber border border-white/20 hover:border-amber px-2.5 py-1 rounded-full cursor-pointer disabled:opacity-50"
                              >
                                {requestingDocType === doc.type
                                  ? 'Requesting…'
                                  : reqState === 'denied'
                                    ? 'Denied · Request again'
                                    : 'Request'}
                              </button>
                            )}
                          </div>

                          {inspectedDocType === doc.type && reqState === 'granted' && (
                            <div className="w-full mt-1 pt-2 border-t border-white/10 text-[11px] text-white/80 font-mono space-y-0.5">
                              <p>Document type: {doc.type}</p>
                              <p>SHA-256: {doc.sha256 || 'Committed in Merkle root'}</p>
                              <p>
                                Decrypted preview:{' '}
                                {decryptedDocs.find((d) => d.docId === doc.docId)?.previewSummary ||
                                  'Enter Candidate PIN above to decrypt full payload in memory'}
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Decision Controls */}
              {(() => {
                const needsAck =
                  result.pass.docCiphertexts.some((d) => d.trustLevel !== 'issuer_verified') ||
                  result.checks.some((c) => c.status !== 'pass');
                return (
                  <div className="pt-3 border-t border-white/10 space-y-3">
                    {needsAck && (
                      <label className="flex items-center gap-2.5 text-xs text-amber cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={reviewedSelfDeclared}
                          onChange={(e) => setReviewedSelfDeclared(e.target.checked)}
                          className="rounded accent-amber"
                        />
                        <span>
                          I have reviewed the self-declared or flagged items above before approving.
                        </span>
                      </label>
                    )}
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Optional verifier desk note (logged in audit trail)…"
                      className="w-full h-10 px-3.5 rounded-[10px] bg-black/50 border border-white/12 text-xs text-white placeholder:text-white/30 focus:border-amber focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={submittingDecision || (needsAck && !reviewedSelfDeclared)}
                        onClick={() => handleDecision('approved')}
                        className="flex-1 min-w-[110px] h-10 rounded-full bg-mint text-ink font-mono text-xs font-semibold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 hover:bg-mint/90 disabled:opacity-45 cursor-pointer"
                      >
                        <Check size={15} weight="bold" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        disabled={submittingDecision}
                        onClick={() => handleDecision('flagged')}
                        className="flex-1 min-w-[110px] h-10 rounded-full bg-amber/15 border border-amber/50 text-amber font-mono text-xs font-semibold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 hover:bg-amber/25 cursor-pointer"
                      >
                        <Flag size={15} weight="bold" />
                        <span>Flag</span>
                      </button>
                      <button
                        type="button"
                        disabled={submittingDecision}
                        onClick={() => handleDecision('rejected')}
                        className="flex-1 min-w-[110px] h-10 rounded-full bg-rose/15 border border-rose/50 text-rose font-mono text-xs font-semibold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 hover:bg-rose/25 cursor-pointer"
                      >
                        <Prohibit size={15} weight="bold" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Decrypted Document Viewer */}
            <div className="rounded-[18px] bg-[#111215]/90 border border-white/12 p-5 md:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <LockOpen size={18} className="text-mint" />
                  <h4 className="font-mono text-xs uppercase tracking-wider text-white">
                    Decrypted Document Bundle ({decryptedDocs.length}/{result.pass.docCiphertexts.length})
                  </h4>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-mute inline-flex items-center gap-1">
                  <Eye size={13} /> Audited locally
                </span>
              </div>

              {decryptError ? (
                <div className="rounded-[12px] bg-rose/12 border border-rose/40 p-4 flex items-center gap-3 text-xs text-rose">
                  <ShieldWarning size={20} weight="fill" className="shrink-0" />
                  <div>
                    <p className="font-semibold">{decryptError}</p>
                    <p className="text-rose/80 mt-0.5">
                      Enter the candidate&apos;s PIN above and click Verify &amp; Unlock to decrypt document records in memory.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {decryptedDocs.map((doc) => {
                    const isTampered = result.tamperedDocId === doc.docId;
                    return (
                      <div
                        key={doc.docId}
                        className={`rounded-[12px] p-3.5 border space-y-1.5 ${
                          isTampered
                            ? 'bg-rose/15 border-rose text-rose animate-glitch-shake'
                            : 'bg-black/45 border-white/10 text-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold truncate">{doc.title}</span>
                          <span
                            className={`font-mono text-[9px] uppercase tracking-wider shrink-0 ${
                              isTampered
                                ? 'text-rose font-bold'
                                : doc.trustLevel === 'issuer_verified'
                                  ? 'text-mint'
                                  : 'text-amber'
                            }`}
                          >
                            {isTampered
                              ? 'ALTERED ✕'
                              : doc.trustLevel === 'issuer_verified'
                                ? 'Government verified ✓'
                                : 'Self declared !'}
                          </span>
                        </div>
                        <p className="text-xs text-white/75">
                          {doc.holderName} · <span className="font-mono">{doc.idNumber}</span>
                        </p>
                        <p className="text-[11px] text-mute">{doc.previewSummary}</p>
                        <div className="pt-1.5 border-t border-white/8 flex items-center justify-between font-mono text-[10px] text-white/45 tabular">
                          <span>{doc.issuer}</span>
                          <span>{shortHash(doc.sha256)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
