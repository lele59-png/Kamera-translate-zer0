import React, {useMemo, useState} from 'react';
import {
  Check,
  Copy,
  Download,
  Search,
  Star,
  Trash2,
  Volume2,
} from 'lucide-react';
import {getLanguageInfo} from '../data/languages';
import {speakOffline} from '../services/offlineSpeech';
import type {HistoryItem} from '../types/translator';

interface HistoryPanelProps {
  items: HistoryItem[];
  onToggleFavorite: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
  onOpenInTextMode: (item: HistoryItem) => void;
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({
  items,
  onToggleFavorite,
  onDeleteItem,
  onClearAll,
  onOpenInTextMode,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'favorites'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === 'favorites' && !item.favorite) return false;
      if (!q) return true;
      return (
        item.sourceText.toLowerCase().includes(q) ||
        item.translatedText.toLowerCase().includes(q)
      );
    });
  }, [items, filter, query]);

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore
    }
  };

  const handleExportTxt = () => {
    if (items.length === 0) return;
    const content = items
      .map((item) => {
        const dt = new Date(item.timestamp).toLocaleString('id-ID');
        return `[${dt}] ${item.sourceLang.toUpperCase()} -> ${item.targetLang.toUpperCase()}\nAsal: ${item.sourceText}\nTerjemahan: ${item.translatedText}\n`;
      })
      .join('\n---\n\n');

    const blob = new Blob([content], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lensakata-riwayat-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 p-4 space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Riwayat Pemindaian Offline
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Tersimpan lokal di perangkat Anda · {items.length} catatan
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0D1118] border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap ${
                filter === 'all'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => setFilter('favorites')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap ${
                filter === 'favorites'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Favorit
            </button>
          </div>

          <button
            type="button"
            disabled={items.length === 0}
            onClick={handleExportTxt}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor TXT</span>
          </button>

          {items.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-red-200 dark:border-red-900/50 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Bersihkan</span>
            </button>
          )}
        </div>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari riwayat teks atau hasil terjemahan..."
          className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-[#0D1118] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
        />
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {items.length === 0
              ? 'Belum ada riwayat pindaian'
              : 'Tidak ada hasil yang cocok dengan pencarian'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Hasil dari mode Kamera AR atau Mode Teks akan tersimpan di sini secara lokal.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.map((item) => {
            const src = getLanguageInfo(item.sourceLang);
            const tgt = getLanguageInfo(item.targetLang);
            const modeLabel =
              item.mode === 'camera'
                ? 'Kamera'
                : item.mode === 'image'
                  ? 'Foto'
                  : 'Teks';

            return (
              <div
                key={item.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => onOpenInTextMode(item)}
                  className="text-left min-w-0 flex-1 group"
                >
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {src.name} → {tgt.name}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{modeLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(item.timestamp).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <div className="mt-1 text-sm text-slate-700 dark:text-slate-300 truncate group-hover:text-amber-500 transition-colors">
                    {item.sourceText}
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white break-words">
                    {item.translatedText}
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(item.id)}
                    aria-label="Tandai favorit"
                    className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition ${
                      item.favorite
                        ? 'text-amber-500'
                        : 'text-slate-400 hover:text-amber-500'
                    }`}
                  >
                    <Star
                      className="w-4 h-4"
                      fill={item.favorite ? 'currentColor' : 'none'}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      speakOffline(item.translatedText, item.targetLang)
                    }
                    aria-label="Ucapkan terjemahan"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white transition"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopy(item.translatedText, item.id)}
                    aria-label="Salin terjemahan"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white transition"
                  >
                    {copiedId === item.id ? (
                      <Check className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteItem(item.id)}
                    aria-label="Hapus item"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-500 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
