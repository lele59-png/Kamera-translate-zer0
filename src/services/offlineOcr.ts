import {createWorker, OEM, PSM, type Worker} from 'tesseract.js';
import {getLanguageInfo, LANGUAGES} from '../data/languages';
import type {
  CustomGlossaryEntry,
  DetectedBox,
  LangCode,
  OfflinePackInfo,
} from '../types/translator';
import {translateOffline} from './offlineTranslator';

let activeWorker: Worker | null = null;
let activeLangTess: string | null = null;
let workerQueue: Promise<unknown> = Promise.resolve();

function getWorkerOptions(
  onProgress?: (status: string, progress: number) => void
) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return {
    workerPath: `${origin}/tesseract/worker.min.js`,
    corePath: `${origin}/tesseract`,
    workerBlobURL: false,
    cacheMethod: 'write',
    logger: (m: {status: string; progress: number}) => {
      if (onProgress) {
        onProgress(m.status, m.progress ?? 0);
      }
    },
  };
}

async function getOrInitWorker(
  tessCode: string,
  onProgress?: (status: string, progress: number) => void
): Promise<Worker> {
  if (activeWorker && activeLangTess === tessCode) {
    return activeWorker;
  }

  if (activeWorker) {
    try {
      await activeWorker.terminate();
    } catch {
      // Ignore cleanup errors
    }
    activeWorker = null;
    activeLangTess = null;
  }

  const worker = await createWorker(
    tessCode,
    OEM.LSTM_ONLY,
    getWorkerOptions(onProgress)
  );
  await worker.setParameters({
    tessedit_pageseg_mode: PSM.SPARSE_TEXT,
    preserve_interword_spaces: '1',
  });
  activeWorker = worker;
  activeLangTess = tessCode;
  return worker;
}

export async function runOcrAndTranslate(
  canvas: HTMLCanvasElement,
  sourceLang: LangCode,
  targetLang: LangCode,
  customGlossary: CustomGlossaryEntry[],
  onProgress?: (status: string, progress: number) => void
): Promise<{
  boxes: DetectedBox[];
  fullSourceText: string;
  fullTranslatedText: string;
}> {
  const runTask = async () => {
    const langInfo = getLanguageInfo(sourceLang);
    const worker = await getOrInitWorker(langInfo.tessCode, onProgress);

    const {data} = await worker.recognize(
      canvas,
      {},
      {text: true, blocks: true}
    );

    const imgW = canvas.width || 1;
    const imgH = canvas.height || 1;

    interface RawLine {
      text: string;
      confidence: number;
      x0: number;
      y0: number;
      x1: number;
      y1: number;
    }

    const rawLines: RawLine[] = [];
    if (data.blocks) {
      for (const block of data.blocks) {
        for (const para of block.paragraphs) {
          for (const line of para.lines) {
            const cleaned = line.text
              .replace(/\s+/g, ' ')
              .trim();
            if (!cleaned) continue;
            // Filter out single-punctuation OCR artifacts and very low confidence noise
            if (cleaned.length === 1 && !/[a-zA-Z0-9\u3040-\u9fff\uac00-\ud7af\u0600-\u06ff]/.test(cleaned)) {
              continue;
            }
            if (line.confidence < 38) continue;

            rawLines.push({
              text: cleaned,
              confidence: line.confidence,
              x0: line.bbox.x0,
              y0: line.bbox.y0,
              x1: line.bbox.x1,
              y1: line.bbox.y1,
            });
          }
        }
      }
    }

    // Fallback if blocks were empty but data.text exists
    if (rawLines.length === 0 && data.text?.trim()) {
      const text = data.text.trim();
      rawLines.push({
        text,
        confidence: data.confidence || 70,
        x0: imgW * 0.1,
        y0: imgH * 0.4,
        x1: imgW * 0.9,
        y1: imgH * 0.55,
      });
    }

    const boxes: DetectedBox[] = [];
    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i];
      const tr = await translateOffline(
        line.text,
        sourceLang,
        targetLang,
        customGlossary
      );
      boxes.push({
        id: `box_${Date.now()}_${i}`,
        x: Math.max(0, Math.min(1, line.x0 / imgW)),
        y: Math.max(0, Math.min(1, line.y0 / imgH)),
        width: Math.max(0.05, Math.min(1, (line.x1 - line.x0) / imgW)),
        height: Math.max(0.03, Math.min(1, (line.y1 - line.y0) / imgH)),
        sourceText: line.text,
        translatedText: tr.translatedText || line.text,
        confidence: Math.round(line.confidence),
        engine: tr.engine,
        glosses: tr.glosses,
      });
    }

    const fullSourceText = boxes.map((b) => b.sourceText).join('\n');
    const fullTranslatedText = boxes.map((b) => b.translatedText).join('\n');

    return {boxes, fullSourceText, fullTranslatedText};
  };

  const next = workerQueue.then(runTask, runTask);
  workerQueue = next.catch(() => undefined);
  return next;
}

export async function terminateOcrWorker() {
  if (activeWorker) {
    try {
      await activeWorker.terminate();
    } catch {
      // Ignore
    }
    activeWorker = null;
    activeLangTess = null;
  }
}

// === IndexedDB Keyval Store Inspection for Offline OCR Packs ===
const IDB_NAME = 'keyval-store';
const IDB_STORE = 'keyval';

function openKeyvalDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getCachedValue(key: string): Promise<Uint8Array | undefined> {
  try {
    const db = await openKeyvalDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as Uint8Array | undefined);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return undefined;
  }
}

async function deleteCachedValue(key: string): Promise<void> {
  const db = await openKeyvalDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function getOfflinePackStatuses(): Promise<OfflinePackInfo[]> {
  const results: OfflinePackInfo[] = [];
  for (const lang of LANGUAGES) {
    const key = `./${lang.tessCode}.traineddata`;
    const cachedData = await getCachedValue(key);
    const altData = cachedData ? undefined : await getCachedValue(`${lang.tessCode}.traineddata`);
    const payload = cachedData ?? altData;
    const bytes =
      payload instanceof Uint8Array
        ? payload.byteLength
        : payload && typeof (payload as {byteLength?: number}).byteLength === 'number'
          ? (payload as {byteLength: number}).byteLength
          : 0;
    results.push({
      code: lang.code,
      tessCode: lang.tessCode,
      name: lang.name,
      nativeName: lang.nativeName,
      packSizeMb: lang.packSizeMb,
      cached: bytes > 0,
      cachedBytes: bytes,
    });
  }
  return results;
}

export async function downloadOfflinePack(
  code: LangCode,
  onProgress?: (status: string, progress: number) => void
): Promise<void> {
  const lang = getLanguageInfo(code);
  const worker = await createWorker(
    lang.tessCode,
    OEM.LSTM_ONLY,
    getWorkerOptions(onProgress)
  );
  await worker.terminate();
}

export async function removeOfflinePack(code: LangCode): Promise<void> {
  const lang = getLanguageInfo(code);
  await deleteCachedValue(`./${lang.tessCode}.traineddata`);
  await deleteCachedValue(`${lang.tessCode}.traineddata`);
  if (activeLangTess === lang.tessCode) {
    await terminateOcrWorker();
  }
}
