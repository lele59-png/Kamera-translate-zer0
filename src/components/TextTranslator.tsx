import React, {useCallback, useEffect, useState} from 'react';
import {
  BookmarkPlus,
  BookOpen,
  Check,
  Copy,
  Mic,
  MicOff,
  Plus,
  Trash2,
  Volume2,
} from 'lucide-react';
import {getLanguageInfo} from '../data/languages';
import {useSpeechToText} from '../hooks/useSpeechToText';
import {speakOffline} from '../services/offlineSpeech';
import {translateOffline} from '../services/offlineTranslator';
import type {
  CustomGlossaryEntry,
  HistoryItem,
  LangCode,
  TranslationResult,
} from '../types/translator';

interface TextTranslatorProps {
  sourceLang: LangCode;
  targetLang: LangCode;
  initialText: string;
  customGlossary: CustomGlossaryEntry[];
  onAddGlossary: (entry: Omit<CustomGlossaryEntry, 'id' | 'createdAt'>) => void;
  onRemoveGlossary: (id: string) => void;
  onSaveHistory: (item: Omit<HistoryItem, 'id' | 'timestamp' | 'favorite'>) => void;
}

const QUICK_PHRASES: Record<LangCode, string[]> = {
  en: ['Emergency Exit', 'How much is this?', 'Iced Latte', 'Take one tablet after meal'],
  id: ['Pintu Keluar Darurat', 'Terima kasih', 'Air mineral', 'Setelah makan'],
  ja: ['非常口', '出口', 'お会計お願いします', 'お手洗い'],
  ko: ['비상구', '화장실', '감사합니다', '계산서'],
  zh: ['紧急出口', '洗手间', '菜单', '谢谢'],
  ar: ['مخرج طوارئ', 'دورة مياه', 'شكراً', 'قائمة الطعام'],
  es: ['Salida de emergencia', 'La cuenta', 'Gracias', 'Baño'],
  fr: ['Sortie de secours', 'L’addition', 'Merci', 'Toilettes'],
  de: ['Notausgang', 'Speisekarte', 'Danke', 'Toilette'],
};

