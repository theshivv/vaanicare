import type { LanguageCode } from "../../shared/types.js";
import { LANGUAGES } from "../../shared/languages.js";

export interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

export interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

export interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

// Browser & platform environment detection
export interface PlatformInfo {
  isSafari: boolean;
  isiOS: boolean;
  isStandalonePWA: boolean;
  isSecureOrigin: boolean;
  browserLabel: string;
}

export function getPlatformInfo(): PlatformInfo {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return {
      isSafari: false,
      isiOS: false,
      isStandalonePWA: false,
      isSecureOrigin: false,
      browserLabel: "Unknown",
    };
  }

  const ua = navigator.userAgent;
  const isiOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isChrome = /CriOS|Chrome/.test(ua);
  const isEdge = /Edg/.test(ua);
  const isFirefox = /FxiOS|Firefox/.test(ua);
  const isSafari =
    /Safari/.test(ua) && !isChrome && !isEdge && !isFirefox;

  const isStandalonePWA =
    (window.matchMedia &&
      window.matchMedia("(display-mode: standalone)").matches) ||
    Boolean((navigator as unknown as { standalone?: boolean }).standalone);

  const isSecureOrigin =
    Boolean(window.isSecureContext) ||
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1" ||
    window.location.hostname.endsWith(".localhost") ||
    window.location.protocol === "https:";

  let browserLabel = "Browser";
  if (isiOS) {
    browserLabel = isSafari
      ? "Safari (iOS)"
      : isChrome
        ? "Chrome (iOS)"
        : "iOS Web";
  } else if (isSafari) {
    browserLabel = "Safari (macOS)";
  } else if (isChrome) {
    browserLabel = "Chrome";
  } else if (isEdge) {
    browserLabel = "Edge";
  }

  return {
    isSafari,
    isiOS,
    isStandalonePWA,
    isSecureOrigin,
    browserLabel,
  };
}

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export interface LocalizedMicErrorInfo {
  title: string;
  instructions: string;
  canRetry: boolean;
}

export function mapMicError(
  err: unknown,
  lang: LanguageCode
): LocalizedMicErrorInfo {
  const p = getPlatformInfo();
  const errObj = err as Record<string, unknown> | null;
  const errName =
    errObj && typeof errObj === "object" && "name" in errObj ? String(errObj.name) : "";
  const errMsg =
    errObj && typeof errObj === "object" && "message" in errObj ? String(errObj.message) : String(err);

  const cfg = LANGUAGES[lang] ?? LANGUAGES.en;

  // Insecure origin
  if (!p.isSecureOrigin || errMsg.includes("insecure")) {
    const isIP = typeof window !== "undefined" && /^(?:\d{1,3}\.){3}\d{1,3}/.test(window.location.hostname);
    return {
      title: "Microphone Blocked: Insecure Origin",
      instructions: isIP
        ? "Browsers only grant microphone permissions over HTTPS or localhost. If opening over local IP (http://" +
          window.location.host +
          "), open http://localhost:3000 on your computer, or run a secure tunnel (`npx untun@latest tunnel --port 3000`) for HTTPS on mobile."
        : "Microphone access requires a secure HTTPS origin or http://localhost:3000. Please use HTTPS or localhost.",
      canRetry: true,
    };
  }

  // NotAllowedError / Permission Denied
  if (errName === "NotAllowedError" || errName === "PermissionDeniedError" || errMsg.includes("Permission denied")) {
    let steps = cfg.prompts.micBlockedInstructions;
    if (errMsg.toLowerCase().includes("system")) {
      steps =
        "macOS System Settings blocked the microphone for this browser. Open Mac 'System Settings' > 'Privacy & Security' > 'Microphone' and turn ON your browser, then reload.";
    } else if (p.isiOS) {
      steps =
        "iPhone: Open 'Settings' > 'Safari' > 'Microphone' > set to 'Allow'. Or tap the 'aA' icon in the Safari search bar > 'Website Settings' > 'Microphone' > 'Allow'.";
    } else if (p.isSafari) {
      steps =
        "Mac Safari: Open top menu 'Safari' > 'Settings' > 'Websites' > 'Microphone' > set localhost / VaaniCare to 'Allow', then tap Retry.";
    } else {
      steps =
        "Chrome / Edge: Click the tuning/lock icon next to the address bar (http://localhost:3000) > set 'Microphone' to 'Allow' (Reset permission), then tap Retry.";
    }
    return {
      title: cfg.prompts.micBlockedTitle,
      instructions: steps,
      canRetry: true,
    };
  }

  if (errName === "NotReadableError" || errName === "TrackStartError") {
    return {
      title: "Microphone in use",
      instructions:
        "Another application (or phone call) is currently using the microphone. Close other apps using audio and tap Retry.",
      canRetry: true,
    };
  }

  if (errName === "NotFoundError" || errName === "DevicesNotFoundError") {
    return {
      title: "No microphone detected",
      instructions:
        "Please connect a microphone or headset to your device and tap Retry.",
      canRetry: true,
    };
  }

  return {
    title: cfg.prompts.micBlockedTitle,
    instructions: `${cfg.prompts.micBlockedInstructions}${errName || errMsg ? ` (${errName || "Error"}: ${errMsg})` : ""}`,
    canRetry: true,
  };
}

