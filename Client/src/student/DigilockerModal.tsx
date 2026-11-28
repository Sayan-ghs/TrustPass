import React, { useCallback, useEffect, useState } from 'react';
import { X, ShieldCheck, CheckCircle, WarningCircle } from '@phosphor-icons/react';
import toast from 'react-hot-toast';
import { buildMerkle, encrypt, generatePassKey } from '../crypto';
import { api } from '../lib/api';
import type { DigilockerIssuedDoc, VaultDocument } from '../types';

type ItemProgress = 'Fetching' | 'Hashing' | 'Encrypting' | 'Added' | 'Error';

interface DigilockerModalProps {
  open: boolean;
  onClose: () => void;
  existingVault: VaultDocument[];
  holderName: string;
  onImported: (docs: VaultDocument[]) => void;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const DigilockerModal: React.FC<DigilockerModalProps> = ({
  open,
  onClose,
  existingVault,
  holderName,
  onImported,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [documents, setDocuments] = useState<DigilockerIssuedDoc[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [importing, setImporting] = useState(false);
  const [progressMap, setProgressMap] = useState<Record<string, ItemProgress>>({});

  const loadDocs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getDigilockerDocuments();
      if (!res.success || !res.data) {
        throw new Error(res.error || 'Could not load DigiLocker documents');
      }
      const docs = res.data.documents || [];
      setDocuments(docs);
      setSelectedIds(new Set(docs.slice(0, 3).map((d) => d.docId)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load DigiLocker documents');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void loadDocs();
    }
  }, [open, loadDocs]);

  if (!open) return null;

  const toggleId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === documents.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(documents.map((d) => d.docId)));
    }
  };

  const handleImport = async () => {
    const ids = [...selectedIds];
    if (ids.length === 0) {
      toast.error('Select at least one document to import');
      return;
    }

    setImporting(true);
    const initialProgress: Record<string, ItemProgress> = {};
    ids.forEach((id) => {
      initialProgress[id] = 'Fetching';
    });
    setProgressMap(initialProgress);

    try {
      const res = await api.importDigilockerDocuments(ids);
      if (!res.success || !res.data) {
        throw new Error(res.error || 'Import failed');
      }

      const importedDocs: VaultDocument[] = [];
      let runningLeaves = existingVault.map((d) => d.sha256);

      for (const item of res.data.items) {
        let bytes: Uint8Array | null = null;
        try {
          setProgressMap((p) => ({ ...p, [item.docId]: 'Hashing' }));
          bytes = base64ToUint8Array(item.fileBase64);
          const digest = await sha256Hex(bytes);

          setProgressMap((p) => ({ ...p, [item.docId]: 'Encrypting' }));
          const docKey = await generatePassKey();
          const enc = await encrypt(item.fileBase64, docKey);
          runningLeaves = [...runningLeaves.filter((h) => h !== digest), digest];
          const tree = await buildMerkle(runningLeaves);

          const addRes = await api.addVaultDoc({
            type: item.type,
            title: item.title,
            ciphertext: enc.ciphertext,
            iv: enc.iv,
            sha256: digest,
            merkleRoot: tree.root,
            leaves: tree.leaves,
            sizeBytes: bytes.byteLength,
            trustLevel: 'issuer_verified',
            source: 'digilocker',
            importToken: item.importToken,
            metadata: {
              holderName: item.metadata?.name || holderName,
              idNumber: item.docId,
              issuer: item.issuerId,
              issueDate: item.metadata?.issuedOn || new Date().toISOString().slice(0, 10),
              fileName: `${item.type}.pdf`,
              mimeType: item.mimeType || 'application/pdf',
              previewSummary: 'Imported from DigiLocker',
            },
          });

          if (!addRes.success || !addRes.data) {
            throw new Error(addRes.error || `Failed to seal ${item.title}`);
          }

          importedDocs.push(addRes.data);
          setProgressMap((p) => ({ ...p, [item.docId]: 'Added' }));
        } catch (docErr) {
          setProgressMap((p) => ({ ...p, [item.docId]: 'Error' }));
          toast.error(docErr instanceof Error ? docErr.message : `Failed to import ${item.title}`);
        } finally {
          // Clear plaintext bytes from memory
          if (bytes) bytes.fill(0);
          bytes = null;
        }
      }

      if (importedDocs.length > 0) {
        toast.success(`Imported ${importedDocs.length} issuer-verified document(s) from DigiLocker`);
        onImported(importedDocs);
        onClose();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'DigiLocker import failed');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Import documents from DigiLocker"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-[28px] bg-[#F7F8FC] border border-white text-slate-900 shadow-2xl p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck size={20} weight="fill" className="text-emerald-600" />
            <div>
              <h2 className="text-base font-semibold">Import from DigiLocker</h2>
              <p className="text-xs text-slate-500">
                Simulated demo connection · Documents are encrypted in your browser
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full bg-slate-200/70 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {loading && (
          <div className="py-8 text-center text-xs text-slate-500">
            Loading issued documents…
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-xs text-rose-700 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5">
              <WarningCircle size={16} /> {error}
            </span>
            <button
              type="button"
              onClick={() => void loadDocs()}
              className="px-3 py-1 rounded-full bg-rose-600 text-white font-medium cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && documents.length === 0 && (
          <div className="py-8 text-center text-xs text-slate-500">
            No issued documents found in this DigiLocker account.
          </div>
        )}

        {!loading && !error && documents.length > 0 && (
          <>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 font-medium">
                {selectedIds.size} of {documents.length} selected
              </span>
              <button
                type="button"
                onClick={toggleAll}
                className="text-emerald-700 font-medium hover:underline cursor-pointer"
              >
                {selectedIds.size === documents.length ? 'Deselect all' : 'Select all'}
              </button>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {documents.map((doc) => {
                const checked = selectedIds.has(doc.docId);
                const progress = progressMap[doc.docId];
                return (
                  <label
                    key={doc.docId}
                    className={`flex items-center justify-between gap-3 p-3 rounded-2xl border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-emerald-50/70 border-emerald-300'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={importing}
                        onChange={() => toggleId(doc.docId)}
                        className="rounded accent-emerald-600"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {doc.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {doc.issuer} {doc.issuedOn ? `· Issued ${doc.issuedOn}` : ''}
                        </p>
                      </div>
                    </div>

                    {progress && (
                      <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-900 text-white shrink-0 inline-flex items-center gap-1">
                        {progress === 'Added' && <CheckCircle size={11} weight="fill" className="text-mint" />}
                        {progress}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>

            <button
              type="button"
              disabled={importing || selectedIds.size === 0}
              onClick={() => void handleImport()}
              className="w-full h-11 rounded-full bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {importing
                ? 'Importing & Encrypting…'
                : `Import ${selectedIds.size} Selected Document(s)`}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
