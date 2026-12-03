import {useCallback, useEffect, useState} from 'react';

export type MediaPermState = 'granted' | 'denied' | 'prompt' | 'unknown';

async function queryPermission(name: 'camera' | 'microphone'): Promise<MediaPermState> {
  if (typeof navigator === 'undefined' || !navigator.permissions?.query) {
    return 'unknown';
  }
  try {
    const status = await navigator.permissions.query({
      name: name as PermissionName,
    });
    return status.state as MediaPermState;
  } catch {
    return 'unknown';
  }
}

export function useMediaPermissions() {
  const [cameraState, setCameraState] = useState<MediaPermState>('unknown');
  const [micState, setMicState] = useState<MediaPermState>('unknown');
  const [requesting, setRequesting] = useState<'camera' | 'mic' | 'both' | null>(
    null
  );
  const [feedback, setFeedback] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [cam, mic] = await Promise.all([
      queryPermission('camera'),
      queryPermission('microphone'),
    ]);
    setCameraState(cam);
    setMicState(mic);
  }, []);

  useEffect(() => {
    refresh();
    let camStatus: PermissionStatus | null = null;
    let micStatus: PermissionStatus | null = null;

    const attach = async () => {
      if (!navigator.permissions?.query) return;
      try {
        camStatus = await navigator.permissions.query({
          name: 'camera' as PermissionName,
        });
        camStatus.onchange = () => {
          setCameraState((camStatus?.state as MediaPermState) ?? 'unknown');
        };
      } catch {
        // Ignore unsupported query
      }
      try {
        micStatus = await navigator.permissions.query({
          name: 'microphone' as PermissionName,
        });
        micStatus.onchange = () => {
          setMicState((micStatus?.state as MediaPermState) ?? 'unknown');
        };
      } catch {
        // Ignore unsupported query
      }
    };
    attach();

    return () => {
      if (camStatus) camStatus.onchange = null;
      if (micStatus) micStatus.onchange = null;
    };
  }, [refresh]);

  const requestPermission = useCallback(
    async (kind: 'camera' | 'mic' | 'both'): Promise<boolean> => {
      setFeedback(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setFeedback(
          'Browser atau konteks saat ini belum mendukung permintaan izin kamera/mikrofon.'
        );
        return false;
      }

      setRequesting(kind);
      try {
        const constraints: MediaStreamConstraints = {
          video:
            kind === 'camera' || kind === 'both'
              ? {facingMode: {ideal: 'environment'}}
              : false,
          audio: kind === 'mic' || kind === 'both',
        };
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        stream.getTracks().forEach((track) => track.stop());

        if (kind === 'camera' || kind === 'both') setCameraState('granted');
        if (kind === 'mic' || kind === 'both') setMicState('granted');
        setFeedback(
          kind === 'both'
            ? 'Izin kamera dan mikrofon berhasil diaktifkan.'
            : kind === 'camera'
              ? 'Izin kamera berhasil diaktifkan.'
              : 'Izin mikrofon berhasil diaktifkan.'
        );
        return true;
      } catch (err) {
        const name = err instanceof DOMException ? err.name : '';
        const denied =
          name === 'NotAllowedError' || name === 'PermissionDeniedError';
        if (denied) {
          if (kind === 'camera' || kind === 'both') setCameraState('denied');
          if (kind === 'mic' || kind === 'both') setMicState('denied');
          setFeedback(
            'Izin ditolak. Buka ikon gembok / pengaturan situs di browser untuk mengizinkan Kamera dan Mikrofon.'
          );
        } else if (name === 'NotFoundError') {
          setFeedback(
            'Perangkat kamera atau mikrofon tidak ditemukan pada perangkat ini.'
          );
        } else {
          setFeedback(
            err instanceof Error
              ? err.message
              : 'Gagal meminta izin perangkat.'
          );
        }
        return false;
      } finally {
        setRequesting(null);
      }
    },
    []
  );

  return {
    cameraState,
    micState,
    requesting,
    feedback,
    clearFeedback: () => setFeedback(null),
    refresh,
    requestCamera: () => requestPermission('camera'),
    requestMic: () => requestPermission('mic'),
    requestBoth: () => requestPermission('both'),
  };
}
