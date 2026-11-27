import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  OPENAI_BUILTIN_VOICE_SOURCE,
  withNarrationStyle,
  withVoiceTone,
  type VoiceProfileSummary,
  type VoiceQualityControls,
} from "@aas/shared";
import {
  CONTROL_SUPPORT,
  DEFAULT_VOICE_SETTINGS,
  NARRATION_PRESETS,
  VOICE_TONES,
} from "../lib/voice-quality-presets";
import { PageHeader } from "@/components/studio/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { pcmChunksToWavBlob } from "../lib/pcm-wav";
import { VOICE_TRAINING_SCRIPT } from "../lib/voice-training-script";
import {
  cloneVoiceVariant,
  createVoice,
  deleteVoice,
  getTrainingStatus,
  getVoice,
  listVoices,
  previewVoice,
  renameVoice,
  saveVoiceConfiguration,
  trainVoice,
  updateVoiceSettings,
  type VoiceDetail,
} from "../services/voices";

type RecState =
  | "idle"
  | "permission"
  | "recording"
  | "paused"
  | "stopped"
  | "denied"
  | "unsupported";

type LocalAnalysis = {
  durationSec?: number | null;
  mimeType?: string;
  byteSize?: number;
  sampleRateHz?: number | null;
  qualityFlags?: string[];
  rmsEnergy?: number | null;
  peakAmplitude?: number | null;
  quietFrameRatio?: number | null;
  activityRate?: number | null;
  unsupported?: string[];
  engine?: string;
};

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function VoiceStudioPage() {
  const [voices, setVoices] = useState<VoiceProfileSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<VoiceDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState("idle");
  const [consent, setConsent] = useState(false);
  const [profileName, setProfileName] = useState("My Personal Voice");

  const [recState, setRecState] = useState<RecState>("idle");
  const [recMs, setRecMs] = useState(0);
  const [level, setLevel] = useState(0);
  const levelRef = useRef(0);
  /** Peak RMS seen while recording — stop-moment level is often near silence. */
  const peakLevelRef = useRef(0);
  const [peakLevel, setPeakLevel] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [qualityNote, setQualityNote] = useState<string | null>(null);
  const [qualityOk, setQualityOk] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const pcmChunksRef = useRef<Float32Array[]>([]);
  const sampleRateRef = useRef(44100);
  const capturingRef = useRef(false);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recMsRef = useRef(0);

  const [settings, setSettings] = useState<VoiceQualityControls>(
    DEFAULT_VOICE_SETTINGS,
  );
  const [configName, setConfigName] = useState("My Default Voice");
  const [testText, setTestText] = useState(
    "Hello! This is my personal AI voice. I can now generate speech using my own voice whenever I need it.",
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  /** Only autoplay after an explicit Play / Generate click — never on page load. */
  const [autoPlayPreview, setAutoPlayPreview] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [history, setHistory] = useState<
    Array<{ text: string; url: string; at: string; style: string; tone: string }>
  >([]);

  /** Voice Training Studio is personal-voice only — hide catalog AI voices. */
  const personalVoices = useMemo(
    () =>
      voices.filter((v) => v.source !== OPENAI_BUILTIN_VOICE_SOURCE),
    [voices],
  );

  const selected = useMemo(
    () => personalVoices.find((v) => v.id === selectedId) ?? null,
    [personalVoices, selectedId],
  );

  const refresh = useCallback(async () => {
    const res = await listVoices();
    const personal = res.items.filter(
      (v) => v.source !== OPENAI_BUILTIN_VOICE_SOURCE,
    );
    setVoices(res.items);
    if (!selectedId && personal[0]) setSelectedId(personal[0].id);
    if (selectedId && !personal.some((v) => v.id === selectedId)) {
      setSelectedId(personal[0]?.id ?? null);
    }
  }, [selectedId]);

  useEffect(() => {
    void refresh().catch((e) =>
      setError(e instanceof Error ? e.message : "Failed to load voices"),
    );
  }, [refresh]);

  useEffect(() => {
    // Always reset playback when selection changes so Test Voice only
    // plays the currently selected saved voice.
    setPreviewUrl(null);
    setAutoPlayPreview(false);
    setHistory([]);
    setError(null);
    setSuccess(null);
    if (!selectedId) {
      setDetail(null);
      return;
    }
    void getVoice(selectedId)
      .then((r) => {
        setDetail(r.voice);
        if (r.voice.preferredSettings) {
          setSettings({
            ...DEFAULT_VOICE_SETTINGS,
            ...r.voice.preferredSettings,
          });
        } else {
          setSettings(DEFAULT_VOICE_SETTINGS);
        }
        // Show saved preview in controls, but do not autoplay on open/select.
        setAutoPlayPreview(false);
        setPreviewUrl(r.voice.previewUrl ?? null);
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Failed to load voice"),
      );
  }, [selectedId]);

  useEffect(() => {
    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      stopMeter();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function stopMeter() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
  }

  function drawMeter() {
    const analyser = analyserRef.current;
    const canvas = canvasRef.current;
    if (!analyser || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const data = new Uint8Array(analyser.frequencyBinCount);
    const loop = () => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i]! - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / data.length);
      levelRef.current = rms;
      if (rms > peakLevelRef.current) {
        peakLevelRef.current = rms;
        setPeakLevel(rms);
      }
      setLevel(rms);
      ctx.fillStyle = "#0f1a15"; // sidebar
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = "#6fd3bd"; // accent, lightened for dark panel
      ctx.lineWidth = 2;
      ctx.beginPath();
      const slice = canvas.width / data.length;
      for (let i = 0; i < data.length; i++) {
        const y = (data[i]! / 255) * canvas.height;
        const x = i * slice;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  }

  function teardownCapture(closeCtx = true) {
    capturingRef.current = false;
    try {
      processorRef.current?.disconnect();
    } catch {
      /* ignore */
    }
    try {
      sourceRef.current?.disconnect();
    } catch {
      /* ignore */
    }
    processorRef.current = null;
    sourceRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    stopMeter();
    if (closeCtx && audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
  }

  async function startRecording() {
    setError(null);
    setSuccess(null);
    setQualityNote(null);
    setQualityOk(false);
    peakLevelRef.current = 0;
    setPeakLevel(0);
    setBlob(null);
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    setBlobUrl(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setRecState("unsupported");
      setError("This browser does not support microphone capture.");
      return;
    }
    setRecState("permission");
    try {
      // Vendor-style capture: raw PCM → WAV (not MediaRecorder webm/opus).
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });
      streamRef.current = stream;
      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      sampleRateRef.current = audioCtx.sampleRate || 44100;
      const source = audioCtx.createMediaStreamSource(stream);
      sourceRef.current = source;
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      analyserRef.current = analyser;

      // ScriptProcessor matches AffiliateSource capture path for training quality.
      const processor = audioCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;
      pcmChunksRef.current = [];
      capturingRef.current = true;
      processor.onaudioprocess = (ev) => {
        if (!capturingRef.current) return;
        const input = ev.inputBuffer.getChannelData(0);
        pcmChunksRef.current.push(new Float32Array(input));
      };
      source.connect(processor);
      // Keep the processor graph alive without monitoring echo.
      const mute = audioCtx.createGain();
      mute.gain.value = 0;
      processor.connect(mute);
      mute.connect(audioCtx.destination);

      setRecState("recording");
      setRecMs(0);
      recMsRef.current = 0;
      peakLevelRef.current = 0;
      setPeakLevel(0);
      timerRef.current = window.setInterval(() => {
        setRecMs((m) => {
          const next = m + 100;
          recMsRef.current = next;
          return next;
        });
      }, 100);
      drawMeter();
    } catch {
      setRecState("denied");
      setError("Microphone permission denied or unavailable.");
    }
  }

  function pauseRecording() {
    if (recState !== "recording") return;
    capturingRef.current = false;
    setRecState("paused");
  }

  function resumeRecording() {
    if (recState !== "paused") return;
    capturingRef.current = true;
    setRecState("recording");
  }

  function stopRecording() {
    if (recState !== "recording" && recState !== "paused") return;
    capturingRef.current = false;
    const wav = pcmChunksToWavBlob(
      pcmChunksRef.current,
      sampleRateRef.current || 44100,
    );
    pcmChunksRef.current = [];
    setBlob(wav);
    setBlobUrl(URL.createObjectURL(wav));
    validateLocal(wav, recMsRef.current, peakLevelRef.current);
    teardownCapture(true);
    setRecState("stopped");
  }

  function cancelRecording() {
    pcmChunksRef.current = [];
    capturingRef.current = false;
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    setBlob(null);
    setBlobUrl(null);
    setRecState("idle");
    setRecMs(0);
    peakLevelRef.current = 0;
    setPeakLevel(0);
    setQualityNote(null);
    setQualityOk(false);
    teardownCapture(true);
  }

  function validateLocal(b: Blob, ms: number, peakRms: number) {
    const secs = ms / 1000;
    if (secs < 1.5) {
      setQualityOk(false);
      setQualityNote("Recording too short. Aim for at least a few seconds.");
      return;
    }
    if (b.size < 800) {
      setQualityOk(false);
      setQualityNote("Audio appears empty or too small. Please record again.");
      return;
    }
    // Peak during the take (not the final quiet frame after you stop speaking).
    if (peakRms < 0.015) {
      setQualityOk(false);
      setQualityNote(
        "Speech level looked too quiet. Move closer to the mic and re-record.",
      );
      return;
    }
    if (peakRms > 0.55) {
      setQualityOk(false);
      setQualityNote("Audio may be clipped. Reduce input gain and re-record.");
      return;
    }
    setQualityOk(true);
    setQualityNote("Recording looks good — ready to analyze & train.");
  }

  async function createPersonalProfile() {
    if (!consent) {
      setError("Confirm voice consent before creating a personal profile.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await createVoice({
        name: profileName.trim() || "My Personal Voice",
        consentConfirmed: true,
      });
      await refresh();
      setSelectedId(res.voice.id);
      setSuccess("Personal voice profile created. Record and submit a sample.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  async function submitRecording() {
    if (!blob) {
      setError("Record audio before submitting.");
      return;
    }
    if (!selectedId || selected?.source === OPENAI_BUILTIN_VOICE_SOURCE) {
      setError("Create a personal (trained) voice profile first.");
      return;
    }
    if (selected?.status === "TRAINING") {
      setError(
        "This voice is already training. Wait for it to finish before submitting again.",
      );
      return;
    }
    if (!consent && !selected?.consentAcceptedAt) {
      setError("Consent is required before upload.");
      return;
    }
    setBusy(true);
    setPhase("analysing");
    setError(null);
    setSuccess(null);
    try {
      const trainRes = await trainVoice(
        selectedId,
        blob,
        `sample-${Date.now()}.wav`,
      );
      if (trainRes.analysis) {
        setDetail((d) =>
          d
            ? { ...d, analysis: trainRes.analysis }
            : d,
        );
      }
      setPhase("training");
      setSuccess(
        "Training with local OpenVoice… this often takes 1–3 minutes on CPU. Keep this page open.",
      );
      // Local OpenVoice prepare + readiness synth commonly exceeds 20–60s on CPU.
      for (let i = 0; i < 180; i++) {
        await new Promise((r) => setTimeout(r, 1000));
        const st = await getTrainingStatus(selectedId);
        if (st.status === "READY") {
          setPhase("idle");
          setSuccess(
            "Voice analyzed, trained, and saved. OpenVoice matches your tone color — it will not be a perfect replica of your recording. Use Test your voice below.",
          );
          await refresh();
          const d = await getVoice(selectedId);
          setDetail(d.voice);
          return;
        }
        if (st.status === "FAILED" || st.job?.status === "FAILED") {
          setPhase("failed");
          setSuccess(null);
          setError(st.job?.errorMessage ?? "Training failed");
          await refresh();
          return;
        }
      }
      setSuccess(null);
      setError(
        "Training is still running on the server. Wait a minute, then refresh — do not click train again yet.",
      );
    } catch (e) {
      setPhase("failed");
      setSuccess(null);
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function runPreview(text: string) {
    if (!selectedId || !selected) {
      setError("Select a personal voice profile first.");
      return;
    }
    if (selected.status !== "READY") {
      setError(
        "Your personal voice is not ready yet. Finish recording and training first.",
      );
      return;
    }
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      // Persist controls so video narration and later previews use the same delivery.
      await updateVoiceSettings(selectedId, settings);
      const previousAssetId = detail?.previewAssetId ?? null;
      await previewVoice(selectedId, text, settings);
      setSuccess(
        "Generating with your personal voice… local OpenVoice on CPU can take up to ~2 minutes.",
      );
      // Local OpenVoice (CPU) previews often take 45–90s; poll longer than cloud TTS.
      for (let i = 0; i < 120; i++) {
        await new Promise((r) => setTimeout(r, 1000));
        const d = await getVoice(selectedId);
        const nextAssetId = d.voice.previewAssetId ?? null;
        const nextUrl = d.voice.previewUrl;
        if (nextUrl && nextAssetId && nextAssetId !== previousAssetId) {
          const busted = `${nextUrl}${nextUrl.includes("?") ? "&" : "?"}t=${Date.now()}`;
          setAutoPlayPreview(true);
          setPreviewUrl(busted);
          setHistory((h) =>
            [
              {
                text: text.slice(0, 120),
                url: busted,
                at: new Date().toISOString(),
                style: settings.style,
                tone: settings.tone,
              },
              ...h,
            ].slice(0, 20),
          );
          setDetail(d.voice);
          setSuccess("Audio ready — playing with your selected voice.");
          return;
        }
      }
      setSuccess(null);
      setError(
        "Preview still processing. Local OpenVoice can take a couple of minutes — try Play again shortly.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Preview failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveSettings() {
    if (!selectedId) return;
    setBusy(true);
    try {
      const r = await updateVoiceSettings(selectedId, settings);
      setDetail(r.voice);
      setSuccess("Preferred settings saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveNamedConfig() {
    if (!selectedId) return;
    setBusy(true);
    try {
      const r = await saveVoiceConfiguration(selectedId, {
        name: configName.trim() || "Saved config",
        settings,
      });
      setDetail(r.voice);
      setSuccess("Named configuration saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Config save failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveAsSeparateVoice() {
    if (!selectedId || selected?.status !== "READY") return;
    if (selected.source === OPENAI_BUILTIN_VOICE_SOURCE) {
      setError("Built-in catalog voices cannot be saved as personal variants.");
      return;
    }
    const defaultName = `${selected.name} · ${settings.style.replace(/_/g, " ")}`;
    const name = window.prompt(
      "Name for this edited voice (saved as a separate profile)",
      configName.trim() || defaultName,
    );
    if (!name?.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const r = await cloneVoiceVariant(selectedId, {
        name: name.trim(),
        settings,
      });
      await refresh();
      setSelectedId(r.voice.id);
      setDetail(r.voice);
      setSuccess(
        `Saved “${r.voice.name}” as a separate voice. Select it in Video Studio when rendering.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save separate voice");
    } finally {
      setBusy(false);
    }
  }

  async function onRename() {
    if (!selectedId) return;
    const name = window.prompt("Rename profile", selected?.name ?? "");
    if (!name?.trim()) return;
    await renameVoice(selectedId, name.trim());
    await refresh();
  }

  async function onDelete() {
    if (!selectedId) return;
    if (!window.confirm("Delete this voice profile permanently?")) return;
    await deleteVoice(selectedId);
    setSelectedId(null);
    setDetail(null);
    await refresh();
  }

  const analysis = (detail?.analysis ?? null) as LocalAnalysis | null;
  const voiceReady = selected?.status === "READY";
  const statusLine =
    phase === "analysing"
      ? "Local engine analysing your recording…"
      : phase === "training"
        ? "Local engine training and saving your voice…"
        : phase === "failed"
          ? "Voice creation failed."
          : recState === "recording"
            ? "Recording…"
            : recState === "stopped"
              ? "Recording complete — submit to analyze, train, and save."
              : voiceReady
                ? "Saved voice ready for Videos (and Advanced fine-tuning)."
                : "Read the script, record, then submit to train and save.";

  return (
    <div
      className="mx-auto flex max-w-[980px] flex-col gap-6"
      data-testid="voice-studio"
    >
      <PageHeader
        eyebrow="Voice"
        title="Voice Training Studio"
        description="Record → local analyze → train → save. OpenVoice copies your tone color onto a TTS base voice (close match, not a perfect replica). Training on CPU can take 1–3 minutes — wait for success before clicking again."
      />

      {error ? (
        <Alert tone="error" data-testid="voice-error">
          {error}
        </Alert>
      ) : null}
      {success ? (
        <Alert tone="success" role="status" data-testid="voice-success">
          {success}
        </Alert>
      ) : null}

      {/* Script + recording session (single viewport) */}
      <Card
        className="flex min-h-[min(70vh,720px)] flex-col"
        data-testid="recording-session"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <SectionHeading title="1 · Record, analyze, train & save" />
            <p
              className="mt-1 text-sm font-medium text-accent"
              data-testid="voice-training-status"
            >
              {statusLine}
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() =>
              void navigator.clipboard?.writeText(VOICE_TRAINING_SCRIPT)
            }
          >
            Copy script
          </Button>
        </div>

        <div className="mt-4 grid min-h-0 flex-1 gap-4 lg:grid-cols-2">
          <Card
            tone="inset"
            padding="sm"
            className="flex min-h-0 flex-col"
          >
            <p className="eyebrow mb-2">Your script</p>
            <div
              className="min-h-0 flex-1 overflow-y-auto pr-1 text-sm leading-relaxed whitespace-pre-wrap text-ink-soft"
              data-testid="training-script"
            >
              {VOICE_TRAINING_SCRIPT}
            </div>
          </Card>

          <div className="flex min-h-0 flex-col gap-3">
            {/* Consent + profile creation (light) */}
            <Card tone="quiet" padding="sm" className="flex flex-col gap-3">
              <p className="eyebrow">Consent &amp; personal profile</p>
              <label className="flex items-start gap-2.5 text-xs leading-5 text-ink-soft">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 accent-accent"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  data-testid="voice-consent"
                />
                <span>
                  I confirm this is my voice (or I have authorization), and I
                  consent to analysis and custom voice creation.
                </span>
              </label>
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-[160px] flex-1">
                  <Input
                    id="personal-profile-name"
                    label="Profile name"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    placeholder="Profile name"
                    data-testid="personal-profile-name"
                  />
                </div>
                <Button
                  type="button"
                  disabled={busy}
                  onClick={() => void createPersonalProfile()}
                  data-testid="create-personal-profile"
                >
                  Create profile
                </Button>
              </div>
            </Card>

            {/* Recorder (dark studio panel) */}
            <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-sidebar p-4 text-paper shadow-[0_16px_48px_rgba(15,26,21,0.18)]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-paper/60">
                  Recorder
                </p>
                <Badge
                  tone={
                    recState === "recording"
                      ? "danger"
                      : recState === "paused"
                        ? "warn"
                        : recState === "stopped"
                          ? "ok"
                          : recState === "denied" || recState === "unsupported"
                            ? "danger"
                            : "muted"
                  }
                >
                  {recState}
                </Badge>
              </div>
              <p className="text-xs text-paper/60">
                Quiet room · clear speech · 10–60s recommended
              </p>
              <canvas
                ref={canvasRef}
                width={640}
                height={64}
                className="h-14 w-full rounded-lg border border-white/10 bg-sidebar"
                data-testid="audio-waveform"
              />
              <div className="font-mono text-xs text-paper/70">
                {(recMs / 1000).toFixed(1)}s · live {(level * 100).toFixed(0)}%
                {peakLevel > 0
                  ? ` · peak ${(peakLevel * 100).toFixed(0)}%`
                  : ""}
              </div>
              <div className="flex flex-wrap gap-2">
                {recState !== "recording" && recState !== "paused" ? (
                  <Button
                    type="button"
                    variant="secondary"
                    className="border-paper bg-paper hover:bg-white"
                    onClick={() => void startRecording()}
                    data-testid="start-recording"
                  >
                    Start Recording
                  </Button>
                ) : null}
                {recState === "recording" ? (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={pauseRecording}
                    >
                      Pause
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={stopRecording}
                      data-testid="stop-recording"
                    >
                      Stop
                    </Button>
                  </>
                ) : null}
                {recState === "paused" ? (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={resumeRecording}
                    >
                      Resume
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={stopRecording}
                    >
                      Stop
                    </Button>
                  </>
                ) : null}
                {(recState === "recording" || recState === "paused") && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-paper/80 hover:bg-white/10 hover:text-paper"
                    onClick={cancelRecording}
                  >
                    Cancel
                  </Button>
                )}
                {recState === "stopped" ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-paper/80 hover:bg-white/10 hover:text-paper"
                    onClick={() => void startRecording()}
                  >
                    Re-record
                  </Button>
                ) : null}
                <Button
                  type="button"
                  disabled={!blob || busy}
                  onClick={() => void submitRecording()}
                  data-testid="submit-recording"
                >
                  {busy && phase === "analysing"
                    ? "Uploading & analysing…"
                    : busy && phase === "training"
                      ? "Training voice… (1–3 min)"
                      : "Analyze, train & save"}
                </Button>
              </div>
              {qualityNote ? (
                <p
                  className={
                    qualityOk
                      ? "text-sm font-medium text-ok-soft"
                      : "text-sm font-medium text-amber-200"
                  }
                  data-testid="recording-quality"
                >
                  {qualityNote}
                </p>
              ) : null}
              {blobUrl ? (
                <audio
                  controls
                  src={blobUrl}
                  className="w-full"
                  data-testid="recording-preview"
                />
              ) : null}
            </div>
          </div>
        </div>
      </Card>

      {/* Analysis */}
      <Card>
        <SectionHeading
          title="2 · Voice analysis"
          description="We check duration, loudness, and speech activity on your WAV sample before training."
        />
        {voiceReady ? (
          <Alert
            tone="success"
            className="mt-3"
            data-testid="voice-already-trained"
          >
            Your voice is already trained. Select it below to test, or re-record
            to update this profile.
          </Alert>
        ) : null}
        {analysis ? (
          <div className="mt-4 space-y-4" data-testid="voice-analysis-panel">
            <ul className="space-y-2 text-sm">
              <AnalysisCheck
                ok={(analysis.durationSec ?? 0) >= 8}
                label="Duration"
                detail={
                  analysis.durationSec != null
                    ? `${analysis.durationSec.toFixed(1)}s (aim for 15–45s of clear speech)`
                    : "Unknown"
                }
              />
              <AnalysisCheck
                ok={
                  (analysis.rmsEnergy ?? 0) >= 0.015 &&
                  !(analysis.qualityFlags ?? []).includes("too_quiet")
                }
                label="Loudness"
                detail={
                  (analysis.qualityFlags ?? []).includes("too_quiet")
                    ? "Too quiet — move closer and re-record"
                    : (analysis.rmsEnergy ?? 0) >= 0.015
                      ? "Speech level is usable for training"
                      : "Level could not be measured"
                }
              />
              <AnalysisCheck
                ok={!(analysis.qualityFlags ?? []).includes("possible_clipping")}
                label="Clipping"
                detail={
                  (analysis.qualityFlags ?? []).includes("possible_clipping")
                    ? "Possible clipping — lower mic gain and re-record"
                    : "No hard clipping detected"
                }
              />
              <AnalysisCheck
                ok={
                  analysis.quietFrameRatio == null ||
                  analysis.quietFrameRatio < 0.75
                }
                label="Speech activity"
                detail={
                  analysis.quietFrameRatio != null
                    ? `${Math.round((1 - analysis.quietFrameRatio) * 100)}% active speech frames`
                    : "Activity not measured"
                }
              />
              <AnalysisCheck
                ok={(analysis.mimeType ?? "").includes("wav")}
                label="Format"
                detail={`${analysis.mimeType ?? "—"} · ${
                  analysis.sampleRateHz != null
                    ? `${analysis.sampleRateHz} Hz`
                    : "rate n/a"
                } · ${
                  analysis.byteSize != null
                    ? formatBytes(analysis.byteSize)
                    : "—"
                }`}
              />
            </ul>
            <Card tone="inset" padding="sm" className="text-xs text-ink-muted">
              <p className="font-medium text-ink-soft">
                {voiceReady
                  ? "Status: trained & saved — usable in Videos and Test Voice"
                  : phase === "training" || phase === "analysing"
                    ? "Status: training in progress…"
                    : "Status: analyzed — click Analyze, train & save to finish"}
              </p>
            </Card>
          </div>
        ) : (
          <p className="mt-3 text-sm text-ink-muted">
            Record a clear sample, then submit. Analysis appears here before /
            during training.
          </p>
        )}
      </Card>

      {/* Saved voices — primary outcome for video */}
      <Card>
        <SectionHeading
          title="3 · Saved voices for Videos"
          description="Trained voices (and optional edited variants) appear here. Select one when creating or editing a video."
        />
        <p
          className="mt-1 text-xs text-ink-muted"
          data-testid="voice-source-note"
        >
          Base trained voice works in Videos as-is. Optional Advanced controls
          can create an edited delivery and save it as another voice for video
          narration too.
        </p>
        {personalVoices.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted" data-testid="voices-empty">
            No saved voices yet — create a profile, record, then analyze &amp;
            train.
          </p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {personalVoices.map((v) => (
              <button
                key={v.id}
                type="button"
                className={`rounded-xl border px-3 py-2 text-left text-sm transition ${selectedId === v.id ? "border-accent bg-accent-soft" : "border-line bg-paper hover:bg-mist"}`}
                onClick={() => {
                  setSelectedId(v.id);
                  setSuccess(null);
                  setError(null);
                }}
                data-testid={`voice-item-${v.id}`}
              >
                <div className="font-medium text-ink">{v.name}</div>
                <div className="text-xs text-ink-muted">{v.status}</div>
                <div className="mt-1.5">
                  <VoiceKindBadges voice={v} />
                </div>
              </button>
            ))}
          </div>
        )}
        {selected ? (
          <Card
            tone="inset"
            padding="sm"
            className="mt-4 space-y-1 text-sm text-ink-soft"
            data-testid="voice-status"
          >
            <p>
              Selected:{" "}
              <span className="font-medium text-ink">{selected.name}</span>
            </p>
            <p>
              Status:{" "}
              <span className="font-medium text-ink">{selected.status}</span>
              {voiceReady ? " · usable in Videos" : ""}
            </p>
            <p>Created: {new Date(selected.createdAt).toLocaleString()}</p>
            <p>Updated: {new Date(selected.updatedAt).toLocaleString()}</p>
            {selected.status === "FAILED" ||
            selected.trainingStatus === "FAILED" ? (
              <Alert
                tone="error"
                className="mt-2"
                data-testid="voice-training-error"
              >
                Training failed
                {selected.lastTrainingError || detail?.lastTrainingError
                  ? `: ${selected.lastTrainingError || detail?.lastTrainingError}`
                  : ". Delete this profile and train again once the local OpenVoice engine is running."}
              </Alert>
            ) : null}
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void onRename()}
              >
                Rename
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="border-danger/40 text-danger hover:bg-danger-soft"
                onClick={() => void onDelete()}
                data-testid="delete-voice"
              >
                Delete
              </Button>
              {voiceReady ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setAdvancedOpen(true)}
                  data-testid="open-advanced-controls"
                >
                  Open advanced controls
                </Button>
              ) : null}
            </div>
          </Card>
        ) : null}
      </Card>

      {/* Test saved voice — always visible after a READY voice is selected */}
      <Card data-testid="test-voice-section">
        <SectionHeading
          title="4 · Test your voice"
          description={
            voiceReady
              ? `Type any text and play it with “${selected?.name}”. This uses your saved trained voice.`
              : "Available after a voice is trained and saved with status READY."
          }
        />
        {voiceReady ? (
          <div className="mt-4 space-y-3">
            <Textarea
              id="voice-test-text"
              label="Text to speak"
              className="min-h-[110px]"
              placeholder="Type something for your AI voice to say…"
              value={testText}
              onChange={(e) => setTestText(e.target.value)}
              data-testid="test-voice-text"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setTestText(
                    "Hello! This is my personal AI voice. I can now generate speech using my own voice whenever I need it.",
                  )
                }
              >
                Example text
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setTestText("")}
              >
                Clear
              </Button>
              <Button
                type="button"
                disabled={busy || !testText.trim() || !selectedId}
                onClick={() => void runPreview(testText)}
                data-testid="test-voice-play"
              >
                Play audio
              </Button>
            </div>
            {previewUrl ? (
              <audio
                controls
                autoPlay={autoPlayPreview}
                src={previewUrl}
                className="w-full"
                data-testid="test-voice-audio"
              />
            ) : (
              <p className="text-xs text-ink-muted">
                Enter text, then click Play audio to hear your selected voice.
              </p>
            )}
          </div>
        ) : (
          <p className="mt-3 text-sm text-ink-muted" data-testid="test-voice-locked">
            Select a READY voice above to test it here. Failed profiles cannot
            generate audio — delete them and retrain.
          </p>
        )}
      </Card>

      {/* Advanced quality controls — optional on a saved voice */}
      <Card data-testid="advanced-voice-controls">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <SectionHeading
              title="Advanced · AI Voice Quality Controls"
              description={
                voiceReady
                  ? `Optional fine-tuning for “${selected?.name}”. Preview, then save preferred settings or a separate edited voice for Videos.`
                  : "Available after a voice is trained and saved. Primary flow above does not require these controls."
              }
            />
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!voiceReady}
            onClick={() => setAdvancedOpen((o) => !o)}
            data-testid="toggle-advanced-controls"
          >
            {advancedOpen ? "Hide advanced" : "Show advanced"}
          </Button>
        </div>
        {!voiceReady ? (
          <p className="mt-3 text-sm text-ink-muted">
            Finish Analyze, train &amp; save first. Then use these controls with
            the saved voice.
          </p>
        ) : null}
        {advancedOpen && voiceReady ? (
          <div className="mt-4 border-t border-line/70 pt-4">
        <h3 className="eyebrow">Narration style</h3>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {NARRATION_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`rounded-xl border p-3 text-left transition ${settings.style === p.id ? "border-accent bg-accent-soft" : "border-line bg-paper hover:bg-mist"}`}
              onClick={() => setSettings((s) => withNarrationStyle(s, p.id))}
              data-testid={`style-${p.id}`}
            >
              <div className="text-sm font-medium text-ink">{p.label}</div>
              <div className="text-xs text-ink-muted">{p.description}</div>
            </button>
          ))}
        </div>
        <h3 className="eyebrow mt-5">Tone</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {VOICE_TONES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${settings.tone === t.id ? "border-accent bg-accent text-white" : "border-line bg-surface text-ink-soft hover:bg-mist"}`}
              onClick={() => setSettings((s) => withVoiceTone(s, t.id))}
              data-testid={`tone-${t.id}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Slider
            label="Speaking speed"
            support={CONTROL_SUPPORT.speakingSpeed}
            min={0.5}
            max={2}
            step={0.05}
            value={settings.speakingSpeed}
            onChange={(v) => setSettings((s) => ({ ...s, speakingSpeed: v }))}
          />
          <Slider
            label="Pitch"
            support={CONTROL_SUPPORT.pitch}
            min={-1}
            max={1}
            step={0.05}
            value={settings.pitch}
            onChange={(v) => setSettings((s) => ({ ...s, pitch: v }))}
          />
          <Slider
            label="Expressiveness"
            support={CONTROL_SUPPORT.expressiveness}
            min={0}
            max={1}
            step={0.05}
            value={settings.expressiveness}
            onChange={(v) => setSettings((s) => ({ ...s, expressiveness: v }))}
            disabled
          />
          <Slider
            label="Stability"
            support={CONTROL_SUPPORT.stability}
            min={0}
            max={1}
            step={0.05}
            value={settings.stability}
            onChange={(v) => setSettings((s) => ({ ...s, stability: v }))}
            disabled
          />
          <Slider
            label="Clarity"
            support={CONTROL_SUPPORT.clarity}
            min={0}
            max={1}
            step={0.05}
            value={settings.clarity}
            onChange={(v) => setSettings((s) => ({ ...s, clarity: v }))}
            disabled
          />
          <Slider
            label="Emotion intensity"
            support={CONTROL_SUPPORT.emotionIntensity}
            min={0}
            max={1}
            step={0.05}
            value={settings.emotionIntensity}
            onChange={(v) =>
              setSettings((s) => ({ ...s, emotionIntensity: v }))
            }
            disabled
          />
          <Slider
            label="Pause length"
            support={CONTROL_SUPPORT.pauseLength}
            min={0}
            max={1}
            step={0.05}
            value={settings.pauseLength}
            onChange={(v) => setSettings((s) => ({ ...s, pauseLength: v }))}
            disabled
          />
          <Slider
            label="Emphasis"
            support={CONTROL_SUPPORT.emphasis}
            min={0}
            max={1}
            step={0.05}
            value={settings.emphasis}
            onChange={(v) => setSettings((s) => ({ ...s, emphasis: v }))}
            disabled
          />
        </div>
        <div className="mt-5 flex flex-wrap items-end gap-2 border-t border-line/70 pt-4">
          <Button
            type="button"
            disabled={busy || !selectedId}
            onClick={() => void saveSettings()}
            data-testid="save-voice-settings"
          >
            Save preferred settings
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={
              busy ||
              !selectedId ||
              selected?.status !== "READY" ||
              selected?.source === OPENAI_BUILTIN_VOICE_SOURCE
            }
            onClick={() => void saveAsSeparateVoice()}
            data-testid="save-voice-variant"
          >
            Save as separate voice
          </Button>
          <div className="min-w-[180px] flex-1 sm:max-w-xs">
            <Input
              id="voice-config-name"
              label="Configuration name"
              value={configName}
              onChange={(e) => setConfigName(e.target.value)}
              data-testid="config-name"
            />
          </div>
          <Button
            type="button"
            variant="secondary"
            disabled={busy || !selectedId}
            onClick={() => void saveNamedConfig()}
            data-testid="save-named-config"
          >
            Save named configuration
          </Button>
        </div>
        <p className="mt-2 text-xs text-ink-soft">
          Base trained voice already works in Videos. Use these controls only when
          you want a tuned delivery — save preferred settings on this voice, or
          “Save as separate voice” for an edited profile also usable in Videos.
        </p>
        {detail?.savedConfigurations?.length ? (
          <ul
            className="mt-3 space-y-1 text-sm text-ink-soft"
            data-testid="saved-configs"
          >
            {detail.savedConfigurations.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className="font-medium text-accent hover:text-accent-strong hover:underline"
                  onClick={() =>
                    setSettings({ ...DEFAULT_VOICE_SETTINGS, ...c.settings })
                  }
                >
                  {c.name}
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-6 border-t border-line/70 pt-4">
          <SectionHeading
            title="Test edited delivery"
            description="Preview the current advanced settings with your saved voice."
          />
          <div className="mt-3">
            <Textarea
              id="voice-preview-text"
              label="Text to speak"
              className="min-h-[120px]"
              placeholder="Type something for your AI voice to say..."
              value={testText}
              onChange={(e) => setTestText(e.target.value)}
              data-testid="preview-text"
            />
          </div>
          <div className="mt-1 text-xs text-ink-muted">
            {testText.length} characters · Style: {settings.style} · Tone:{" "}
            {settings.tone}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() =>
                setTestText(
                  "Hello! This is my personal AI voice. I can now generate speech using my own voice whenever I need it.",
                )
              }
            >
              Example text
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setTestText("")}
            >
              Clear text
            </Button>
            <Button
              type="button"
              disabled={busy || !testText.trim() || !selectedId}
              onClick={() => void runPreview(testText)}
              data-testid="generate-preview"
            >
              Generate Audio / Play
            </Button>
          </div>
          {previewUrl ? (
            <audio
              controls
              autoPlay={autoPlayPreview}
              src={previewUrl}
              className="mt-3 w-full"
              data-testid="preview-audio"
            />
          ) : (
            <p
              className="mt-3 text-xs text-ink-muted"
              data-testid="preview-unavailable"
            >
              Adjust style or tone, then generate to hear the edited delivery.
            </p>
          )}
        </div>
          </div>
        ) : null}
      </Card>

      {/* History */}
      <Card>
        <SectionHeading title="Voice generation history" />
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">
            Generations in this session appear here.
          </p>
        ) : (
          <ul className="mt-3 space-y-2" data-testid="generation-history">
            {history.map((h, i) => (
              <li
                key={`${h.at}-${i}`}
                className="rounded-xl border border-line/70 bg-paper p-3 text-sm"
              >
                <p className="text-ink">{h.text}</p>
                <p className="text-xs text-ink-muted">
                  {h.style} / {h.tone} · {new Date(h.at).toLocaleString()}
                </p>
                <audio controls src={h.url} className="mt-2 w-full" />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function isMockVoice(v: VoiceProfileSummary) {
  return (
    v.providerKey === "test" ||
    v.providerKey.startsWith("mock") ||
    (v.providerVoiceId ?? "").startsWith("mock")
  );
}

/** Personal vs built-in vs mock/test — mock is never labelled personal. */
function VoiceKindBadges({ voice }: { voice: VoiceProfileSummary }) {
  const statusTone =
    voice.status === "READY"
      ? "ok"
      : voice.status === "FAILED"
        ? "danger"
        : "muted";
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {voice.source === OPENAI_BUILTIN_VOICE_SOURCE ? (
        <Badge tone="muted">Built-in catalog</Badge>
      ) : isMockVoice(voice) ? (
        <Badge tone="warn">Mock / test — not your voice</Badge>
      ) : (
        <Badge tone="default">Personal profile</Badge>
      )}
      <Badge tone={statusTone}>{voice.status}</Badge>
    </span>
  );
}

function SectionHeading({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div>
      <h2 className="font-display text-2xl leading-tight text-ink">{title}</h2>
      {description ? (
        <p className="mt-1 text-sm text-ink-soft">{description}</p>
      ) : null}
    </div>
  );
}

function AnalysisCheck({
  ok,
  label,
  detail,
}: {
  ok: boolean;
  label: string;
  detail: string;
}) {
  return (
    <li
      className={`rounded-xl border px-3 py-2 ${
        ok
          ? "border-ok/25 bg-ok-soft/40 text-ink"
          : "border-warn/30 bg-warn-soft/50 text-ink"
      }`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium">{label}</span>
        <span className={`text-xs font-semibold ${ok ? "text-ok" : "text-warn"}`}>
          {ok ? "Pass" : "Check"}
        </span>
      </div>
      <p className="mt-0.5 text-xs text-ink-soft">{detail}</p>
    </li>
  );
}

function Slider({
  label,
  support,
  min,
  max,
  step,
  value,
  onChange,
  disabled,
}: {
  label: string;
  support: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
  disabled?: boolean;
}) {
  return (
    <label className={`block ${disabled ? "opacity-60" : ""}`}>
      <div className="flex items-center justify-between text-sm text-ink">
        <span className="flex items-center gap-2">
          {label}
          {disabled ? <Badge tone="muted">Unavailable</Badge> : null}
        </span>
        <span className="font-mono text-xs text-ink-soft">
          {value.toFixed(2)}
        </span>
      </div>
      <input
        type="range"
        className="mt-1 w-full accent-accent"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className="text-[10px] text-ink-muted">{support}</div>
    </label>
  );
}
