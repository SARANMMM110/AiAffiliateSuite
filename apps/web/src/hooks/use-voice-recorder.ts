import { useCallback, useEffect, useRef, useState } from "react";

export type RecorderState =
  | "idle"
  | "requesting"
  | "ready"
  | "recording"
  | "stopped"
  | "denied"
  | "unsupported";

function pickMimeType(): string | undefined {
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg",
  ];
  for (const type of candidates) {
    if (
      typeof MediaRecorder !== "undefined" &&
      MediaRecorder.isTypeSupported(type)
    ) {
      return type;
    }
  }
  return undefined;
}

export function useVoiceRecorder() {
  const [state, setState] = useState<RecorderState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [level, setLevel] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  const mediaRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const cleanupStream = useCallback(() => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    analyserRef.current = null;
    void audioCtxRef.current?.close().catch(() => undefined);
    audioCtxRef.current = null;
    mediaRef.current?.getTracks().forEach((t) => t.stop());
    mediaRef.current = null;
    recorderRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cleanupStream();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [cleanupStream, objectUrl]);

  const monitorLevel = useCallback(() => {
    const analyser = analyserRef.current;
    if (!analyser) return;
    const data = new Uint8Array(analyser.fftSize);
    const tick = () => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i += 1) {
        const v = (data[i]! - 128) / 128;
        sum += v * v;
      }
      setLevel(Math.min(1, Math.sqrt(sum / data.length) * 3));
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const prepare = useCallback(async () => {
    setError(null);
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setState("unsupported");
      setError("This browser does not support microphone recording.");
      return;
    }
    setState("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRef.current = stream;
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      analyserRef.current = analyser;
      setState("ready");
    } catch {
      setState("denied");
      setError("Microphone permission was denied or unavailable.");
    }
  }, []);

  const start = useCallback(async () => {
    setError(null);
    if (!mediaRef.current) await prepare();
    if (!mediaRef.current) return;
    chunksRef.current = [];
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    setObjectUrl(null);
    setBlob(null);
    const mimeType = pickMimeType();
    const recorder = new MediaRecorder(
      mediaRef.current,
      mimeType ? { mimeType } : undefined,
    );
    recorderRef.current = recorder;
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunksRef.current.push(ev.data);
    };
    recorder.onstop = () => {
      const type = recorder.mimeType || mimeType || "audio/webm";
      const next = new Blob(chunksRef.current, { type });
      setBlob(next);
      setObjectUrl(URL.createObjectURL(next));
      setState("stopped");
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      setLevel(0);
    };
    recorder.start(200);
    setElapsedMs(0);
    setState("recording");
    monitorLevel();
    timerRef.current = window.setInterval(() => {
      setElapsedMs((ms) => ms + 200);
    }, 200);
  }, [monitorLevel, objectUrl, prepare]);

  const stop = useCallback(() => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    recorderRef.current?.stop();
    mediaRef.current?.getTracks().forEach((t) => t.stop());
  }, []);

  const cancel = useCallback(() => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    try {
      recorderRef.current?.stop();
    } catch {
      /* ignore */
    }
    cleanupStream();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    setObjectUrl(null);
    setBlob(null);
    setElapsedMs(0);
    setLevel(0);
    setState("idle");
  }, [cleanupStream, objectUrl]);

  return {
    state,
    error,
    elapsedMs,
    level,
    blob,
    objectUrl,
    prepare,
    start,
    stop,
    cancel,
  };
}
