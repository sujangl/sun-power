import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CameraOff, ImageUp, ScanLine } from 'lucide-react';
import { extractQrTokenFromScan } from '../../utils/evPaymentAccount';

interface QrCameraScannerProps {
  onDecoded: (token: string, rawText: string) => void;
}

export const QrCameraScanner: React.FC<QrCameraScannerProps> = ({ onDecoded }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafTimerRef = useRef<number | null>(null);
  const onDecodedRef = useRef(onDecoded);
  onDecodedRef.current = onDecoded;

  const [cameraActive, setCameraActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (rafTimerRef.current !== null) {
      window.clearTimeout(rafTimerRef.current);
      rafTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  // Attach MediaStream ONLY after React mounts the <video> element, then run jsQR scan loop
  useEffect(() => {
    if (!cameraActive || !streamRef.current || !videoRef.current) return;

    const videoEl = videoRef.current;
    videoEl.srcObject = streamRef.current;
    videoEl.muted = true;
    videoEl.playsInline = true;

    let cancelled = false;
    void videoEl.play().catch(() => {
      // Autoplay handled by user gesture when toggling camera
    });

    const scanFrame = () => {
      if (cancelled || !streamRef.current || !videoRef.current) return;

      const v = videoRef.current;
      if (v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
        if (!canvasRef.current) {
          canvasRef.current = document.createElement('canvas');
        }
        const canvas = canvasRef.current;
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(v.videoWidth, v.videoHeight));
        canvas.width = Math.max(1, Math.round(v.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(v.videoHeight * scale));

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const decoded = jsQR(imageData.data, canvas.width, canvas.height, {
            inversionAttempts: 'attemptBoth',
          });
          if (decoded?.data) {
            const token = extractQrTokenFromScan(decoded.data);
            setStatusMessage(`Scanned QR: ${token}`);
            stopCamera();
            onDecodedRef.current(token, decoded.data);
            return;
          }
        }
      }

      rafTimerRef.current = window.setTimeout(scanFrame, 220);
    };

    rafTimerRef.current = window.setTimeout(scanFrame, 220);
    return () => {
      cancelled = true;
      if (rafTimerRef.current !== null) {
        window.clearTimeout(rafTimerRef.current);
        rafTimerRef.current = null;
      }
    };
  }, [cameraActive, stopCamera]);

  const handleToggleCamera = async () => {
    if (cameraActive) {
      stopCamera();
      setStatusMessage(null);
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setErrorMessage(
        'Camera access requires HTTPS or http://localhost. Use "Scan QR Image" or enter the code below.',
      );
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMessage(
        'Camera API unavailable in this browser. Upload a QR screenshot using "Scan QR Image" or select a station chip.',
      );
      return;
    }

    setStarting(true);
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch {
        // Fallback for built-in laptop/USB webcams that reject ideal rear-camera constraints
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }

      streamRef.current = stream;
      setCameraActive(true);
      setStatusMessage('Camera live — hold charger QR code inside the frame...');
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMessage(
          'Camera permission blocked. Allow Camera in your browser site settings and try again.',
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setErrorMessage(
          'No webcam/camera found on this device. Use "Scan QR Image" or pick a quick station QR below.',
        );
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setErrorMessage(
          'Camera is busy in another app/tab. Close the other app or use "Scan QR Image".',
        );
      } else {
        setErrorMessage(
          'Could not start camera stream. Use "Scan QR Image" or select a station QR chip.',
        );
      }
      stopCamera();
    } finally {
      setStarting(false);
    }
  };

  const handleScanImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMessage(null);
    setStatusMessage(`Reading QR from "${file.name}"...`);

    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Invalid image'));
        el.src = objectUrl;
      });

      const canvas = canvasRef.current ?? document.createElement('canvas');
      canvasRef.current = canvas;
      const maxDim = 1024;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imageData.data, canvas.width, canvas.height, {
        inversionAttempts: 'attemptBoth',
      });
      if (!decoded?.data) {
        setStatusMessage(null);
        setErrorMessage(`No QR code detected inside "${file.name}". Try a clearer cropped image.`);
        return;
      }

      const token = extractQrTokenFromScan(decoded.data);
      setStatusMessage(`Decoded QR from image: ${token}`);
      stopCamera();
      onDecodedRef.current(token, decoded.data);
    } catch {
      setStatusMessage(null);
      setErrorMessage(`Could not read image "${file.name}".`);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void handleToggleCamera()}
          disabled={starting}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
            cameraActive
              ? 'border-[#E63946]/50 bg-[#E63946]/10 text-[#E63946]'
              : 'border-slate-200 text-forest-900 hover:bg-forest-50'
          }`}
        >
          {cameraActive ? (
            <>
              <CameraOff className="h-3.5 w-3.5" /> Stop Camera
            </>
          ) : (
            <>
              <Camera className="h-3.5 w-3.5 text-[#FFC857]" />{' '}
              {starting ? 'Starting Camera...' : 'Use Camera Scanner'}
            </>
          )}
        </button>

        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-forest-900 transition hover:bg-forest-50">
          <ImageUp className="h-3.5 w-3.5 text-[#FFC857]" /> Scan QR Image
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/*"
            onChange={(e) => void handleScanImageFile(e)}
            className="hidden"
          />
        </label>
      </div>

      {cameraActive && (
        <div className="relative overflow-hidden rounded-xl border border-[#FFC857]/50 bg-black">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="h-52 w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="flex h-36 w-36 items-center justify-center rounded-2xl border-2 border-[#FFC857] shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]">
              <ScanLine className="h-6 w-6 animate-pulse text-[#FFC857]" />
            </div>
          </div>
        </div>
      )}

      {statusMessage && (
        <p className="text-[11px] font-medium text-forest-800">{statusMessage}</p>
      )}
      {errorMessage && (
        <p className="rounded-lg border border-rose-300/60 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700">
          {errorMessage}
        </p>
      )}
    </div>
  );
};
