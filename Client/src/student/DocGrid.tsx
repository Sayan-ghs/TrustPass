import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trash, ShieldCheck, WarningCircle, LockSimple } from '@phosphor-icons/react';
import { shortHash } from '../crypto';
import { DOC_CARD_PALETTE } from '../components/DocCard';
import type { VaultDocument } from '../types';

interface DocGridProps {
  docs: VaultDocument[];
  onDelete: (docId: string) => void;
}

/**
 * Vault document grid displaying encrypted local records with trust badge, size, hash, and delete action.
 */
export const DocGrid: React.FC<DocGridProps> = ({ docs, onDelete }) => {
  if (docs.length === 0) {
    return (
      <div className="backdrop-blur-2xl bg-white/45 border border-white/60 rounded-[28px] p-8 text-center">
        <LockSimple size={28} className="mx-auto text-slate-400" />
        <p className="text-sm font-medium text-slate-800 mt-2">Your encrypted vault is empty</p>
        <p className="text-xs text-slate-500 mt-1">
          Upload your Aadhaar, PAN, or marksheets above to generate a verified pass.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <AnimatePresence mode="popLayout">
        {docs.map((doc) => {
          const accentHex = DOC_CARD_PALETTE[doc.color || 'slate'];
          const verified = doc.trustLevel === 'issuer_verified';

          return (
            <motion.article
              key={doc.id}
              layout
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.2 }}
              className="backdrop-blur-2xl bg-white/55 border border-white/75 rounded-[22px] p-4 shadow-[0_14px_34px_rgba(80,90,140,0.12)] flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    aria-hidden="true"
                    className="w-9 h-11 rounded-[10px] shrink-0 flex items-center justify-center text-white text-[10px] font-mono uppercase"
                    style={{ backgroundColor: accentHex }}
                  >
                    {doc.type.slice(0, 3)}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 truncate">
                      {doc.title}
                    </h3>
                    <div className="flex items-center gap-1.5 text-[11px] mt-0.5">
                      {verified ? (
                        <ShieldCheck size={13} weight="fill" className="text-emerald-600 shrink-0" />
                      ) : (
                        <WarningCircle size={13} weight="fill" className="text-amber-500 shrink-0" />
                      )}
                      <span
                        className={`font-medium ${
                          verified ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {verified ? 'Issuer verified' : 'Self declared'}
                      </span>
                      {doc.source === 'digilocker' && (
                        <span className="ml-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-800 font-mono text-[9px] uppercase tracking-wider">
                          From DigiLocker
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onDelete(doc.id)}
                  aria-label={`Delete ${doc.title}`}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                >
                  <Trash size={15} />
                </button>
              </div>

              <div className="text-xs text-slate-600 space-y-1">
                <p className="truncate">{doc.metadata.holderName} · {doc.metadata.idNumber}</p>
                <p className="text-[11px] text-slate-500 truncate">
                  {doc.metadata.previewSummary || doc.metadata.issuer}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-900/8 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-500 tabular">
                <span>{Math.max(1, Math.round(doc.sizeBytes / 1024))} KB</span>
                <span>{shortHash(doc.sha256)}</span>
              </div>
            </motion.article>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
