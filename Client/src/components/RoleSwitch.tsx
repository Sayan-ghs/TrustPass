import React from 'react';
import type { LandingRole } from '../types';

interface RoleSwitchProps {
  value: LandingRole;
  onChange: (role: LandingRole) => void;
  inverted?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Keyboard-accessible segmented pill control switching between Student and Organizer views.
 */
export const RoleSwitch: React.FC<RoleSwitchProps> = ({
  value,
  onChange,
  inverted = false,
  size = 'sm',
  className = '',
}) => {
  const padClass = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm';

  return (
    <div
      role="tablist"
      aria-label="Choose your role"
      className={`inline-flex items-center p-1 rounded-full border transition-colors ${
        inverted
          ? 'bg-black/8 border-black/15'
          : 'bg-white/10 border-white/15 backdrop-blur-md'
      } ${className}`}
    >
      {(['student', 'organizer'] as const).map((option) => {
        const active = value === option;
        const label = option === 'student' ? 'Student' : 'Organizer';
        return (
          <button
            key={option}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option)}
            className={`${padClass} rounded-full font-medium whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer ${
              active
                ? inverted
                  ? 'bg-ink text-white shadow-sm'
                  : 'bg-white text-ink shadow-sm'
                : inverted
                  ? 'text-ink/70 hover:text-ink'
                  : 'text-white/75 hover:text-white'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
};
