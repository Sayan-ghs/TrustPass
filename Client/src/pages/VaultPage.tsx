import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Bank, ShieldCheck } from '@phosphor-icons/react';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { VaultDocument, VerificationStatusInfo } from '../types';
import { AccountMenu } from '../components/AccountMenu';
import { VerificationBadge } from '../components/VerificationBadge';
import { DocGrid } from '../student/DocGrid';
import { UploadZone } from '../student/UploadZone';

/**
 * Account-level Vault Page (/vault):
 * Lists all documents in the student's permanent vault via GET /api/vault,
 * supports adding self-declared docs, connecting DigiLocker, and deleting docs.
 */
export const VaultPage: React.FC = () => {
  const { user } = useAuth();
  const [vault, setVault] = useState<VaultDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [verificationInfo, setVerificationInfo] = useState<VerificationStatusInfo | null>(null);
  const [digilockerMode, setDigilockerMode] = useState<'mock' | 'real'>('mock');
  const [connecting, setConnecting] = useState(false);
  const [selectedDocType, setSelectedDocType] = useState('aadhaar');
  const [callLetterMode, setCallLetterMode] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const loadVault = useCallback(async () => {
    setLoading(true);
    try {
      const [vaultRes, verRes] = await Promise.all([
        api.getVault(),
        api.getVerificationStatus(),
      ]);
      if (vaultRes.success && vaultRes.data) setVault(vaultRes.data);
      if (verRes.success && verRes.data) setVerificationInfo(verRes.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load vault');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVault();
    api
      .getDigilockerConfig()
      .then((r) => {
        if (r.success && r.data?.mode) setDigilockerMode(r.data.mode);
      })
      .catch(() => {});
  }, [loadVault]);

  const handleDeleteDoc = async (docId: string) => {
    const remainingLeaves = vault.filter((d) => d.id !== docId).map((d) => d.sha256);
    const res = await api.deleteVaultDoc(docId, remainingLeaves);
    if (res.success) {
      setVault((prev) => prev.filter((d) => d.id !== docId));
      toast.success('Document removed from vault');
      const verRes = await api.getVerificationStatus();
      if (verRes.success && verRes.data) setVerificationInfo(verRes.data);
    }
  };

  const handleConnectDigilocker = async () => {
    setConnecting(true);
    try {
      const res = await api.connectDigilocker();
      if (!res.success || !res.data?.url) {
        throw new Error(res.error || 'Could not start DigiLocker connection');
      }
      window.location.assign(res.data.url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'DigiLocker connection failed');
      setConnecting(false);
    }
  };

  return (
    <div className="min-h-screen student-backdrop text-slate-900">
      <header className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/student"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full backdrop-blur-xl bg-white/65 border border-white/75 text-xs font-medium text-slate-800 hover:bg-white shadow-sm"
          >
            <ArrowLeft size={14} />
            <span>Dashboard</span>
          </Link>
          <div className="inline-flex items-center gap-2">
            <ShieldCheck size={18} weight="fill" className="text-emerald-600" />
            <span className="text-sm font-semibold">Personal Vault</span>
          </div>
        </div>
        <AccountMenu variant="light" />
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-[420px_minmax(0,1fr)] gap-6 items-start">
        <div className="space-y-4">
          <div className="backdrop-blur-2xl bg-white/60 border border-white/75 rounded-[24px] p-5 space-y-3 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-lg font-semibold">Identity Verification</h1>
              <VerificationBadge info={verificationInfo} fallbackStatus={user?.verificationStatus} />
            </div>
            <p className="text-xs text-slate-600">
              Your vault is permanent across all events. Connect DigiLocker once to earn a Verified
              badge, or add self-declared documents below.
            </p>
            <button
              type="button"
              disabled={connecting}
              onClick={() => void handleConnectDigilocker()}
              className="w-full h-10 rounded-full bg-slate-900 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              <Bank size={15} className="text-mint" />
              <span>{connecting ? 'Connecting…' : 'Connect with DigiLocker'}</span>
              {digilockerMode === 'mock' && (
                <span className="px-1.5 py-0.5 rounded bg-amber-400/25 text-amber-200 font-mono text-[9px] uppercase">
                  Demo mode
                </span>
              )}
            </button>
          </div>

          <UploadZone
            selectedDocType={selectedDocType}
            onDocTypeChange={setSelectedDocType}
            callLetterMode={callLetterMode}
            onCallLetterModeChange={setCallLetterMode}
            existingHashes={vault.map((d) => d.sha256)}
            holderName={user?.name || 'Student'}
            onUploaded={(doc) => {
              setVault((prev) => [
                doc,
                ...prev.filter((d) => d.id !== doc.id && d.sha256 !== doc.sha256),
              ]);
            }}
            onParsedEventCreated={() => {}}
            fileInputRef={fileInputRef}
            cameraInputRef={cameraInputRef}
          />
        </div>

        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-base font-semibold">All Vault Documents ({vault.length})</h2>
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
              AES-256-GCM · SHA-256
            </span>
          </div>
          {loading ? (
            <div className="h-40 rounded-[28px] bg-white/50 animate-pulse" />
          ) : (
            <DocGrid docs={vault} onDelete={handleDeleteDoc} />
          )}
        </section>
      </main>
    </div>
  );
};