// Global shared MediaStream: re-use one stream across the session so iOS does not re-prompt on every recording
class SessionMediaStreamManager {
  private stream: MediaStream | null = null;

  async getStream(): Promise<MediaStream> {
    if (
      this.stream &&
      this.stream.active &&
      this.stream.getAudioTracks().some((t) => t.readyState === "live")
    ) {
      return this.stream;
    }

    // Attempt navigator.mediaDevices.getUserMedia first
    if (
      typeof navigator !== "undefined" &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === "function"
    ) {
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
          },
        });
        return this.stream;
      } catch (err) {
        const name = (err as Error)?.name ?? "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          throw err;
        }
        // Retry with minimal constraint { audio: true } in case echoCancellation/noiseSuppression threw OverconstrainedError
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        return this.stream;
      }
    }

    // Legacy fallback (e.g. older Safari webkitGetUserMedia / mozGetUserMedia)
    const nav = navigator as unknown as {
      getUserMedia?: (
        constraints: MediaStreamConstraints,
        success: (stream: MediaStream) => void,
        error: (err: unknown) => void
      ) => void;
      webkitGetUserMedia?: (
        constraints: MediaStreamConstraints,
        success: (stream: MediaStream) => void,
        error: (err: unknown) => void
      ) => void;
      mozGetUserMedia?: (
        constraints: MediaStreamConstraints,
        success: (stream: MediaStream) => void,
        error: (err: unknown) => void
      ) => void;
    };

    const legacyGetUserMedia =
      nav.getUserMedia || nav.webkitGetUserMedia || nav.mozGetUserMedia;

    if (legacyGetUserMedia) {
      return new Promise<MediaStream>((resolve, reject) => {
        legacyGetUserMedia.call(
          navigator,
          { audio: true },
          (stream) => {
            this.stream = stream;
            resolve(stream);
          },
          reject
        );
      });
    }

    throw new Error("getUserMedia unsupported or insecure context");
  }

  hasActiveStream(): boolean {
    return (
      Boolean(this.stream) &&
      this.stream!.active &&
      this.stream!.getAudioTracks().some((t) => t.readyState === "live")
    );
  }

  release(): void {
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
  }
}

export const sessionMic = new SessionMediaStreamManager();

export function downsampleTo16k(
  input: Float32Array,
  sourceSampleRate: number
): Float32Array {
  if (sourceSampleRate === 16000) return input;
  const ratio = sourceSampleRate / 16000;
  const outputLength = Math.max(1, Math.round(input.length / ratio));
  const output = new Float32Array(outputLength);
  for (let i = 0; i < outputLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[idx + 1] ?? s0;
    output[i] = s0 + (s1 - s0) * frac;
  }
  return output;
}

