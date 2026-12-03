import {useCallback, useEffect, useState} from 'react';
import {
  ArrowLeftRight,
  Camera,
  HardDriveDownload,
  History,
  Languages,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  WifiOff,
} from 'lucide-react';
import {CameraTranslator} from './components/CameraTranslator';
import {HistoryPanel} from './components/HistoryPanel';
import {OfflinePacksManager} from './components/OfflinePacksManager';
import {PermissionsModal} from './components/PermissionsModal';
import {PWAInstallButton} from './components/PWAInstallButton';
import {TextTranslator} from './components/TextTranslator';
import {LANGUAGES} from './data/languages';
import {useAppUpdater} from './hooks/useAppUpdater';
import {useMediaPermissions} from './hooks/useMediaPermissions';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {loadHistory, saveHistory} from './services/historyStorage';
import {
  loadCustomGlossary,
  saveCustomGlossary,
} from './services/offlineTranslator';
import type {
  CustomGlossaryEntry,
  HistoryItem,
  LangCode,
} from './types/translator';

type ActiveTab = 'camera' | 'text' | 'packs' | 'history';

export default function App() {
  const isOnline = useOnlineStatus();
  const perms = useMediaPermissions();
  const updater = useAppUpdater();
  const [showPermissions, setShowPermissions] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('camera');
  const [isDark, setIsDark] = useState(true);

  const [sourceLang, setSourceLang] = useState<LangCode>('en');
  const [targetLang, setTargetLang] = useState<LangCode>('id');

  const [textDraft, setTextDraft] = useState('');
  const [history, setHistory] = useState<HistoryItem[]>(() => loadHistory());
  const [customGlossary, setCustomGlossary] = useState<CustomGlossaryEntry[]>(
    () => loadCustomGlossary()
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const swapLanguages = () => {
    setSourceLang(targetLang);
    setTargetLang(sourceLang);
  };

  const handleSaveHistory = useCallback(
    (item: Omit<HistoryItem, 'id' | 'timestamp' | 'favorite'>) => {
      setHistory((prev) => {
        const next: HistoryItem[] = [
          {
            ...item,
            id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            timestamp: Date.now(),
            favorite: false,
          },
          ...prev,
        ].slice(0, 100);
        saveHistory(next);
        return next;
      });
    },
    []
  );

  const handleToggleFavorite = (id: string) => {
    setHistory((prev) => {
      const next = prev.map((h) =>
        h.id === id ? {...h, favorite: !h.favorite} : h
      );
      saveHistory(next);
      return next;
    });
  };

  const handleDeleteHistory = (id: string) => {
    setHistory((prev) => {
      const next = prev.filter((h) => h.id !== id);
      saveHistory(next);
      return next;
    });
  };

  const handleClearHistory = () => {
    setHistory([]);
    saveHistory([]);
  };

  const handleAddGlossary = (
    entry: Omit<CustomGlossaryEntry, 'id' | 'createdAt'>
  ) => {
    setCustomGlossary((prev) => {
      const next: CustomGlossaryEntry[] = [
        {
          ...entry,
          id: `gloss_${Date.now()}`,
          createdAt: Date.now(),
        },
        ...prev,
      ];
      saveCustomGlossary(next);
      return next;
    });
  };

  const handleRemoveGlossary = (id: string) => {
    setCustomGlossary((prev) => {
      const next = prev.filter((g) => g.id !== id);
      saveCustomGlossary(next);
      return next;
    });
  };

  const handleSyncToTextMode = (srcText: string) => {
    setTextDraft(srcText);
    setActiveTab('text');
  };

  const handleOpenHistoryInText = (item: HistoryItem) => {
    setSourceLang(item.sourceLang);
    setTargetLang(item.targetLang);
    setTextDraft(item.sourceText);
    setActiveTab('text');
  };

  const navItems: Array<{id: ActiveTab; label: string; mobileLabel: string}> = [
    {id: 'camera', label: 'Kamera AR', mobileLabel: 'Kamera'},
    {id: 'text', label: 'Teks & Kamus', mobileLabel: 'Teks'},
    {id: 'packs', label: 'Paket Offline', mobileLabel: 'Paket'},
    {id: 'history', label: 'Riwayat', mobileLabel: 'Riwayat'},
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-slate-900 dark:bg-[#0B0E14] dark:text-slate-100">
      {/* Top Bar: Clean 3-Zone Contract */}
      <header className="sticky top-0 z-30 h-[52px] md:h-14 bg-white/90 dark:bg-[#0B0E14]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/90">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('camera');
            }}
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            <img
              src="/icon.svg"
              alt="Ikon LensaKata"
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-lg shrink-0"
            />
            <span>LensaKata</span>
          </a>

          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'text-amber-600 dark:text-amber-400 border-amber-500'
                      : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              aria-label={isDark ? 'Ubah ke mode terang' : 'Ubah ke mode gelap'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 pt-3 sm:pt-5 pb-20 md:pb-8 space-y-4">
        {/* Language Selector & Offline Readiness Strip */}
        <section
          aria-label="Pengaturan bahasa"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-2.5 sm:px-4 rounded-2xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800"
        >
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <select
              aria-label="Bahasa sumber"
              value={sourceLang}
              onChange={(e) => setSourceLang(e.target.value as LangCode)}
              className="flex-1 sm:flex-initial sm:min-w-[165px] min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0D1118] border border-slate-200 dark:border-slate-800 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} ({lang.nativeName})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={swapLanguages}
              aria-label="Tukar bahasa sumber dan tujuan"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 hover:bg-amber-500 hover:text-slate-950 transition shrink-0"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>

            <select
              aria-label="Bahasa terjemahan"
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value as LangCode)}
              className="flex-1 sm:flex-initial sm:min-w-[165px] min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0D1118] border border-slate-200 dark:border-slate-800 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} ({lang.nativeName})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 px-1 text-xs text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={() => {
                perms.clearFeedback();
                perms.refresh();
                setShowPermissions(true);
              }}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-amber-500" />
              <span>Izin Kamera &amp; Mic</span>
            </button>

            {!isOnline ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-amber-600 dark:text-amber-400">
                <WifiOff className="w-3.5 h-3.5" />
                <span>Mode Offline Aktif</span>
              </span>
            ) : (
              <span className="hidden lg:inline">
                Mode Offline Siap · Tanpa kuota saat terpasang
              </span>
            )}
          </div>
        </section>

        {/* Update Available Banner for Installed App */}
        {updater.needRefresh && (
          <section
            aria-label="Pembaruan aplikasi tersedia"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 sm:px-4 rounded-2xl bg-amber-500/15 border border-amber-500/40"
          >
            <div className="flex items-center gap-2.5 text-xs text-slate-900 dark:text-slate-100">
              <RefreshCw className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="font-medium">
                Versi terbaru LensaKata sudah siap dipasang tanpa menghapus data offline Anda.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={updater.dismissUpdatePrompt}
                className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 transition whitespace-nowrap"
              >
                Nanti
              </button>
              <button
                type="button"
                onClick={updater.applyUpdate}
                disabled={updater.isUpdating}
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400 disabled:opacity-40 transition whitespace-nowrap"
              >
                {updater.isUpdating ? 'Memperbarui...' : 'Perbarui Sekarang'}
              </button>
            </div>
          </section>
        )}

        {/* Active Workspace View */}
        {activeTab === 'camera' && (
          <CameraTranslator
            sourceLang={sourceLang}
            targetLang={targetLang}
            customGlossary={customGlossary}
            onChangeSourceLang={setSourceLang}
            onSaveHistory={handleSaveHistory}
            onSyncToTextMode={handleSyncToTextMode}
          />
        )}

        {activeTab === 'text' && (
          <TextTranslator
            sourceLang={sourceLang}
            targetLang={targetLang}
            initialText={textDraft}
            customGlossary={customGlossary}
            onAddGlossary={handleAddGlossary}
            onRemoveGlossary={handleRemoveGlossary}
            onSaveHistory={handleSaveHistory}
          />
        )}

        {activeTab === 'packs' && (
          <OfflinePacksManager
            sourceLang={sourceLang}
            targetLang={targetLang}
            needRefresh={updater.needRefresh}
            offlineReady={updater.offlineReady}
            updateCheckStatus={updater.checkStatus}
            isUpdatingApp={updater.isUpdating}
            onCheckForUpdate={updater.checkForUpdate}
            onApplyUpdate={updater.applyUpdate}
          />
        )}

        {activeTab === 'history' && (
          <HistoryPanel
            items={history}
            onToggleFavorite={handleToggleFavorite}
            onDeleteItem={handleDeleteHistory}
            onClearAll={handleClearHistory}
            onOpenInTextMode={handleOpenHistoryInText}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (Thumb Zone) */}
      <nav
        aria-label="Menu bawah seluler"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] pb-safe bg-white/95 dark:bg-[#0B0E14]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800"
      >
        <div className="grid grid-cols-4 h-full items-center">
          <button
            type="button"
            onClick={() => setActiveTab('camera')}
            className={`flex flex-col items-center justify-center min-h-[44px] transition ${
              activeTab === 'camera'
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Camera className="w-[22px] h-[22px]" />
            <span className="text-[11px] font-medium tracking-tight mt-0.5 whitespace-nowrap">
              Kamera
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('text')}
            className={`flex flex-col items-center justify-center min-h-[44px] transition ${
              activeTab === 'text'
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Languages className="w-[22px] h-[22px]" />
            <span className="text-[11px] font-medium tracking-tight mt-0.5 whitespace-nowrap">
              Teks
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('packs')}
            className={`flex flex-col items-center justify-center min-h-[44px] transition ${
              activeTab === 'packs'
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <HardDriveDownload className="w-[22px] h-[22px]" />
            <span className="text-[11px] font-medium tracking-tight mt-0.5 whitespace-nowrap">
              Paket
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`flex flex-col items-center justify-center min-h-[44px] transition ${
              activeTab === 'history'
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <History className="w-[22px] h-[22px]" />
            <span className="text-[11px] font-medium tracking-tight mt-0.5 whitespace-nowrap">
              Riwayat
            </span>
          </button>
        </div>
      </nav>

      <PermissionsModal
        open={showPermissions}
        onClose={() => setShowPermissions(false)}
        cameraState={perms.cameraState}
        micState={perms.micState}
        requesting={perms.requesting}
        feedback={perms.feedback}
        onRequestCamera={perms.requestCamera}
        onRequestMic={perms.requestMic}
        onRequestBoth={perms.requestBoth}
      />
    </div>
  );
}
