import React, { useState } from 'react';
import { Plus, PaperPlaneRight } from '@phosphor-icons/react';

export type QuickActionType =
  | 'upload_aadhaar'
  | 'scan_photo'
  | 'upload_call_letter'
  | 'check_mismatches'
  | 'generate_pass';

interface CommandBarProps {
  onQuickAction: (action: QuickActionType) => void;
  onCommandSubmit: (query: string) => void;
}

const SUGGESTION_CHIPS: Array<{ id: QuickActionType; label: string }> = [
  { id: 'upload_aadhaar', label: 'Upload Aadhaar' },
  { id: 'scan_photo', label: 'Scan photo' },
  { id: 'upload_call_letter', label: 'Upload call letter' },
  { id: 'check_mismatches', label: 'Check mismatches' },
  { id: 'generate_pass', label: 'Generate pass' },
];

/**
 * Sticky frosted-glass suggestion chip row + command bar anchored at the bottom of the Student workflow.
 */
export const CommandBar: React.FC<CommandBarProps> = ({
  onQuickAction,
  onCommandSubmit,
}) => {
  const [text, setText] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = text.trim();
    if (!cleaned) {
      onQuickAction('generate_pass');
      return;
    }
    onCommandSubmit(cleaned);
    setText('');
  };

  return (
    <div className="sticky bottom-3 z-30 space-y-2.5 pt-2">
      {/* Horizontal Suggestion Chips */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {SUGGESTION_CHIPS.map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => onQuickAction(chip.id)}
            className={`px-3.5 py-2 rounded-full text-xs font-medium whitespace-nowrap shrink-0 backdrop-blur-xl border transition-all cursor-pointer ${
              chip.id === 'generate_pass'
                ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800 shadow-sm'
                : 'bg-white/70 text-slate-700 border-white/80 hover:bg-white shadow-sm'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Rounded Glass Command Bar */}
      <form
        onSubmit={handleSubmit}
        className="backdrop-blur-2xl bg-white/72 border border-white/85 rounded-full p-1.5 pl-2 flex items-center gap-2 shadow-[0_18px_46px_rgba(80,90,140,0.22)]"
      >
        <button
          type="button"
          onClick={() => onQuickAction('upload_aadhaar')}
          aria-label="Upload document"
          className="w-10 h-10 rounded-full bg-slate-900/6 hover:bg-slate-900/12 text-slate-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <Plus size={18} weight="bold" />
        </button>

        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Upload or ask…"
          aria-label="Upload or ask TrustPass"
          className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none min-w-0 px-1"
        />

        <button
          type="submit"
          aria-label="Send command"
          className="w-10 h-10 rounded-full bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <PaperPlaneRight size={16} weight="fill" />
        </button>
      </form>
    </div>
  );
};
