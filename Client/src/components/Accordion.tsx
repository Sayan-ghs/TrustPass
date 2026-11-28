import React, { useState } from 'react';
import { Plus, Minus } from '@phosphor-icons/react';

export interface AccordionItem {
  id: string;
  question: string;
  answer: string;
}

interface AccordionProps {
  items: AccordionItem[];
}

/**
 * Keyboard-accessible FAQ accordion with smooth panel disclosure.
 */
export const Accordion: React.FC<AccordionProps> = ({ items }) => {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);

  return (
    <div className="divide-y divide-black/12 border-y border-black/12">
      {items.map((item, idx) => {
        const isOpen = openId === item.id;
        const panelId = `faq-panel-${item.id}`;
        const buttonId = `faq-btn-${item.id}`;

        return (
          <div key={item.id}>
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenId(isOpen ? null : item.id)}
                className="w-full py-5 md:py-6 flex items-center justify-between gap-4 text-left group cursor-pointer"
              >
                <div className="flex items-baseline gap-4 min-w-0">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-black/45 tabular shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-[17px] md:text-[20px] font-medium text-ink group-hover:text-black/70 transition-colors">
                    {item.question}
                  </span>
                </div>
                <span className="w-9 h-9 rounded-full border border-black/15 flex items-center justify-center text-ink shrink-0 transition-colors group-hover:bg-ink group-hover:text-cream">
                  {isOpen ? <Minus size={16} /> : <Plus size={16} />}
                </span>
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              hidden={!isOpen}
              className="pb-6 pl-9 md:pl-11 pr-6 md:pr-16 text-[15px] leading-relaxed text-black/70"
            >
              {item.answer}
            </div>
          </div>
        );
      })}
    </div>
  );
};
