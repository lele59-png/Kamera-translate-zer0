import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Camera,
  Check,
  Copy,
  Eye,
  Flashlight,
  ImagePlus,
  Layers,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {getLanguageInfo} from '../data/languages';
import {SAMPLE_SCENES, type SampleScene} from '../data/sampleCanvases';
import {runOcrAndTranslate} from '../services/offlineOcr';
import {speakOffline} from '../services/offlineSpeech';
import type {
  CustomGlossaryEntry,
  DetectedBox,
  HistoryItem,
  LangCode,
} from '../types/translator';

interface CameraTranslatorProps {
  sourceLang: LangCode;
  targetLang: LangCode;
  customGlossary: CustomGlossaryEntry[];
  onChangeSourceLang: (lang: LangCode) => void;
  onSaveHistory: (item: Omit<HistoryItem, 'id' | 'timestamp' | 'favorite'>) => void;
  onSyncToTextMode: (sourceText: string, translatedText: string) => void;
}

interface MediaMetrics {
  offsetX: number;
  offsetY: number;
  renderW: number;
  renderH: number;
}

export const CameraTranslator: React.FC<CameraTranslatorProps> = ({
  sourceLang,
  targetLang,
  customGlossary,
  onChangeSourceLang,
  onSaveHistory,
  onSyncToTextMode,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const isScanningRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const [frozenImageUrl, setFrozenImageUrl] = useState<string | null>(null);
  const [frozenDimensions, setFrozenDimensions] = useState<{w: number; h: number}>({
    w: 1280,
    h: 720,
  });
  const [autoLiveScan, setAutoLiveScan] = useState(false);
  const [highContrastOcr, setHighContrastOcr] = useState(true);
  const [showOriginalOverlay, setShowOriginalOverlay] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<{label: string; pct: number} | null>(
    null
  );
  const [boxes, setBoxes] = useState<DetectedBox[]>([]);
  const [selectedBoxId, setSelectedBoxId] = useState<string | null>(null);
  const [fullSource, setFullSource] = useState('');
  const [fullTranslated, setFullTranslated] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeSampleName, setActiveSampleName] = useState<string | null>(null);

  const [mediaMetrics, setMediaMetrics] = useState<MediaMetrics>({
    offsetX: 0,
    offsetY: 0,
    renderW: 1,
    renderH: 1,
  });

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user' = facingMode) => {
      stopCamera();
      setCameraError(null);
      setFrozenImageUrl(null);
      setActiveSampleName(null);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Browser atau konteks saat ini belum mendukung akses kamera langsung. Gunakan Galeri atau Uji Sampel.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: {ideal: mode},
            width: {ideal: 1280},
            height: {ideal: 720},
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const track = stream.getVideoTracks()[0];
        const caps = track?.getCapabilities?.() as {torch?: boolean} | undefined;
        setTorchSupported(Boolean(caps?.torch));
        setCameraActive(true);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Izin kamera ditolak atau tidak tersedia';
        setCameraError(
          `Kamera tidak dapat dibuka (${msg}). Anda tetap dapat memindai foto dari galeri atau memakai sampel offline.`
        );
      }
    },
    [facingMode, stopCamera]
  );

  useEffect(() => {
    startCamera('environment');
    return () => {
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateMediaMetrics = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const sw = stage.clientWidth;
    const sh = stage.clientHeight;
    if (!sw || !sh) return;

    let natW = frozenDimensions.w;
    let natH = frozenDimensions.h;

    if (!frozenImageUrl && videoRef.current && videoRef.current.videoWidth > 0) {
      natW = videoRef.current.videoWidth;
      natH = videoRef.current.videoHeight;
    }

    const useCover = !frozenImageUrl;
    const scale = useCover
      ? Math.max(sw / natW, sh / natH)
      : Math.min(sw / natW, sh / natH);
    const renderW = natW * scale;
    const renderH = natH * scale;
    const offsetX = (sw - renderW) / 2;
    const offsetY = (sh - renderH) / 2;

    setMediaMetrics({offsetX, offsetY, renderW, renderH});
  }, [frozenDimensions, frozenImageUrl]);

  useEffect(() => {
    updateMediaMetrics();
    const stage = stageRef.current;
    if (!stage) return;
    const ro = new ResizeObserver(() => updateMediaMetrics());
    ro.observe(stage);
    return () => ro.disconnect();
  }, [updateMediaMetrics]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) return;
    try {
      const next = !torchOn;
      await track.applyConstraints({
        advanced: [{torch: next} as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const switchCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    startCamera(next);
  };

  const preprocessCanvasForOcr = (
    srcCanvas: HTMLCanvasElement,
    enhance: boolean
  ): HTMLCanvasElement => {
    if (!enhance) return srcCanvas;
    const out = document.createElement('canvas');
    out.width = srcCanvas.width;
    out.height = srcCanvas.height;
    const ctx = out.getContext('2d');
    if (!ctx) return srcCanvas;
    ctx.drawImage(srcCanvas, 0, 0);
    const imgData = ctx.getImageData(0, 0, out.width, out.height);
    const d = imgData.data;
    // Fast luminance & contrast stretch for sharper OCR on signs/menus
    const contrast = 1.32;
    const intercept = 128 * (1 - contrast);
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const boosted = Math.max(0, Math.min(255, lum * contrast + intercept));
      d[i] = boosted;
      d[i + 1] = boosted;
      d[i + 2] = boosted;
    }
    ctx.putImageData(imgData, 0, 0);
    return out;
  };

  const processCanvas = useCallback(
    async (
      rawCanvas: HTMLCanvasElement,
      mode: 'camera' | 'image',
      saveToHistory: boolean,
      overrideSourceLang?: LangCode
    ) => {
      if (isScanningRef.current) return;
      isScanningRef.current = true;
      setIsProcessing(true);

      const effectiveSource = overrideSourceLang ?? sourceLang;

      try {
        const ocrCanvas = preprocessCanvasForOcr(rawCanvas, highContrastOcr);
        const result = await runOcrAndTranslate(
          ocrCanvas,
          effectiveSource,
          targetLang,
          customGlossary,
          (status, progress) => {
            const labelMap: Record<string, string> = {
              'loading tesseract core': 'Memuat mesin OCR lokal',
              'initializing tesseract': 'Menyiapkan pengenal teks',
              'loading language traineddata': 'Memuat paket bahasa offline',
              'initializing api': 'Mengaktifkan OCR',
              'recognizing text': 'Membaca teks pada gambar',
            };
            setOcrProgress({
              label: labelMap[status] ?? 'Memproses teks',
              pct: Math.round(progress * 100),
            });
          }
        );

        setBoxes(result.boxes);
        setFullSource(result.fullSourceText);
        setFullTranslated(result.fullTranslatedText);
        setSelectedBoxId(result.boxes[0]?.id ?? null);

        if (saveToHistory && result.fullSourceText.trim()) {
          onSaveHistory({
            sourceText: result.fullSourceText,
            translatedText: result.fullTranslatedText,
            sourceLang: effectiveSource,
            targetLang,
            engine: result.boxes[0]?.engine ?? 'offline-lexicon',
            mode,
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal membaca teks';
        setCameraError(`OCR gagal: ${msg}`);
      } finally {
        isScanningRef.current = false;
        setIsProcessing(false);
        setOcrProgress(null);
      }
    },
    [customGlossary, highContrastOcr, onSaveHistory, sourceLang, targetLang]
  );

  const captureFromVideo = useCallback(
    async (freezeFrame: boolean) => {
      const video = videoRef.current;
      if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      setFrozenDimensions({w: canvas.width, h: canvas.height});
      if (freezeFrame) {
        setAutoLiveScan(false);
        setFrozenImageUrl(canvas.toDataURL('image/jpeg', 0.92));
      }

      await processCanvas(canvas, 'camera', freezeFrame);
    },
    [processCanvas]
  );

  // Continuous live AR scanning interval when autoLiveScan is enabled
  useEffect(() => {
    if (!autoLiveScan || !cameraActive || frozenImageUrl) return;
    captureFromVideo(false);
    const id = window.setInterval(() => {
      if (!isScanningRef.current) {
        captureFromVideo(false);
      }
    }, 2400);
    return () => window.clearInterval(id);
  }, [autoLiveScan, cameraActive, frozenImageUrl, captureFromVideo]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAutoLiveScan(false);
    setActiveSampleName(file.name);
    setCameraError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onload = async () => {
        const maxDim = 1400;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        setFrozenDimensions({w: canvas.width, h: canvas.height});
        setFrozenImageUrl(canvas.toDataURL('image/jpeg', 0.92));
        await processCanvas(canvas, 'image', true);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const runSampleScene = async (scene: SampleScene) => {
    setAutoLiveScan(false);
    setCameraError(null);
    setActiveSampleName(scene.title);
    if (scene.sourceLang !== sourceLang) {
      onChangeSourceLang(scene.sourceLang);
    }
    const canvas = scene.renderToCanvas();
    setFrozenDimensions({w: canvas.width, h: canvas.height});
    setFrozenImageUrl(canvas.toDataURL('image/png'));
    await processCanvas(canvas, 'image', true, scene.sourceLang);
  };

  const resetToLiveCamera = () => {
    setFrozenImageUrl(null);
    setBoxes([]);
    setSelectedBoxId(null);
    setFullSource('');
    setFullTranslated('');
    setActiveSampleName(null);
    if (!cameraActive) {
      startCamera(facingMode);
    }
  };

  const copyText = async (text: string, id: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const selectedBox = boxes.find((b) => b.id === selectedBoxId) ?? null;
  const srcInfo = getLanguageInfo(sourceLang);
  const tgtInfo = getLanguageInfo(targetLang);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Left / Main Viewfinder Stage */}
      <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-3">
        <div
          ref={stageRef}
          className="relative w-full h-[56vh] min-h-[360px] max-h-[680px] lg:h-[620px] rounded-2xl overflow-hidden bg-[#07090D] border border-slate-200 dark:border-slate-800 select-none"
        >
          {/* Live Camera Video */}
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            onLoadedMetadata={updateMediaMetrics}
            className={`w-full h-full object-cover transition-opacity duration-200 ${
              frozenImageUrl || !cameraActive ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          />

          {/* Frozen Capture / Uploaded Photo / Sample Canvas */}
          {frozenImageUrl && (
            <img
              src={frozenImageUrl}
              alt={activeSampleName ?? 'Bingkai kamera yang dibekukan'}
              referrerPolicy="no-referrer"
              onLoad={updateMediaMetrics}
              className="absolute inset-0 w-full h-full object-contain bg-[#07090D]"
            />
          )}

          {/* Optical Viewfinder Corner Reticle (when live & no freeze) */}
          {!frozenImageUrl && cameraActive && (
            <div className="pointer-events-none absolute inset-6 sm:inset-10">
              <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-amber-400/90 rounded-tl-md" />
              <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-amber-400/90 rounded-tr-md" />
              <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-amber-400/90 rounded-bl-md" />
              <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-amber-400/90 rounded-br-md" />
              {autoLiveScan && (
                <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent animate-scan-beam" />
              )}
            </div>
          )}

          {/* Empty / Fallback Camera State */}
          {!cameraActive && !frozenImageUrl && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#090C12]">
              <div className="w-14 h-14 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center mb-4">
                <Camera className="w-7 h-7 text-amber-400" />
              </div>
              <h2 className="text-lg font-semibold text-white">
                Kamera Siap Dipindai
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-slate-400 leading-relaxed">
                {cameraError ??
                  'Arahkan kamera ke papan petunjuk, menu restoran, atau label kemasan untuk menerjemahkan secara langsung tanpa internet.'}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => startCamera(facingMode)}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-sm font-semibold hover:bg-amber-400 transition whitespace-nowrap"
                >
                  <Camera className="w-4 h-4" />
                  <span>Aktifkan Kamera</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 text-slate-100 border border-slate-700 text-sm font-medium hover:bg-slate-700 transition whitespace-nowrap"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>Pilih Foto</span>
                </button>
              </div>
            </div>
          )}

          {/* Real AR Bounding Box Overlay */}
          {boxes.length > 0 && (
            <div
              className="absolute pointer-events-none"
              style={{
                left: `${mediaMetrics.offsetX}px`,
                top: `${mediaMetrics.offsetY}px`,
                width: `${mediaMetrics.renderW}px`,
                height: `${mediaMetrics.renderH}px`,
              }}
            >
              {boxes.map((box) => {
                const isSelected = box.id === selectedBoxId;
                const displayText = showOriginalOverlay
                  ? box.sourceText
                  : box.translatedText;
                const fontSizePx = Math.max(
                  11,
                  Math.min(20, box.height * mediaMetrics.renderH * 0.62)
                );

                return (
                  <button
                    key={box.id}
                    type="button"
                    onClick={() => setSelectedBoxId(box.id)}
                    style={{
                      left: `${box.x * 100}%`,
                      top: `${box.y * 100}%`,
                      minWidth: `${box.width * 100}%`,
                      minHeight: `${box.height * 100}%`,
                      fontSize: `${fontSizePx}px`,
                    }}
                    className={`pointer-events-auto absolute text-left px-1.5 py-0.5 rounded-md leading-tight font-semibold transition-transform active:scale-[0.98] ${
                      isSelected
                        ? 'bg-amber-400 text-slate-950 ring-2 ring-white z-20 shadow-lg'
                        : 'bg-[#0B0E14]/90 text-amber-300 border border-amber-400/60 hover:bg-[#0B0E14] z-10'
                    }`}
                    title={`${box.sourceText} → ${box.translatedText}`}
                  >
                    <span className="block truncate max-w-[280px] sm:max-w-[420px]">
                      {displayText}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Top Floating Camera Utility Strip */}
          <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2 pointer-events-none">
            <div className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0B0E14]/80 backdrop-blur-md border border-white/10 text-xs text-slate-200">
              <Layers className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate max-w-[180px] sm:max-w-xs">
                {activeSampleName
                  ? activeSampleName
                  : frozenImageUrl
                    ? 'Bingkai Dibekukan'
                    : autoLiveScan
                      ? 'Pindai Otomatis Aktif'
                      : 'Siap Memindai'}
              </span>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5">
              {torchSupported && !frozenImageUrl && (
                <button
                  type="button"
                  onClick={toggleTorch}
                  aria-label="Lampu Kilat"
                  className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl backdrop-blur-md border transition ${
                    torchOn
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-[#0B0E14]/80 text-slate-200 border-white/10 hover:bg-slate-800'
                  }`}
                >
                  <Flashlight className="w-4 h-4" />
                </button>
              )}

              {cameraActive && !frozenImageUrl && (
                <button
                  type="button"
                  onClick={switchCamera}
                  aria-label="Putar Kamera"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0B0E14]/80 backdrop-blur-md border border-white/10 text-slate-200 hover:bg-slate-800 transition"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              )}

              {boxes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowOriginalOverlay((v) => !v)}
                  className="min-h-[44px] px-3 flex items-center gap-1.5 rounded-xl bg-[#0B0E14]/80 backdrop-blur-md border border-white/10 text-xs font-medium text-slate-200 hover:bg-slate-800 transition whitespace-nowrap"
                >
                  <Eye className="w-4 h-4 text-amber-400" />
                  <span>{showOriginalOverlay ? 'Teks Asli' : 'Hasil AR'}</span>
                </button>
              )}
            </div>
          </div>

          {/* OCR Processing Overlay */}
          {isProcessing && (
            <div className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:w-72 rounded-xl bg-[#0B0E14]/90 backdrop-blur-md border border-amber-500/30 p-3 text-xs text-slate-100">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="font-medium truncate">
                  {ocrProgress?.label ?? 'Memproses OCR offline'}
                </span>
                <span className="font-mono tabular-nums text-amber-400">
                  {ocrProgress?.pct ?? 0}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-150"
                  style={{width: `${Math.max(8, ocrProgress?.pct ?? 12)}%`}}
                />
              </div>
            </div>
          )}
        </div>

        {/* Ergonomic Thumb-Zone Camera Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-2xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/90 text-slate-800 dark:text-slate-200 text-xs font-medium hover:bg-slate-200 dark:hover:bg-slate-700 transition whitespace-nowrap"
            >
              <ImagePlus className="w-4 h-4" />
              <span>Galeri</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => setHighContrastOcr((v) => !v)}
              className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium border transition whitespace-nowrap ${
                highContrastOcr
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Kontras OCR</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {frozenImageUrl ? (
              <button
                type="button"
                onClick={resetToLiveCamera}
                className="inline-flex items-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-sm font-semibold hover:bg-amber-400 active:scale-[0.98] transition whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Kembali ke Kamera</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!cameraActive}
                  onClick={() => setAutoLiveScan((v) => !v)}
                  className={`inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition whitespace-nowrap disabled:opacity-40 ${
                    autoLiveScan
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {autoLiveScan ? (
                    <>
                      <Pause className="w-4 h-4" />
                      <span>Jeda Live</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      <span>Live Auto</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={!cameraActive || isProcessing}
                  onClick={() => captureFromVideo(true)}
                  className="inline-flex items-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-sm font-semibold hover:bg-amber-400 active:scale-[0.98] transition whitespace-nowrap disabled:opacity-40"
                >
                  <ScanLine className="w-4 h-4" />
                  <span>Jepret & Terjemah</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Instant Offline Sample Scenes Strip */}
        <div className="rounded-2xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 p-3.5">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Uji Coba Sampel Tanpa Kamera
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              OCR & terjemahan lokal instan
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {SAMPLE_SCENES.map((scene) => (
              <button
                key={scene.id}
                type="button"
                disabled={isProcessing}
                onClick={() => runSampleScene(scene)}
                className={`text-left p-2.5 rounded-xl border transition min-h-[56px] ${
                  activeSampleName === scene.title
                    ? 'border-amber-500 bg-amber-500/10'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50 dark:bg-slate-900/60'
                }`}
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {scene.title}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {scene.subtitle}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right / Bottom Inspector Panel */}
      <div className="lg:col-span-5 xl:col-span-4 flex flex-col gap-3">
        <div className="flex-1 rounded-2xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Hasil Terjemahan AR
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {boxes.length} blok terdeteksi
              </span>
            </div>

            {boxes.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Belum ada teks yang dipindai
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                  Tekan <strong>Jepret & Terjemah</strong>, aktifkan{' '}
                  <strong>Live Auto</strong>, atau pilih salah satu{' '}
                  <strong>Sampel</strong> di bawah viewfinder.
                </p>
              </div>
            ) : (
              <div className="mt-3 space-y-4">
                {/* Selected AR Box Breakdown */}
                {selectedBox && (
                  <div className="rounded-xl bg-slate-50 dark:bg-[#0D1118] border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        {srcInfo.name} → {tgtInfo.name}
                      </span>
                      <span className="font-mono tabular-nums">
                        Akurasi OCR {selectedBox.confidence}%
                      </span>
                    </div>

                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mb-0.5">
                        Teks Terdeteksi
                      </div>
                      <p
                        dir={srcInfo.dir}
                        className="text-sm font-medium text-slate-800 dark:text-slate-200 break-words"
                      >
                        {selectedBox.sourceText}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                      <div className="text-xs text-amber-600 dark:text-amber-400 mb-0.5">
                        Terjemahan Offline
                      </div>
                      <p
                        dir={tgtInfo.dir}
                        className="text-base font-semibold text-slate-900 dark:text-white break-words"
                      >
                        {selectedBox.translatedText}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          speakOffline(selectedBox.translatedText, targetLang)
                        }
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-amber-500" />
                        <span>Ucapkan</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          copyText(selectedBox.translatedText, selectedBox.id)
                        }
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                      >
                        {copiedId === selectedBox.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Tersalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Salin</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* Full Scanned Transcript */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Seluruh Baris Terbaca
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyText(fullTranslated, 'full')}
                        className="text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline"
                      >
                        {copiedId === 'full' ? 'Tersalin' : 'Salin Semua'}
                      </button>
                      <span aria-hidden="true" className="text-slate-400">
                        ·
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onSyncToTextMode(fullSource, fullTranslated)
                        }
                        className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:underline"
                      >
                        Edit di Mode Teks
                      </button>
                    </div>
                  </div>

                  <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                    {boxes.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBoxId(b.id)}
                        className={`w-full text-left px-3 py-2.5 transition ${
                          b.id === selectedBoxId
                            ? 'bg-amber-500/10'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-900/50'
                        }`}
                      >
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {b.sourceText}
                        </div>
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-0.5 break-words">
                          {b.translatedText}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Mesin OCR: Tesseract WASM Lokal</span>
            <span>Terjemahan: 100% Offline</span>
          </div>
        </div>
      </div>
    </div>
  );
};
