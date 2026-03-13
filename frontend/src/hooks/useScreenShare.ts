"use client";

import { useRef, useState, useCallback } from "react";

export function useScreenShare(
  onFrame: (base64: string, mimeType: string) => void,
  fps: number = 1
) {
  const [isSharing, setIsSharing] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Attach the stream to a visible <video> element for preview
  const attachPreview = useCallback((videoEl: HTMLVideoElement | null) => {
    if (videoEl && streamRef.current) {
      videoEl.srcObject = streamRef.current;
      videoEl.play().catch(() => {});
    }
  }, []);

  const startSharing = useCallback(async (): Promise<boolean> => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 5 },
        audio: false,
      });

      streamRef.current = stream;

      const video = document.createElement("video");
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      await video.play();
      videoRef.current = video;

      const canvas = document.createElement("canvas");
      canvasRef.current = canvas;

      intervalRef.current = setInterval(() => {
        if (!video.videoWidth || !video.videoHeight) return;

        const maxDim = 1024;
        let w = video.videoWidth;
        let h = video.videoHeight;
        if (w > maxDim || h > maxDim) {
          const scale = maxDim / Math.max(w, h);
          w = Math.round(w * scale);
          h = Math.round(h * scale);
        }

        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(video, 0, 0, w, h);

        const dataUrl = canvas.toDataURL("image/jpeg", 0.7);
        const base64 = dataUrl.split(",")[1];
        onFrame(base64, "image/jpeg");
      }, 1000 / fps);

      stream.getVideoTracks()[0].onended = () => {
        stopSharing();
      };

      setIsSharing(true);
      return true;
    } catch (err) {
      console.error("Failed to start screen sharing:", err);
      return false;
    }
  }, [onFrame, fps]);

  const stopSharing = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
      videoRef.current = null;
    }
    canvasRef.current = null;
    setIsSharing(false);
  }, []);

  return { isSharing, startSharing, stopSharing, attachPreview, stream: streamRef };
}
