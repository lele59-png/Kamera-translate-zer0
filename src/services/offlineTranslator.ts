import {EN_ID_LEXICON, MULTILINGUAL_CONCEPTS} from '../data/offlineDictionary';
import type {
  CustomGlossaryEntry,
  LangCode,
  TranslationResult,
  WordGloss,
} from '../types/translator';

const GLOSSARY_STORAGE_KEY = 'lensakata_custom_glossary_v1';

interface BrowserTranslatorInstance {
  translate: (text: string) => Promise<string>;
}

interface BrowserTranslatorStatic {
  availability?: (opts: {
    sourceLanguage: string;
    targetLanguage: string;
  }) => Promise<string>;
  create: (opts: {
    sourceLanguage: string;
    targetLanguage: string;
  }) => Promise<BrowserTranslatorInstance>;
}

function getBrowserTranslatorAPI(): BrowserTranslatorStatic | null {
  const g = globalThis as unknown as {
    Translator?: BrowserTranslatorStatic;
    translation?: {createTranslator?: BrowserTranslatorStatic['create']};
  };
  if (g.Translator && typeof g.Translator.create === 'function') {
    return g.Translator;
  }
  return null;
}

const translatorCache = new Map<string, BrowserTranslatorInstance>();

export async function isBrowserNeuralTranslatorAvailable(
  sourceLang: LangCode,
  targetLang: LangCode
): Promise<boolean> {
  const api = getBrowserTranslatorAPI();
  if (!api) return false;
  try {
    if (typeof api.availability === 'function') {
      const status = await api.availability({
        sourceLanguage: sourceLang,
        targetLanguage: targetLang,
      });
      return status === 'available' || status === 'readily' || status === 'downloadable';
    }
    return true;
  } catch {
    return false;
  }
}