export function encodeWav16kMono(
  chunks: Float32Array[],
  sourceSampleRate: number
): { base64: string; durationSec: number; rms: number } {
  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  let sumSq = 0;
  for (let i = 0; i < merged.length; i++) {
    sumSq += merged[i] * merged[i];
  }
  const rms = merged.length > 0 ? Math.sqrt(sumSq / merged.length) : 0;

  const samples16k = downsampleTo16k(merged, sourceSampleRate);
  const pcmByteLength = samples16k.length * 2;
  const buffer = new ArrayBuffer(44 + pcmByteLength);
  const view = new DataView(buffer);

  const writeStr = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(pos + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + pcmByteLength, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, 16000, true); // 16kHz
  view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, pcmByteLength, true);

  let dataOffset = 44;
  for (let i = 0; i < samples16k.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples16k[i]));
    view.setInt16(
      dataOffset,
      clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff,
      true
    );
    dataOffset += 2;
  }

  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }

  return {
    base64: btoa(binary),
    durationSec: samples16k.length / 16000,
    rms,
  };
}

export class WisprAudioRecorder {
  private ctx: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private chunks: Float32Array[] = [];

  async start(onLevel?: (level: number) => void): Promise<void> {
    this.chunks = [];
    const stream = await sessionMic.getStream();

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    this.ctx = new AudioCtx();
    if (this.ctx.state === "suspended") {
      await this.ctx.resume();
    }

    this.source = this.ctx.createMediaStreamSource(stream);
    this.processor = this.ctx.createScriptProcessor(4096, 1, 1);

    this.processor.onaudioprocess = (event) => {
      const input = event.inputBuffer.getChannelData(0);
      this.chunks.push(new Float32Array(input));
      if (onLevel) {
        let sum = 0;
        for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
        onLevel(Math.min(1, Math.sqrt(sum / input.length) * 6));
      }
    };

    this.source.connect(this.processor);
    this.processor.connect(this.ctx.destination);
  }

  stop(): { base64: string; durationSec: number; rms: number } {
    const sampleRate = this.ctx?.sampleRate ?? 48000;
    this.processor?.disconnect();
    this.source?.disconnect();
    void this.ctx?.close();

    this.processor = null;
    this.source = null;
    this.ctx = null;

    return encodeWav16kMono(this.chunks, sampleRate);
  }
}

// Audio unlock helper for Safari / iOS
let audioUnlocked = false;
let unlockAudioElement: HTMLAudioElement | null = null;

export function unlockAudioForSafari(): void {
  if (audioUnlocked || typeof window === "undefined") return;

  try {
    // 1. Unlock HTMLAudioElement with a silent data URI
    if (!unlockAudioElement) {
      unlockAudioElement = new Audio(
        "data:audio/wav;base64,UklGRigAAABXQVZFRm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAA=="
      );
    }
    unlockAudioElement.play().catch(() => undefined);

    // 2. Unlock SpeechSynthesis with an empty utterance
    if ("speechSynthesis" in window) {
      const u = new SpeechSynthesisUtterance("");
      u.volume = 0;
      window.speechSynthesis.speak(u);
    }

    // 3. Unlock Web Audio Context
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      ctx.resume().then(() => ctx.close()).catch(() => undefined);
    }

    audioUnlocked = true;
  } catch {
    // ignore
  }
}

// Voices listener ensuring voices load asynchronously on Safari
let cachedVoices: SpeechSynthesisVoice[] = [];

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  cachedVoices = window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    cachedVoices = window.speechSynthesis.getVoices();
  };
}

export function getVoiceForLanguage(lang: LanguageCode | "en"): {
  voice: SpeechSynthesisVoice | null;
  exactMatch: boolean;
} {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return { voice: null, exactMatch: false };
  }
  const voices =
    cachedVoices.length > 0 ? cachedVoices : window.speechSynthesis.getVoices();
  const targetTag = lang === "en" ? "en-IN" : LANGUAGES[lang]?.ttsVoice ?? "mr-IN";
  const prefix = targetTag.split("-")[0].toLowerCase();

  const exact = voices.find((v) =>
    v.lang.toLowerCase().replace("_", "-").startsWith(targetTag.toLowerCase())
  );
  if (exact) return { voice: exact, exactMatch: true };

  const partial = voices.find((v) =>
    v.lang.toLowerCase().replace("_", "-").startsWith(prefix)
  );
  if (partial) return { voice: partial, exactMatch: false };

  return { voice: null, exactMatch: false };
}

