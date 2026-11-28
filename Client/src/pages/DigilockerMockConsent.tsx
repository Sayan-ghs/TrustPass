import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { ShieldCheck, WarningCircle } from '@phosphor-icons/react';
import { SERVER_URL } from '../lib/api';

/**
 * Simulated DigiLocker Consent Screen (/digilocker/mock-consent).
 * Used ONLY when DIGILOCKER_MODE=mock. Clearly discloses simulation.
 */
export const DigilockerMockConsent: React.FC = () => {
  const [searchParams] = useSearchParams();
  const state = searchParams.get('state') || '';
  const apiOrigin = SERVER_URL || '';

  const handleAllow = () => {
    const callbackUrl = `${apiOrigin}/api/digilocker/callback?state=${encodeURIComponent(
      state
    )}&code=mock_auth_code_${Date.now()}`;
    window.location.assign(callbackUrl);
  };

  const handleDeny = () => {
    const callbackUrl = `${apiOrigin}/api/digilocker/callback?state=${encodeURIComponent(
      state
    )}&error=access_denied`;
    window.location.assign(callbackUrl);
  };

  return (
    <div className="min-h-screen bg-ink text-white flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-[28px] bg-[#111215] border border-white/15 p-6 space-y-5 shadow-2xl">
        <div className="rounded-xl bg-amber/15 border border-amber/40 px-3.5 py-2.5 flex items-center gap-2 text-xs text-amber">
          <WarningCircle size={18} weight="fill" className="shrink-0" />
          <span className="font-semibold">Simulated for demo, not the real DigiLocker</span>
        </div>

        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-mint/15 border border-mint/30 text-mint flex items-center justify-center">
            <ShieldCheck size={22} weight="fill" />
          </span>
          <div>
            <h1 className="text-lg font-semibold text-white">TrustPass Demo DigiLocker</h1>
            <p className="text-xs text-mute">
              Authorize TrustPass to list and import sample issued documents.
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3.5 text-xs text-white/80 space-y-1.5">
          <p className="font-medium text-white">Requested scope:</p>
          <p>• Read issued document metadata (Aadhaar, PAN, Class 10, Class 12, Driving Licence)</p>
          <p>• Pull selected PDFs into your client-encrypted vault</p>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={handleDeny}
            className="h-11 rounded-full border border-white/20 text-white text-xs font-semibold hover:bg-white/10 cursor-pointer"
          >
            Deny
          </button>
          <button
            type="button"
            onClick={handleAllow}
            className="h-11 rounded-full bg-mint text-ink text-xs font-semibold hover:bg-mint/90 cursor-pointer"
          >
            Allow
          </button>
        </div>
      </div>
    </div>
  );
};