export function loadCustomGlossary(): CustomGlossaryEntry[] {
  try {
    const raw = localStorage.getItem(GLOSSARY_STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as CustomGlossaryEntry[];
  } catch {
    return [];
  }
}

export function saveCustomGlossary(entries: CustomGlossaryEntry[]) {
  try {
    localStorage.setItem(GLOSSARY_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}

// Build fast lookup maps per language pair from MULTILINGUAL_CONCEPTS + EN_ID_LEXICON
interface PairIndex {
  phrases: Array<{pattern: string; target: string}>;
  words: Map<string, string>;
}

const pairIndexCache = new Map<string, PairIndex>();

function getVariants(val: string | string[] | undefined): string[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function buildPairIndex(source: LangCode, target: LangCode): PairIndex {
  const key = `${source}->${target}`;
  const cached = pairIndexCache.get(key);
  if (cached) return cached;

  const phrases: Array<{pattern: string; target: string}> = [];
  const words = new Map<string, string>();

  for (const concept of MULTILINGUAL_CONCEPTS) {
    const srcList = getVariants(concept[source]);
    const tgtList = getVariants(concept[target]);
    if (srcList.length === 0 || tgtList.length === 0) continue;

    const primaryTarget = tgtList[0];
    for (const srcRaw of srcList) {
      const src = srcRaw.trim().toLowerCase();
      if (!src) continue;
      if (src.includes(' ') || src.length >= 2) {
        phrases.push({pattern: src, target: primaryTarget});
      }
      if (!src.includes(' ') && !words.has(src)) {
        words.set(src, primaryTarget);
      }
    }
  }

  // Merge EN <-> ID direct lexicon
  if (source === 'en' && target === 'id') {
    for (const [enWord, idWord] of Object.entries(EN_ID_LEXICON)) {
      if (!words.has(enWord)) {
        words.set(enWord, idWord);
      }
    }
  } else if (source === 'id' && target === 'en') {
    for (const [enWord, idWord] of Object.entries(EN_ID_LEXICON)) {
      if (!idWord) continue;
      if (!words.has(idWord)) {
        words.set(idWord, enWord);
      }
    }
  }

  // Sort phrases longest-first so multi-word matches beat single words
  phrases.sort((a, b) => b.pattern.length - a.pattern.length);

  const index = {phrases, words};
  pairIndexCache.set(key, index);
  return index;
}

function stemLookup(word: string, source: LangCode, words: Map<string, string>): string | null {
  const w = word.toLowerCase();
  if (words.has(w)) return words.get(w) ?? null;

  if (source === 'en') {
    if (w.endsWith('ies') && w.length > 4) {
      const base = w.slice(0, -3) + 'y';
      if (words.has(base)) return words.get(base)!;
    }
    if (w.endsWith('es') && w.length > 3) {
      const base = w.slice(0, -2);
      if (words.has(base)) return words.get(base)!;
    }
    if (w.endsWith('s') && w.length > 2) {
      const base = w.slice(0, -1);
      if (words.has(base)) return words.get(base)!;
    }
    if (w.endsWith('ing') && w.length > 5) {
      const base = w.slice(0, -3);
      if (words.has(base)) return words.get(base)!;
      if (words.has(base + 'e')) return words.get(base + 'e')!;
    }
    if (w.endsWith('ed') && w.length > 4) {
      const base = w.slice(0, -2);
      if (words.has(base)) return words.get(base)!;
      if (words.has(base + 'e')) return words.get(base + 'e')!;
    }
    if (w.endsWith('ly') && w.length > 4) {
      const base = w.slice(0, -2);
      if (words.has(base)) return words.get(base)!;
    }
  }

  if (source === 'id') {
    for (const suffix of ['nya', 'kan', 'an', 'lah', 'kah']) {
      if (w.endsWith(suffix) && w.length > suffix.length + 2) {
        const base = w.slice(0, -suffix.length);
        if (words.has(base)) return words.get(base)!;
      }
    }
    for (const prefix of ['di', 'ter', 'ber', 'meng', 'meny', 'mem', 'men', 'me', 'ke', 'pe']) {
      if (w.startsWith(prefix) && w.length > prefix.length + 2) {
        const base = w.slice(prefix.length);
        if (words.has(base)) return words.get(base)!;
      }
    }
  }

  return null;
}

function isCJKLike(code: LangCode): boolean {
  return code === 'ja' || code === 'zh' || code === 'ko';
}

function preserveCasing(original: string, translated: string): string {
  if (!translated) return '';
  if (original === original.toUpperCase() && original.length > 1) {
    return translated.toUpperCase();
  }
  if (original[0] && original[0] === original[0].toUpperCase()) {
    return translated[0].toUpperCase() + translated.slice(1);
  }
  return translated;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function translateOffline(
  rawText: string,
  sourceLang: LangCode,
  targetLang: LangCode,
  customGlossary: CustomGlossaryEntry[] = []
): Promise<TranslationResult> {
  const sourceText = rawText.trim();
  if (!sourceText) {
    return {
      sourceText: '',
      translatedText: '',
      sourceLang,
      targetLang,
      engine: 'offline-lexicon',
      coverage: 0,
      glosses: [],
    };
  }

  if (sourceLang === targetLang) {
    return {
      sourceText,
      translatedText: sourceText,
      sourceLang,
      targetLang,
      engine: 'offline-lexicon',
      coverage: 1,
      glosses: [{source: sourceText, target: sourceText, matched: true}],
    };
  }

  // 1. Check Custom User Glossary exact match first
  const activeCustom = customGlossary.filter(
    (g) => g.sourceLang === sourceLang && g.targetLang === targetLang
  );
  const exactCustom = activeCustom.find(
    (g) => g.sourceTerm.trim().toLowerCase() === sourceText.toLowerCase()
  );
  if (exactCustom) {
    return {
      sourceText,
      translatedText: exactCustom.targetTerm,
      sourceLang,
      targetLang,
      engine: 'custom',
      coverage: 1,
      glosses: [
        {source: sourceText, target: exactCustom.targetTerm, matched: true},
      ],
    };
  }

  // 2. Try Chrome On-Device Neural Translator API if available offline
  const browserApi = getBrowserTranslatorAPI();
  if (browserApi) {
    try {
      const pairKey = `${sourceLang}->${targetLang}`;
      let instance = translatorCache.get(pairKey);
      if (!instance) {
        const status = browserApi.availability
          ? await browserApi.availability({
              sourceLanguage: sourceLang,
              targetLanguage: targetLang,
            })
          : 'available';
        if (status === 'available' || status === 'readily') {
          instance = await browserApi.create({
            sourceLanguage: sourceLang,
            targetLanguage: targetLang,
          });
          translatorCache.set(pairKey, instance);
        }
      }
      if (instance) {
        const neuralOut = await instance.translate(sourceText);
        if (neuralOut && neuralOut.trim()) {
          return {
            sourceText,
            translatedText: neuralOut.trim(),
            sourceLang,
            targetLang,
            engine: 'on-device-ai',
            coverage: 1,
            glosses: [
              {source: sourceText, target: neuralOut.trim(), matched: true},
            ],
          };
        }
      }
    } catch {
      // Fall back cleanly to built-in offline lexicon engine
    }
  }

  // 3. Built-in Offline Phrase + Morphological Lexicon Engine
  const {phrases, words} = buildPairIndex(sourceLang, targetLang);
  const glosses: WordGloss[] = [];

  // Process line-by-line to preserve sign/menu line breaks
  const lines = sourceText.split(/\r?\n/);
  const translatedLines: string[] = [];
  let totalTokens = 0;
  let matchedTokens = 0;
  let usedCustom = false;

  for (const line of lines) {
    let working = line.trim();
    if (!working) {
      translatedLines.push('');
      continue;
    }

    // Replace custom glossary phrases inside line first
    const customSorted = [...activeCustom].sort(
      (a, b) => b.sourceTerm.length - a.sourceTerm.length
    );
    const placeholderMap = new Map<string, string>();
    let placeholderIdx = 0;

    for (const entry of customSorted) {
      const term = entry.sourceTerm.trim();
      if (!term) continue;
      const re = isCJKLike(sourceLang)
        ? new RegExp(escapeRegExp(term), 'gi')
        : new RegExp(`\\b${escapeRegExp(term)}\\b`, 'gi');
      if (re.test(working)) {
        usedCustom = true;
        working = working.replace(re, (m) => {
          const token = `__LK_${placeholderIdx++}__`;
          placeholderMap.set(token, entry.targetTerm);
          glosses.push({source: m, target: entry.targetTerm, matched: true});
          totalTokens += 1;
          matchedTokens += 1;
          return ` ${token} `;
        });
      }
    }

    // Replace built-in multi-word / CJK phrases longest-first
    for (const phrase of phrases) {
      if (isCJKLike(sourceLang)) {
        if (working.toLowerCase().includes(phrase.pattern)) {
          const re = new RegExp(escapeRegExp(phrase.pattern), 'gi');
          working = working.replace(re, (m) => {
            const token = `__LK_${placeholderIdx++}__`;
            placeholderMap.set(token, preserveCasing(m, phrase.target));
            glosses.push({source: m, target: phrase.target, matched: true});
            totalTokens += 1;
            matchedTokens += 1;
            return ` ${token} `;
          });
        }
      } else if (phrase.pattern.includes(' ')) {
        const re = new RegExp(`\\b${escapeRegExp(phrase.pattern)}\\b`, 'gi');
        if (re.test(working)) {
          working = working.replace(re, (m) => {
            const token = `__LK_${placeholderIdx++}__`;
            placeholderMap.set(token, preserveCasing(m, phrase.target));
            glosses.push({source: m, target: phrase.target, matched: true});
            totalTokens += 1;
            matchedTokens += 1;
            return ` ${token} `;
          });
        }
      }
    }

    // Tokenize remaining text
    const parts = working.split(/(\s+|[.,!?;:()[\]"'«»・·/—–-]+)/);
    const outParts: string[] = [];

    for (const part of parts) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        outParts.push(' ');
        continue;
      }
      if (/^[.,!?;:()[\]"'«»・·/—–-]+$/.test(part)) {
        outParts.push(part);
        continue;
      }
      if (placeholderMap.has(part)) {
        outParts.push(placeholderMap.get(part)!);
        continue;
      }
      // Numbers pass straight through
      if (/^\d+([.,:/-]\d+)*%?$/.test(part)) {
        outParts.push(part);
        continue;
      }

      totalTokens += 1;
      const hit = stemLookup(part, sourceLang, words);
      if (hit !== null) {
        matchedTokens += 1;
        if (hit !== '') {
          const cased = preserveCasing(part, hit);
          outParts.push(cased);
          glosses.push({source: part, target: cased, matched: true});
        }
      } else {
        outParts.push(part);
        glosses.push({source: part, target: part, matched: false});
      }
    }

    const joined = outParts
      .join('')
      .replace(/\s+([.,!?;:])/g, '$1')
      .replace(/\s{2,}/g, ' ')
      .trim();
    translatedLines.push(joined);
  }

  return {
    sourceText,
    translatedText: translatedLines.join('\n'),
    sourceLang,
    targetLang,
    engine: usedCustom ? 'custom' : 'offline-lexicon',
    coverage: totalTokens > 0 ? matchedTokens / totalTokens : 1,
    glosses,
  };
}
