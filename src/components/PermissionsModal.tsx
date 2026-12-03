import React from 'react';
import {
  Camera,
  CheckCircle2,
  Mic,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {MediaPermState} from '../hooks/useMediaPermissions';

interface PermissionsModalProps {
  open: boolean;
  onClose: () => void;
  cameraState: MediaPermState;
  micState: MediaPermState;
  requesting: 'camera' | 'mic' | 'both' | null;
  feedback: string | null;
  onRequestCamera: () => Promise<boolean>;
  onRequestMic: () => Promise<boolean>;
  onRequestBoth: () => Promise<boolean>;
}

function stateLabel(state: MediaPermState): string {
  switch (state) {
    case 'granted':
      return 'Diizinkan';
    case 'denied':
      return 'Diblokir di browser';
    case 'prompt':
      return 'Menunggu persetujuan';
    default:
      return 'Belum diperiksa';
  }
}

export const PermissionsModal: React.FC<PermissionsModalProps> = ({
  open,
  onClose,
  cameraState,
  micState,
  requesting,
  feedback,
  onRequestCamera,
  onRequestMic,
  onRequestBoth,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="permissions-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 p-5 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="permissions-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Izin Kamera & Mikrofon
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Diperlukan untuk pemindaian kamera langsung dan dikte suara.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog izin"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2.5">
          {/* Camera Permission Row */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0D1118] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Camera className="w-5 h-5 text-amber-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Kamera
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {stateLabel(cameraState)}
                </div>
              </div>
            </div>

            {cameraState === 'granted' ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                <CheckCircle2 className="w-4 h-4" />
                <span>Aktif</span>
              </span>
            ) : (
              <button
                type="button"
                disabled={requesting !== null}
                onClick={onRequestCamera}
                className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 transition shrink-0 whitespace-nowrap"
              >
                {requesting === 'camera' ? 'Meminta...' : 'Izinkan'}
              </button>
            )}
          </div>

          {/* Microphone Permission Row */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0D1118] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Mic className="w-5 h-5 text-amber-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Mikrofon
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {stateLabel(micState)}
                </div>
              </div>
            </div>

            {micState === 'granted' ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                <CheckCircle2 className="w-4 h-4" />
                <span>Aktif</span>
              </span>
            ) : (
              <button
                type="button"
                disabled={requesting !== null}
                onClick={onRequestMic}
                className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 transition shrink-0 whitespace-nowrap"
              >
                {requesting === 'mic' ? 'Meminta...' : 'Izinkan'}
              </button>
            )}
          </div>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
              cameraState === 'denied' || micState === 'denied'
                ? 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-300'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{feedback}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <button
            type="button"
            disabled={
              requesting !== null ||
              (cameraState === 'granted' && micState === 'granted')
            }
            onClick={onRequestBoth}
            className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400 disabled:opacity-40 transition whitespace-nowrap"
          >
            {requesting === 'both'
              ? 'Meminta izin...'
              : 'Izinkan Kamera & Mic Sekaligus'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition whitespace-nowrap"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
};
