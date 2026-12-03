import {useCallback, useEffect, useRef, useState} from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export interface UseSpeechToTextOptions {
  langBcp47: string;
  onFinalTranscript: (text: string) => void;
}

export function useSpeechToText({
  langBcp47,
  onFinalTranscript,
}: UseSpeechToTextOptions) {
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;

  const [isSupported] = useState(() => getSpeechRecognitionCtor() !== null);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already ended
      }
    }
    setIsListening(false);
    setInterimText('');
  }, []);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  // Stop active listening cleanly if the source language changes mid-session
  useEffect(() => {
    if (isListening) {
      stopListening();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [langBcp47]);

  const startListening = useCallback(async () => {
    setErrorMsg(null);
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setErrorMsg(
        'Browser ini belum mendukung dikte suara (Web Speech Recognition).'
      );
      return;
    }

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        audioStream.getTracks().forEach((track) => track.stop());
      } catch (err) {
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setErrorMsg(
            'Izin mikrofon ditolak. Aktifkan izin mikrofon di pengaturan browser.'
          );
          return;
        }
        if (name === 'NotFoundError') {
          setErrorMsg('Mikrofon tidak ditemukan pada perangkat ini.');
          return;
        }
      }
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }

    try {
      const rec = new Ctor();
      rec.lang = langBcp47;
      rec.continuous = true;
      rec.interimResults = true;

      rec.onresult = (event) => {
        let interim = '';
        let finalChunk = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0]?.transcript ?? '';
          if (res.isFinal) {
            finalChunk += text;
          } else {
            interim += text;
          }
        }

        setInterimText(interim.trim());
        if (finalChunk.trim()) {
          onFinalRef.current(finalChunk.trim());
        }
      };

      rec.onerror = (event) => {
        const errorMap: Record<string, string> = {
          'not-allowed':
            'Izin mikrofon ditolak. Aktifkan izin mikrofon di pengaturan browser.',
          'service-not-allowed':
            'Layanan mikrofon tidak diizinkan pada konteks browser ini.',
          'no-speech':
            'Suara belum terdengar. Coba bicara lebih dekat ke mikrofon.',
          'audio-capture':
            'Mikrofon tidak ditemukan pada perangkat ini.',
          network:
            'Layanan dikte suara browser memerlukan koneksi atau paket suara sistem. Gunakan papan ketik untuk input 100% offline.',
        };
        if (event.error !== 'aborted') {
          setErrorMsg(
            errorMap[event.error] ?? `Dikte suara terhenti (${event.error}).`
          );
        }
        setIsListening(false);
        setInterimText('');
      };

      rec.onend = () => {
        setIsListening(false);
        setInterimText('');
      };

      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      setErrorMsg('Gagal memulai mikrofon untuk dikte suara.');
      setIsListening(false);
    }
  }, [langBcp47]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  return {
    isSupported,
    isListening,
    interimText,
    errorMsg,
    clearError: () => setErrorMsg(null),
    startListening,
    stopListening,
    toggleListening,
  };
}
