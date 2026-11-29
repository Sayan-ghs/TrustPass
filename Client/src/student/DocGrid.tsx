import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trash, LockSimple } from '@phosphor-icons/react';
import { shortHash } from '../crypto';
import { DocumentCardFactory } from '../components/documentCards/DocumentCardFactory';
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
          const verified = doc.trustLevel === 'issuer_verified';

          return (
            <motion.article
              key={doc.id}
              layout
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.2 }}
              className="backdrop-blur-2xl bg-white/55 border border-white/75 rounded-[22px] p-3 shadow-[0_14px_34px_rgba(80,90,140,0.12)] flex flex-col justify-between gap-2.5"
            >
              <DocumentCardFactory
                docType={doc.type}
                mode="preview"
                verified={verified}
                values={{
                  name: doc.metadata?.holderName || '',
                  dob: '',
                  idNumber: doc.metadata?.idNumber,
                  issuedOn: doc.metadata?.issueDate,
                  fileName: doc.metadata?.fileName,
                  fileSizeKB: doc.sizeBytes ? Math.max(1, Math.round(doc.sizeBytes / 1024)) : undefined,
                  notes: doc.metadata?.previewSummary,
                }}
              />

              <div className="px-1 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-500 tabular">
                <div className="flex items-center gap-2">
                  <span>{Math.max(1, Math.round(doc.sizeBytes / 1024))} KB</span>
                  <span>{shortHash(doc.sha256)}</span>
                  {doc.source === 'digilocker' && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-800 text-[9px]">
                      From DigiLocker
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(doc.id)}
                  aria-label={`Delete ${doc.title}`}
                  className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                >
                  <Trash size={14} />
                </button>
              </div>
            </motion.article>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