export const TextTranslator: React.FC<TextTranslatorProps> = ({
  sourceLang,
  targetLang,
  initialText,
  customGlossary,
  onAddGlossary,
  onRemoveGlossary,
  onSaveHistory,
}) => {
  const [inputText, setInputText] = useState(initialText);
  const [result, setResult] = useState<TranslationResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const [newSourceTerm, setNewSourceTerm] = useState('');
  const [newTargetTerm, setNewTargetTerm] = useState('');

  useEffect(() => {
    if (initialText) {
      setInputText(initialText);
    }
  }, [initialText]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      const res = await translateOffline(
        inputText,
        sourceLang,
        targetLang,
        customGlossary
      );
      if (active) setResult(res);
    };
    run();
    return () => {
      active = false;
    };
  }, [inputText, sourceLang, targetLang, customGlossary]);

  const srcInfo = getLanguageInfo(sourceLang);
  const tgtInfo = getLanguageInfo(targetLang);

  const handleFinalTranscript = useCallback((spoken: string) => {
    setInputText((prev) => {
      const trimmed = prev.trimEnd();
      if (!trimmed) return spoken;
      return `${trimmed} ${spoken}`;
    });
  }, []);

  const {
    isSupported: isSpeechInputSupported,
    isListening,
    interimText,
    errorMsg: speechError,
    clearError: clearSpeechError,
    toggleListening,
  } = useSpeechToText({
    langBcp47: srcInfo.bcp47,
    onFinalTranscript: handleFinalTranscript,
  });

  const handleCopy = async () => {
    if (!result?.translatedText) return;
    try {
      await navigator.clipboard.writeText(result.translatedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore
    }
  };

  const handleSave = () => {
    if (!result?.sourceText.trim() || !result.translatedText.trim()) return;
    onSaveHistory({
      sourceText: result.sourceText,
      translatedText: result.translatedText,
      sourceLang,
      targetLang,
      engine: result.engine,
      mode: 'text',
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
  };

  const handleAddCustomTerm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSourceTerm.trim() || !newTargetTerm.trim()) return;
    onAddGlossary({
      sourceLang,
      targetLang,
      sourceTerm: newSourceTerm.trim(),
      targetTerm: newTargetTerm.trim(),
    });
    setNewSourceTerm('');
    setNewTargetTerm('');
  };

  const pairGlossary = customGlossary.filter(
    (g) => g.sourceLang === sourceLang && g.targetLang === targetLang
  );

  const engineLabel =
    result?.engine === 'custom'
      ? 'Kamus Kustom Anda'
      : result?.engine === 'on-device-ai'
        ? 'AI Perangkat Lokal'
        : 'Kamus Frasa Offline';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Main Text Translation Workspace */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Source Input Card */}
          <div className="rounded-2xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 p-4 flex flex-col">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Teks Sumber ({srcInfo.name})
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    clearSpeechError();
                    toggleListening();
                  }}
                  aria-label={
                    isListening ? 'Hentikan dikte suara' : 'Dikte suara'
                  }
                  title={
                    isSpeechInputSupported
                      ? 'Dikte suara ke teks'
                      : 'Dikte suara tidak didukung di browser ini'
                  }
                  className={`inline-flex items-center gap-1.5 min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap ${
                    isListening
                      ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="w-4 h-4" />
                      <span>Berhenti</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4 text-amber-500" />
                      <span>Dikte</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => speakOffline(inputText, sourceLang)}
                  disabled={!inputText.trim()}
                  aria-label="Ucapkan teks sumber"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
                {inputText && (
                  <button
                    type="button"
                    onClick={() => setInputText('')}
                    className="min-h-[40px] px-2 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>

            {isListening && (
              <div className="mt-2.5 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0 text-amber-700 dark:text-amber-300">
                  <Mic className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-medium truncate">
                    {interimText
                      ? interimText
                      : `Mendengarkan (${srcInfo.name}) — silakan berbicara...`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={toggleListening}
                  className="font-semibold text-amber-700 dark:text-amber-300 hover:underline shrink-0"
                >
                  Selesai
                </button>
              </div>
            )}

            {speechError && (
              <div className="mt-2.5 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-between gap-2 text-xs text-red-600 dark:text-red-300">
                <span>{speechError}</span>
                <button
                  type="button"
                  onClick={clearSpeechError}
                  className="font-medium underline shrink-0"
                >
                  Tutup
                </button>
              </div>
            )}

            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              dir={srcInfo.dir}
              rows={6}
              placeholder={`Ketik, tempel, atau tekan Dikte untuk berbicara dalam ${srcInfo.name}...`}
              className="mt-3 w-full resize-none bg-transparent text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none leading-relaxed"
            />

            {/* Quick Tap Phrases */}
            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
                Frasa Cepat
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PHRASES[sourceLang].map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => setInputText(phrase)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/90 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                  >
                    {phrase}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Target Output Card */}
          <div className="rounded-2xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                  Hasil ({tgtInfo.name})
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {engineLabel}
                </span>
              </div>

              <div
                dir={tgtInfo.dir}
                className="mt-3 min-h-[144px] text-base font-medium text-slate-900 dark:text-white leading-relaxed whitespace-pre-wrap break-words"
              >
                {result?.translatedText ? (
                  result.translatedText
                ) : (
                  <span className="text-slate-400 font-normal">
                    Terjemahan offline muncul secara otomatis di sini...
                  </span>
                )}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!result?.translatedText}
                  onClick={() =>
                    result?.translatedText &&
                    speakOffline(result.translatedText, targetLang)
                  }
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 transition"
                >
                  <Volume2 className="w-4 h-4 text-amber-500" />
                  <span>Ucapkan</span>
                </button>

                <button
                  type="button"
                  disabled={!result?.translatedText}
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 transition"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-500" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                disabled={!result?.translatedText}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400 disabled:opacity-40 transition"
              >
                <BookmarkPlus className="w-4 h-4" />
                <span>{savedNotice ? 'Tersimpan' : 'Simpan'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Word-by-word Offline Gloss Breakdown */}
        {result && result.glosses.length > 0 && (
          <div className="rounded-2xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Rincian Kosakata Lokal
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Cakupan kamus {Math.round(result.coverage * 100)}%
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {result.glosses.slice(0, 16).map((g, i) => (
                <div
                  key={`${g.source}_${i}`}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0D1118] border border-slate-200 dark:border-slate-800"
                >
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {g.source}
                  </div>
                  <div
                    className={`text-sm font-medium mt-0.5 truncate ${
                      g.matched
                        ? 'text-slate-900 dark:text-slate-100'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {g.target}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Custom Offline Glossary Builder */}
      <div className="lg:col-span-5 xl:col-span-4 rounded-2xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 p-4 space-y-4">
        <div className="flex items-start gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Kamus Kustom Offline
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              Tambahkan istilah khusus agar langsung diterjemahkan di Kamera AR maupun Mode Teks.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddCustomTerm} className="space-y-2.5">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Istilah Asal ({srcInfo.name})
            </label>
            <input
              type="text"
              value={newSourceTerm}
              onChange={(e) => setNewSourceTerm(e.target.value)}
              placeholder={`Contoh: ${srcInfo.sampleText.split('—')[0].trim()}`}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0D1118] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Arti Terjemahan ({tgtInfo.name})
            </label>
            <input
              type="text"
              value={newTargetTerm}
              onChange={(e) => setNewTargetTerm(e.target.value)}
              placeholder="Masukkan terjemahan..."
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0D1118] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
            />
          </div>

          <button
            type="submit"
            disabled={!newSourceTerm.trim() || !newTargetTerm.trim()}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 text-xs font-semibold hover:opacity-90 disabled:opacity-40 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah ke Kamus Offline</span>
          </button>
        </form>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Entri Tersimpan ({srcInfo.code.toUpperCase()} → {tgtInfo.code.toUpperCase()})</span>
            <span className="font-mono tabular-nums">{pairGlossary.length}</span>
          </div>

          {pairGlossary.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              Belum ada istilah kustom untuk pasangan bahasa ini.
            </p>
          ) : (
            <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {pairGlossary.map((entry) => (
                <div
                  key={entry.id}
                  className="py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                      {entry.sourceTerm}
                    </div>
                    <div className="text-xs text-amber-600 dark:text-amber-400 truncate">
                      {entry.targetTerm}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveGlossary(entry.id)}
                    aria-label="Hapus istilah"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-500 transition shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