// Split long text into short sentences for Safari SpeechSynthesis stability
function splitIntoSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?।॥\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function stopSpeaking(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export async function speakText(
  text: string,
  lang: LanguageCode | "en",
  onCaption?: (caption: string) => void,
  options?: { rate?: number; soundEnabled?: boolean }
): Promise<{ success: boolean; voiceFound: boolean }> {
  if (onCaption) onCaption(text);
  if (options?.soundEnabled === false) {
    return { success: true, voiceFound: true };
  }
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return { success: false, voiceFound: false };
  }

  unlockAudioForSafari();
  stopSpeaking();

  const { voice, exactMatch } = getVoiceForLanguage(lang);
  const targetTag = lang === "en" ? "en-IN" : LANGUAGES[lang]?.ttsVoice ?? "mr-IN";
  const sentences = splitIntoSentences(text);
  if (sentences.length === 0) sentences.push(text);

  let anySpoken = false;

  for (const sentence of sentences) {
    await new Promise<void>((resolve) => {
      try {
        const utterance = new SpeechSynthesisUtterance(sentence);
        utterance.lang = targetTag;
        utterance.rate = options?.rate ?? 0.96;
        if (voice) utterance.voice = voice;

        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          clearInterval(keepAliveTimer);
          clearTimeout(safetyTimer);
          resolve();
        };

        // Safari bug: pauses long speech synthesis. Keep-alive resume every 3s
        const keepAliveTimer = setInterval(() => {
          if (!window.speechSynthesis.speaking) {
            finish();
          } else {
            window.speechSynthesis.pause();
            window.speechSynthesis.resume();
          }
        }, 3000);

        const estMs = Math.min(10000, Math.max(1600, sentence.length * 90));
        const safetyTimer = setTimeout(finish, estMs);

        utterance.onend = () => {
          anySpoken = true;
          finish();
        };
        utterance.onerror = finish;

        window.speechSynthesis.speak(utterance);
      } catch {
        resolve();
      }
    });
  }

  return { success: anySpoken, voiceFound: Boolean(voice || exactMatch) };
}

// Chime player with HTMLAudioElement and WebAudio fallback
export function playPatientReplyChime(): void {
  if (typeof window === "undefined") return;
  unlockAudioForSafari();

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const notes = [
        { freq: 523.25, start: 0, dur: 0.16, gain: 0.14 },
        { freq: 659.25, start: 0.14, dur: 0.18, gain: 0.14 },
        { freq: 783.99, start: 0.28, dur: 0.28, gain: 0.16 },
      ];
      for (const n of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(n.freq, now + n.start);
        gain.gain.setValueAtTime(0.001, now + n.start);
        gain.gain.exponentialRampToValueAtTime(n.gain, now + n.start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.02);
      }
      setTimeout(() => void ctx.close(), 1200);
    }
  } catch {
    // fallback silent
  }
}

export function playDoctorRedFlagAlert(): void {
  if (typeof window === "undefined") return;
  unlockAudioForSafari();

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const notes = [
        { freq: 880, start: 0, dur: 0.18, gain: 0.22 },
        { freq: 660, start: 0.2, dur: 0.18, gain: 0.2 },
        { freq: 880, start: 0.42, dur: 0.24, gain: 0.24 },
      ];
      for (const n of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(n.freq, now + n.start);
        gain.gain.setValueAtTime(0.001, now + n.start);
        gain.gain.exponentialRampToValueAtTime(n.gain, now + n.start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.02);
      }
      setTimeout(() => void ctx.close(), 1200);
    }
  } catch {
    // fallback silent
  }
}

// Safe haptic vibration strictly guarded against iOS Safari (which lacks navigator.vibrate)
export function triggerHaptic(pattern: number | number[] = 18): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore
    }
  }
}

export function parseVoiceYesNo(transcript: string): boolean | null {
  const t = transcript.trim().toLowerCase();
  const yesTerms = [
    "yes", "yeah", "yep", "haan", "han", "ha", "ho", "hoy",
    "होय", "हो", "हाँ", "हां", "હા",
  ];
  const noTerms = [
    "no", "nope", "nah", "nahi", "nahin", "na",
    "नाही", "नहीं", "नही", "ના",
  ];
  if (yesTerms.some((w) => t === w || t.includes(` ${w}`) || t.startsWith(w))) {
    return true;
  }
  if (noTerms.some((w) => t === w || t.includes(` ${w}`) || t.startsWith(w))) {
    return false;
  }
  return null;
}
