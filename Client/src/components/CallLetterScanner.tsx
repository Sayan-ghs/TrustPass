import React, { useRef, useState } from 'react';
import {
  Camera,
  CloudArrowUp,
  ArrowClockwise,
  Plus,
  Trash,
  Sparkle,
  WarningCircle,
  Info,
} from '@phosphor-icons/react';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import type { EventItem, ParsedCallLetterDoc, ParsedCallLetterResult } from '../types';

export const SHARED_DOCUMENT_TYPES: Array<{ slug: string; label: string }> = [
  { slug: 'aadhaar', label: 'Aadhaar Card' },
  { slug: 'pan', label: 'PAN Card' },
  { slug: 'passport', label: 'Passport' },
  { slug: 'driving_license', label: 'Driving Licence' },
  { slug: 'marksheet_10', label: 'Class 10 Marksheet' },
  { slug: 'marksheet_12', label: 'Class 12 Marksheet' },
  { slug: 'degree_certificate', label: 'Degree / Semester Transcript' },
  { slug: 'photo', label: 'Passport Photo' },
  { slug: 'domicile', label: 'Domicile Certificate' },
  { slug: 'bonafide', label: 'Bonafide Certificate' },
  { slug: 'medical', label: 'Medical Fitness Certificate' },
  { slug: 'ncc_certificate', label: 'NCC Certificate' },
  { slug: 'experience_certificate', label: 'Experience Certificate' },
  { slug: 'resume', label: 'Resume / CV' },
  { slug: 'admit_card', label: 'Admit Card' },
  { slug: 'call_letter', label: 'Call Letter / Offer Letter' },
  { slug: 'other', label: 'Other Document' },
];

type ScanState = 'idle' | 'uploading' | 'reading' | 'success' | 'error';

interface CallLetterScannerProps {
  mode: 'student' | 'organizer';
  onStudentChecklistApply?: (result: {
    event: ParsedCallLetterResult['event'];
    requiredDocs: ParsedCallLetterDoc[];
  }) => void;
  onOrganizerEventCreated?: (event: EventItem) => void;
}

async function prepareImageForUpload(file: File, rotationDeg: number): Promise<File> {
  if (file.type === 'application/pdf') return file;
  const bitmap = await createImageBitmap(file);
  try {
    const rad = (rotationDeg * Math.PI) / 180;
    const swap = rotationDeg % 180 !== 0;
    const srcW = swap ? bitmap.height : bitmap.width;
    const srcH = swap ? bitmap.width : bitmap.height;
    const scale = Math.min(1, 2400 / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    // Skip re-encoding if already small and unrotated
    if (rotationDeg === 0 && scale === 1 && file.size <= 1.5 * 1024 * 1024 && file.type === 'image/jpeg') {
      return file;
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.translate(targetW / 2, targetH / 2);
    ctx.rotate(rad);
    const drawW = swap ? targetH : targetW;
    const drawH = swap ? targetW : targetH;
    ctx.drawImage(bitmap, -drawW / 2, -drawH / 2, drawW, drawH);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.88)
    );
    if (!blob) return file;
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'notice';
    return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
  } finally {
    bitmap.close();
  }
}

