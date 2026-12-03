import React, {useCallback, useEffect, useState} from 'react';
import {
  CheckCircle2,
  Cpu,
  Download,
  HardDrive,
  RefreshCw,
  Smartphone,
  Trash2,
} from 'lucide-react';
import type {UpdateCheckStatus} from '../hooks/useAppUpdater';
import {
  downloadOfflinePack,
  getOfflinePackStatuses,
  removeOfflinePack,
} from '../services/offlineOcr';
import {isBrowserNeuralTranslatorAvailable} from '../services/offlineTranslator';
import type {LangCode, OfflinePackInfo} from '../types/translator';

interface OfflinePacksManagerProps {
  sourceLang: LangCode;
  targetLang: LangCode;
  needRefresh: boolean;
  offlineReady: boolean;
  updateCheckStatus: UpdateCheckStatus;
  isUpdatingApp: boolean;
  onCheckForUpdate: () => Promise<void>;
  onApplyUpdate: () => Promise<void>;
}

export const OfflinePacksManager: React.FC<OfflinePacksManagerProps> = ({
  sourceLang,
  targetLang,
  needRefresh,
  offlineReady,
  updateCheckStatus,
  isUpdatingApp,
  onCheckForUpdate,
  onApplyUpdate,
}) => {
  const [packs, setPacks] = useState<OfflinePackInfo[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [downloadingCode, setDownloadingCode] = useState<LangCode | null>(null);
  const [downloadPct, setDownloadPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [neuralReady, setNeuralReady] = useState(false);

  const refreshPacks = useCallback(async () => {
    setLoadingList(true);
    try {
      const list = await getOfflinePackStatuses();
      setPacks(list);
      const hasNeural = await isBrowserNeuralTranslatorAvailable(
        sourceLang,
        targetLang
      );
      setNeuralReady(hasNeural);
    } finally {
      setLoadingList(false);
    }
  }, [sourceLang, targetLang]);

  useEffect(() => {
    refreshPacks();
  }, [refreshPacks]);

  const handleDownload = async (code: LangCode) => {
    setErrorMsg(null);
    setDownloadingCode(code);
    setDownloadPct(0);
    try {
      await downloadOfflinePack(code, (_status, progress) => {
        setDownloadPct(Math.round(progress * 100));
      });
      await refreshPacks();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal mengunduh paket. Pastikan internet aktif saat mengunduh pertama kali.';
      setErrorMsg(msg);
    } finally {
      setDownloadingCode(null);
      setDownloadPct(0);
    }
  };

  const handleDownloadStarterPair = async () => {
    await handleDownload('en');
    await handleDownload('id');
  };

  const handleRemove = async (code: LangCode) => {
    await removeOfflinePack(code);
    await refreshPacks();
  };

  const cachedCount = packs.filter((p) => p.cached).length;
  const totalCachedBytes = packs.reduce((acc, p) => acc + p.cachedBytes, 0);
  const totalCachedMb = (totalCachedBytes / (1024 * 1024)).toFixed(1);

  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as {standalone?: boolean}).standalone === true);

  const updateStatusText = needRefresh
    ? 'Versi baru tersedia dan siap dipasang tanpa menghapus data kamus atau riwayat.'
    : updateCheckStatus === 'checking'
      ? 'Memeriksa pembaruan aplikasi di server...'
      : updateCheckStatus === 'up-to-date'
        ? 'Aplikasi Anda sudah menggunakan versi terbaru.'
        : updateCheckStatus === 'offline'
          ? 'Anda sedang offline. Sambungkan internet sebentar untuk memeriksa pembaruan.'
          : updateCheckStatus === 'error'
            ? 'Pemeriksaan pembaruan belum dapat dilakukan saat ini.'
            : offlineReady
              ? 'Aplikasi sudah tersimpan penuh di perangkat dan siap dijalankan offline.'
              : 'Jika Anda sudah memasang aplikasi ini, pembaruan dapat dicek dan dipasang langsung dari sini.';

  return (
    <div className="space-y-5">
      {/* App Version & Update Card */}
      <div className="rounded-2xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Pembaruan Aplikasi
              </span>
              <span aria-hidden="true">·</span>
              <span>{isStandalone ? 'Mode Aplikasi Terpasang' : 'Mode Browser'}</span>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {updateStatusText}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onCheckForUpdate}
            disabled={updateCheckStatus === 'checking' || isUpdatingApp}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition whitespace-nowrap"
          >
            <RefreshCw
              className={`w-4 h-4 ${
                updateCheckStatus === 'checking' ? 'animate-spin' : ''
              }`}
            />
            <span>Cek Pembaruan</span>
          </button>

          {needRefresh && (
            <button
              type="button"
              onClick={onApplyUpdate}
              disabled={isUpdatingApp}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400 disabled:opacity-40 transition whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>{isUpdatingApp ? 'Memperbarui...' : 'Perbarui Sekarang'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary & Runtime Readiness */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center gap-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Cpu className="w-4 h-4 text-amber-500" />
            <span>Mesin OCR WebAssembly</span>
          </div>
          <div className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
            Tersedia Lokal
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Worker & inti WASM disimpan langsung di perangkat melalui Service Worker.
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center gap-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <HardDrive className="w-4 h-4 text-amber-500" />
            <span>Paket OCR Terpasang</span>
          </div>
          <div className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
            {cachedCount} / {packs.length} bahasa · {totalCachedMb} MB
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Disimpan permanen di IndexedDB untuk pemindaian tanpa internet.
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center gap-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <CheckCircle2 className="w-4 h-4 text-amber-500" />
            <span>Mesin Terjemahan Offline</span>
          </div>
          <div className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
            {neuralReady ? 'AI Perangkat + Kamus' : 'Kamus Multibahasa Aktif'}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {neuralReady
              ? 'Browser mendukung model neural on-device serta kamus frasa lokal.'
              : 'Kamus frasa & morfologi multibahasa siap dipakai 100% offline.'}
          </p>
        </div>
      </div>

      {/* Action Header */}
      <div className="rounded-2xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Kelola Paket Bahasa OCR Offline
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Unduh satu kali saat online agar kamera dapat membaca huruf bahasa asing di Mode Pesawat.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={refreshPacks}
              disabled={loadingList || downloadingCode !== null}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadStarterPair}
              disabled={downloadingCode !== null}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400 disabled:opacity-40 transition whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Siapkan Inggris & Indonesia</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-3 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        {/* Language Pack Grid */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {packs.map((pack) => {
            const isDownloading = downloadingCode === pack.code;
            const sizeLabel = pack.cached
              ? `${(pack.cachedBytes / (1024 * 1024)).toFixed(1)} MB tersimpan`
              : `~${pack.packSizeMb} MB unduhan`;

            return (
              <div
                key={pack.code}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0D1118] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {pack.name}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {pack.nativeName}
                    </span>
                  </div>

                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    <span>{pack.tessCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{sizeLabel}</span>
                  </div>

                  {isDownloading && (
                    <div className="mt-2 h-1.5 w-36 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-amber-500 transition-all duration-150"
                        style={{width: `${Math.max(10, downloadPct)}%`}}
                      />
                    </div>
                  )}
                </div>

                <div className="shrink-0">
                  {pack.cached ? (
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Siap</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemove(pack.code)}
                        aria-label={`Hapus paket ${pack.name}`}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-500 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={downloadingCode !== null}
                      onClick={() => handleDownload(pack.code)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 transition whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5 text-amber-500" />
                      <span>{isDownloading ? `${downloadPct}%` : 'Unduh'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
