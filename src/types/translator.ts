export type LangCode = 'id' | 'en' | 'ja' | 'ko' | 'zh' | 'ar' | 'es' | 'fr' | 'de';

export interface LanguageInfo {
  code: LangCode;
  tessCode: string;
  bcp47: string;
  name: string;
  nativeName: string;
  packSizeMb: number;
  dir: 'ltr' | 'rtl';
  sampleText: string;
}

export interface WordGloss {
  source: string;
  target: string;
  matched: boolean;
}

export type TranslationEngine = 'custom' | 'on-device-ai' | 'offline-lexicon';

export interface TranslationResult {
  sourceText: string;
  translatedText: string;
  sourceLang: LangCode;
  targetLang: LangCode;
  engine: TranslationEngine;
  coverage: number; // 0..1
  glosses: WordGloss[];
}

export interface DetectedBox {
  id: string;
  /** Normalized coordinates (0..1) relative to the processed image */
  x: number;
  y: number;
  width: number;
  height: number;
  sourceText: string;
  translatedText: string;
  confidence: number;
  engine: TranslationEngine;
  glosses: WordGloss[];
}

export interface HistoryItem {
  id: string;
  sourceText: string;
  translatedText: string;
  sourceLang: LangCode;
  targetLang: LangCode;
  engine: TranslationEngine;
  timestamp: number;
  favorite: boolean;
  mode: 'camera' | 'image' | 'text';
}

export interface CustomGlossaryEntry {
  id: string;
  sourceLang: LangCode;
  targetLang: LangCode;
  sourceTerm: string;
  targetTerm: string;
  createdAt: number;
}

export interface OfflinePackInfo {
  code: LangCode;
  tessCode: string;
  name: string;
  nativeName: string;
  packSizeMb: number;
  cached: boolean;
  cachedBytes: number;
}