export const CallLetterScanner: React.FC<CallLetterScannerProps> = ({
  mode,
  onStudentChecklistApply,
  onOrganizerEventCreated,
}) => {
  const isDark = mode === 'organizer';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [scanState, setScanState] = useState<ScanState>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [source, setSource] = useState<'claude' | 'ocr_rules' | 'fallback'>('claude');
  const [fallbackUsed, setFallbackUsed] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [eventDetails, setEventDetails] = useState<ParsedCallLetterResult['event']>({
    name: '',
    organizer: '',
    date: '',
    venue: '',
    reportingTime: '',
  });
  const [rows, setRows] = useState<ParsedCallLetterDoc[]>([]);
  const [creatingEvent, setCreatingEvent] = useState(false);
  const [expandedEvidenceIdx, setExpandedEvidenceIdx] = useState<number | null>(null);

  const handleFileChosen = (file: File) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setRotation(0);
    setErrorMessage(null);
    setScanState('idle');
    if (file.type.startsWith('image/')) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl(null);
    }
  };

  const handleScan = async (fileToScan = selectedFile, rot = rotation) => {
    if (!fileToScan) {
      toast.error('Select a notice image or PDF first');
      return;
    }
    setScanState('uploading');
    setErrorMessage(null);
    try {
      const prepared = await prepareImageForUpload(fileToScan, rot);
      setScanState('reading');
      const res = await api.parseCallLetter(prepared);
      if (!res.success || !res.data) {
        throw new Error(res.error || 'Could not parse call letter');
      }
      const d = res.data;
      setSource(d.source);
      setFallbackUsed(Boolean(d.fallback));
      setWarnings(d.warnings || []);
      setEventDetails({
        name: d.event?.name || '',
        organizer: d.event?.organizer || '',
        date: d.event?.date || '',
        venue: d.event?.venue || '',
        reportingTime: d.event?.reportingTime || '',
      });
      setRows(d.requiredDocs || []);
      setScanState('success');
      toast.success(
        d.fallback || d.source !== 'claude'
          ? 'Loaded editable fallback checklist'
          : `Extracted ${d.requiredDocs.length} document requirements`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to scan notice';
      setErrorMessage(msg);
      setScanState('error');
      toast.error(msg);
    }
  };

  const updateRow = (idx: number, patch: Partial<ParsedCallLetterDoc>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const deleteRow = (idx: number) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const addRow = () => {
    setRows((prev) => [
      ...prev,
      {
        type: 'other',
        mandatory: true,
        copies: 1,
        notes: '',
        evidence: '',
        confidence: 'medium',
      },
    ]);
  };

  const handlePrimaryAction = async () => {
    if (rows.length === 0) {
      toast.error('Add at least one required document');
      return;
    }
    if (mode === 'student') {
      onStudentChecklistApply?.({ event: eventDetails, requiredDocs: rows });
      toast.success('Personal checklist updated');
      return;
    }

    const name = (eventDetails.name || '').trim() || 'Notice Verification Event';
    setCreatingEvent(true);
    try {
      const res = await api.createEvent({
        name,
        date: eventDetails.date || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
        venue: eventDetails.venue || undefined,
        requiredDocs: rows.map((r) => ({
          type: r.type,
          label:
            SHARED_DOCUMENT_TYPES.find((t) => t.slug === r.type)?.label ||
            r.type.replace(/_/g, ' '),
          mandatory: r.mandatory,
        })),
      });
      if (!res.success || !res.data) {
        throw new Error(res.error || 'Failed to create event');
      }
      toast.success(`Created "${res.data.name}"`);
      onOrganizerEventCreated?.(res.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create event');
    } finally {
      setCreatingEvent(false);
    }
  };

  const confidenceBadge = (conf: ParsedCallLetterDoc['confidence']) => {
    if (conf === 'high') {
      return isDark
        ? 'bg-mint/15 text-mint border-mint/40'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (conf === 'medium') {
      return isDark
        ? 'bg-amber/15 text-amber border-amber/40'
        : 'bg-amber-50 text-amber-700 border-amber-200';
    }
    return isDark
      ? 'bg-rose/15 text-rose border-rose/40'
      : 'bg-rose-50 text-rose-700 border-rose-200';
  };

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFileChosen(f);
          e.target.value = '';
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFileChosen(f);
          e.target.value = '';
        }}
      />

      {/* Dropzone */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) handleFileChosen(f);
        }}
        className={`rounded-[20px] border-2 border-dashed p-5 text-center transition-colors cursor-pointer ${
          dragging
            ? isDark
              ? 'border-amber bg-amber/10'
              : 'border-emerald-500 bg-emerald-50/70'
            : isDark
              ? 'border-white/15 bg-black/35 hover:border-amber/60'
              : 'border-slate-900/15 bg-white/45 hover:border-slate-900/35'
        }`}
      >
        <div className="flex flex-col items-center gap-2">
          <CloudArrowUp size={24} className={isDark ? 'text-amber' : 'text-slate-700'} />
          <p className={`text-sm font-medium ${isDark ? 'text-white' : 'text-slate-900'}`}>
            Drop call letter or event notice (PDF, JPEG, PNG, WebP · max 8 MB)
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
                isDark
                  ? 'bg-white/10 text-white hover:bg-white/20'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              Choose File
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                cameraInputRef.current?.click();
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                isDark
                  ? 'border border-white/20 text-white hover:border-amber'
                  : 'border border-slate-900/15 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Camera size={14} />
              <span>Take Photo</span>
            </button>
          </div>
        </div>
      </div>

      {/* Preview + Rotate + Scan */}
      {selectedFile && (
        <div
          className={`rounded-[18px] p-4 border space-y-3 ${
            isDark ? 'bg-black/45 border-white/12' : 'bg-white/75 border-slate-900/10'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className={`text-xs font-medium truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {selectedFile.name} ({Math.max(1, Math.round(selectedFile.size / 1024))} KB)
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {previewUrl && (
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs border cursor-pointer ${
                    isDark
                      ? 'border-white/20 text-white/85 hover:border-amber'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <ArrowClockwise size={13} />
                  <span>Rotate</span>
                </button>
              )}
              <button
                type="button"
                disabled={scanState === 'uploading' || scanState === 'reading'}
                onClick={() => void handleScan()}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                  isDark ? 'bg-amber text-ink hover:bg-amber/90' : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                <Sparkle size={13} weight="fill" />
                <span>
                  {scanState === 'uploading'
                    ? 'Preparing…'
                    : scanState === 'reading'
                      ? 'Reading…'
                      : 'Scan Notice'}
                </span>
              </button>
            </div>
          </div>

          {previewUrl && (
            <div className="flex justify-center overflow-hidden rounded-xl bg-black/20 p-2 max-h-56">
              <img
                src={previewUrl}
                alt="Notice preview"
                style={{ transform: `rotate(${rotation}deg)` }}
                className="max-h-48 object-contain transition-transform"
              />
            </div>
          )}
        </div>
      )}

      {/* Shimmer state */}
      {(scanState === 'uploading' || scanState === 'reading') && (
        <div
          className={`rounded-[18px] p-4 border relative overflow-hidden ${
            isDark ? 'bg-black/45 border-amber/30 text-white' : 'bg-white/80 border-slate-200 text-slate-900'
          }`}
        >
          <div className="animate-pulse flex items-center gap-2 text-xs font-medium">
            <Sparkle size={15} weight="fill" className={isDark ? 'text-amber' : 'text-emerald-600'} />
            <span>Reading your notice…</span>
          </div>
        </div>
      )}

      {/* Error state */}
      {scanState === 'error' && errorMessage && (
        <div className="rounded-[16px] p-3.5 border border-rose-500/40 bg-rose-500/10 text-xs text-rose-500 flex items-center justify-between gap-2">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => void handleScan()}
            className="px-2.5 py-1 rounded-full bg-rose-500 text-white text-[11px] font-medium cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Results & Editable Checklist */}
      {scanState === 'success' && (
        <div
          className={`rounded-[20px] p-4 border space-y-4 ${
            isDark ? 'bg-black/50 border-white/12 text-white' : 'bg-white/85 border-slate-900/12 text-slate-900'
          }`}
        >
          {(fallbackUsed || source !== 'claude') && (
            <div className="rounded-xl p-3 bg-amber-500/15 border border-amber-500/35 text-xs flex items-start gap-2">
              <WarningCircle size={16} className="text-amber-500 shrink-0 mt-0.5" />
              <span>We could not read this notice automatically. Please check the list below.</span>
            </div>
          )}

          {warnings.length > 0 && (
            <ul className="space-y-1 text-[11px] text-amber-500">
              {warnings.map((w, i) => (
                <li key={i}>• {w}</li>
              ))}
            </ul>
          )}

          {/* Editable Event Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={eventDetails.name || ''}
              onChange={(e) => setEventDetails((p) => ({ ...p, name: e.target.value }))}
              placeholder="Event name"
              className={`sm:col-span-2 h-9 px-3 rounded-xl border text-xs ${
                isDark
                  ? 'bg-black/60 border-white/15 text-white'
                  : 'bg-white border-slate-200 text-slate-900'
              }`}
            />
            <input
              type="text"
              value={eventDetails.organizer || ''}
              onChange={(e) => setEventDetails((p) => ({ ...p, organizer: e.target.value }))}
              placeholder="Organizing body"
              className={`h-9 px-3 rounded-xl border text-xs ${
                isDark
                  ? 'bg-black/60 border-white/15 text-white'
                  : 'bg-white border-slate-200 text-slate-900'
              }`}
            />
            <input
              type="text"
              value={eventDetails.date || ''}
              onChange={(e) => setEventDetails((p) => ({ ...p, date: e.target.value }))}
              placeholder="Date (YYYY-MM-DD)"
              className={`h-9 px-3 rounded-xl border text-xs ${
                isDark
                  ? 'bg-black/60 border-white/15 text-white'
                  : 'bg-white border-slate-200 text-slate-900'
              }`}
            />
            <input
              type="text"
              value={eventDetails.venue || ''}
              onChange={(e) => setEventDetails((p) => ({ ...p, venue: e.target.value }))}
              placeholder="Venue"
              className={`h-9 px-3 rounded-xl border text-xs ${
                isDark
                  ? 'bg-black/60 border-white/15 text-white'
                  : 'bg-white border-slate-200 text-slate-900'
              }`}
            />
            <input
              type="text"
              value={eventDetails.reportingTime || ''}
              onChange={(e) => setEventDetails((p) => ({ ...p, reportingTime: e.target.value }))}
              placeholder="Reporting time"
              className={`h-9 px-3 rounded-xl border text-xs ${
                isDark
                  ? 'bg-black/60 border-white/15 text-white'
                  : 'bg-white border-slate-200 text-slate-900'
              }`}
            />
          </div>

          {/* Editable Checklist Rows */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider opacity-70">
                Extracted Checklist ({rows.length})
              </span>
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-1 text-xs font-medium hover:underline cursor-pointer"
              >
                <Plus size={12} /> Add row
              </button>
            </div>

            {rows.map((row, idx) => (
              <div
                key={`${row.type}-${idx}`}
                className={`rounded-xl p-2.5 border space-y-2 ${
                  isDark ? 'bg-white/[0.03] border-white/10' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={row.type}
                    onChange={(e) => updateRow(idx, { type: e.target.value })}
                    className={`h-8 px-2 rounded-lg border text-xs flex-1 min-w-[140px] ${
                      isDark
                        ? 'bg-[#111215] border-white/15 text-white'
                        : 'bg-white border-slate-200 text-slate-900'
                    }`}
                  >
                    {SHARED_DOCUMENT_TYPES.map((t) => (
                      <option key={t.slug} value={t.slug}>
                        {t.label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => updateRow(idx, { mandatory: !row.mandatory })}
                    className={`px-2 py-1 rounded-full font-mono text-[10px] uppercase border cursor-pointer ${
                      row.mandatory
                        ? isDark
                          ? 'bg-amber/15 border-amber/40 text-amber'
                          : 'bg-slate-900 text-white border-slate-900'
                        : isDark
                          ? 'bg-white/5 border-white/15 text-white/60'
                          : 'bg-white border-slate-300 text-slate-600'
                    }`}
                  >
                    {row.mandatory ? 'Mandatory' : 'Optional'}
                  </button>

                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={row.copies ?? ''}
                    onChange={(e) =>
                      updateRow(idx, {
                        copies: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    placeholder="Copies"
                    className={`w-16 h-8 px-2 rounded-lg border text-xs ${
                      isDark
                        ? 'bg-[#111215] border-white/15 text-white'
                        : 'bg-white border-slate-200 text-slate-900'
                    }`}
                  />

                  <button
                    type="button"
                    title={row.evidence || 'No verbatim snippet'}
                    onClick={() =>
                      setExpandedEvidenceIdx(expandedEvidenceIdx === idx ? null : idx)
                    }
                    className={`px-2 py-0.5 rounded-full font-mono text-[10px] uppercase border inline-flex items-center gap-1 cursor-pointer ${confidenceBadge(
                      row.confidence
                    )}`}
                  >
                    <span>{row.confidence}</span>
                    {row.evidence && <Info size={11} />}
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteRow(idx)}
                    aria-label="Remove document row"
                    className="p-1 text-rose-500 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                  >
                    <Trash size={14} />
                  </button>
                </div>

                <input
                  type="text"
                  value={row.notes}
                  onChange={(e) => updateRow(idx, { notes: e.target.value })}
                  placeholder="Notes (e.g., original + 1 attested copy)"
                  className={`w-full h-8 px-2.5 rounded-lg border text-xs ${
                    isDark
                      ? 'bg-[#111215] border-white/12 text-white'
                      : 'bg-white border-slate-200 text-slate-800'
                  }`}
                />

                {expandedEvidenceIdx === idx && row.evidence && (
                  <p className="text-[11px] italic opacity-75 px-1">
                    Evidence: “{row.evidence}”
                  </p>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={creatingEvent}
            onClick={() => void handlePrimaryAction()}
            className={`w-full h-10 rounded-full text-xs font-semibold cursor-pointer disabled:opacity-50 ${
              isDark
                ? 'bg-amber text-ink hover:bg-amber/90'
                : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            {mode === 'organizer'
              ? creatingEvent
                ? 'Creating Event…'
                : 'Create event from this notice'
              : 'Use this checklist'}
          </button>
        </div>
      )}
    </div>
  );
};
