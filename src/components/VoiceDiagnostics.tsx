import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Mic,
  RefreshCw,
  Volume2,
  XCircle,
} from "lucide-react";
import { LANGUAGES } from "../../shared/languages.js";
import type { LanguageCode } from "../../shared/types.js";
import {
  getPlatformInfo,
  getSpeechRecognitionCtor,
  getVoiceForLanguage,
  mapMicError,
  sessionMic,
  speakText,
  stopSpeaking,
  unlockAudioForSafari,
  WisprAudioRecorder,
} from "../utils/audio.js";

interface VoiceDiagnosticsProps {
  language: LanguageCode;
  wisprConfigured: boolean;
}

interface TestItem {
  id: string;
  label: string;
  status: "idle" | "running" | "pass" | "fail" | "warn";
  detail: string;
}

export const VoiceDiagnostics: React.FC<VoiceDiagnosticsProps> = ({
  language,
  wisprConfigured,
}) => {
  const [running, setRunning] = useState(false);
  const [items, setItems] = useState<TestItem[]>([
    {
      id: "origin",
      label: "Secure Context (HTTPS / Localhost)",
      status: "idle",
      detail: "Pending test",
    },
    {
      id: "mic",
      label: "Microphone Access (getUserMedia)",
      status: "idle",
      detail: "Pending test",
    },
    {
      id: "speechRec",
      label: "Speech Recognition API",
      status: "idle",
      detail: "Pending test",
    },
    {
      id: "pcmRecord",
      label: "16kHz PCM WAV Audio Capture",
      status: "idle",
      detail: "Pending test",
    },
    {
      id: "tts",
      label: `Speech Synthesis Voice (${LANGUAGES[language]?.name})`,
      status: "idle",
      detail: "Pending test",
    },
    {
      id: "pwa",
      label: "PWA Mode & Platform",
      status: "idle",
      detail: "Pending test",
    },
  ]);

  const runAllTests = async () => {
    setRunning(true);
    unlockAudioForSafari();
    const plat = getPlatformInfo();

    // 1. Secure context
    const originPass = plat.isSecureOrigin;
    const originDetail = originPass
      ? `Secure (${window.location.protocol}//${window.location.host})`
      : `Insecure (${window.location.origin}) — iOS/Safari blocks mic unless HTTPS or localhost.`;

    // 2. Microphone test
    let micStatus: TestItem["status"] = "fail";
    let micDetail = "";
    try {
      const stream = await sessionMic.getStream();
      const hasTrack = stream.getAudioTracks().some((t) => t.readyState === "live");
      if (hasTrack) {
        micStatus = "pass";
        micDetail = "Microphone granted and active";
      } else {
        micStatus = "fail";
        micDetail = "No active audio track received";
      }
    } catch (err) {
      const mapped = mapMicError(err, language);
      micStatus = "fail";
      micDetail = `${mapped.title}: ${mapped.instructions}`;
    }

    // 3. Speech recognition
    let recStatus: TestItem["status"] = "fail";
    let recDetail = "";
    const Ctor = getSpeechRecognitionCtor();
    if (plat.isiOS && plat.isStandalonePWA) {
      recStatus = "warn";
      recDetail =
        "Apple disables Web Speech in iOS Home Screen PWAs. VaaniCare automatically uses Wispr / Sample Utterances fallback, or open in Safari browser for SpeechRecognition.";
    } else if (Ctor) {
      recStatus = "pass";
      recDetail = `Available (${Ctor.name || "webkitSpeechRecognition"})`;
    } else {
      recStatus = "warn";
      recDetail =
        plat.isiOS
          ? "Speech recognition unavailable. Turn on 'Settings > General > Keyboard > Enable Dictation' on iPhone, or use Sample Utterances."
          : plat.isSafari
            ? "Turn on Dictation in Mac System Settings > Keyboard > Dictation."
            : "Browser does not support SpeechRecognition. Falling back to sample utterances.";
    }

    // 4. PCM 16kHz audio recording
    let pcmStatus: TestItem["status"] = "fail";
    let pcmDetail = "";
    try {
      const recorder = new WisprAudioRecorder();
      await recorder.start();
      await new Promise((r) => setTimeout(r, 600));
      const res = recorder.stop();
      if (res.base64 && res.durationSec > 0.2) {
        pcmStatus = "pass";
        pcmDetail = `Recorded ${res.durationSec.toFixed(2)}s WAV (16kHz mono). Wispr API: ${
          wisprConfigured ? "Key configured" : "Demo fallback"
        }`;
      } else {
        pcmStatus = "warn";
        pcmDetail = "Silent or empty buffer captured";
      }
    } catch (err) {
      pcmStatus = "fail";
      pcmDetail = `AudioContext capture error: ${err instanceof Error ? err.message : String(err)}`;
    }

    // 5. TTS Voice
    const { voice, exactMatch } = getVoiceForLanguage(language);
    let ttsStatus: TestItem["status"] = "warn";
    let ttsDetail = "";
    if (voice && exactMatch) {
      ttsStatus = "pass";
      ttsDetail = `Voice: ${voice.name} (${voice.lang})`;
    } else if (voice) {
      ttsStatus = "pass";
      ttsDetail = `Fallback language voice: ${voice.name} (${voice.lang})`;
    } else {
      ttsStatus = "warn";
      ttsDetail = `No native ${LANGUAGES[language]?.name} TTS voice installed on device. Text is displayed visually on-screen.`;
    }

    // 6. PWA & Platform info
    const pwaDetail = `${plat.browserLabel} · ${
      plat.isStandalonePWA ? "Standalone Home-screen PWA" : "Browser Tab"
    }`;

    setItems([
      {
        id: "origin",
        label: "Secure Context (HTTPS / Localhost)",
        status: originPass ? "pass" : "fail",
        detail: originDetail,
      },
      {
        id: "mic",
        label: "Microphone Access (getUserMedia)",
        status: micStatus,
        detail: micDetail,
      },
      {
        id: "speechRec",
        label: "Speech Recognition API",
        status: recStatus,
        detail: recDetail,
      },
      {
        id: "pcmRecord",
        label: "16kHz PCM WAV Audio Capture",
        status: pcmStatus,
        detail: pcmDetail,
      },
      {
        id: "tts",
        label: `Speech Synthesis Voice (${LANGUAGES[language]?.name})`,
        status: ttsStatus,
        detail: ttsDetail,
      },
      {
        id: "pwa",
        label: "PWA Mode & Platform",
        status: "pass",
        detail: pwaDetail,
      },
    ]);

    setRunning(false);
  };

  const handleTestTtsAudio = async () => {
    stopSpeaking();
    await speakText(
      LANGUAGES[language]?.greeting || "नमस्कार! आज तुम्हाला कसे वाटत आहे?",
      language
    );
  };

  const statusIcon = (s: TestItem["status"]) => {
    switch (s) {
      case "pass":
        return <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />;
      case "warn":
        return <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />;
      case "fail":
        return <XCircle className="h-4 w-4 shrink-0 text-rose-600" />;
      default:
        return <span className="h-2 w-2 rounded-full bg-slate-300" />;
    }
  };

  return (
    <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Voice & Microphone Diagnostic
          </h3>
          <p className="text-xs text-slate-500">
            Tests Safari, iOS PWA, speech recognition, and audio
          </p>
        </div>
        <button
          type="button"
          onClick={() => void runAllTests()}
          disabled={running}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-teal-700 disabled:opacity-50"
        >
          {running ? (
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Mic className="h-3.5 w-3.5" />
          )}
          {running ? "Testing..." : "Run Test"}
        </button>
      </div>

      <div className="divide-y divide-slate-100 rounded-2xl border border-slate-100 bg-slate-50/60">
        {items.map((item) => (
          <div key={item.id} className="p-3 text-left">
            <div className="flex items-center gap-2">
              {statusIcon(item.status)}
              <span className="text-xs font-bold text-slate-900">{item.label}</span>
            </div>
            <p className="mt-1 pl-6 text-xs text-slate-600 leading-relaxed">
              {item.detail}
            </p>
          </div>
        ))}
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={() => void handleTestTtsAudio()}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Volume2 className="h-3.5 w-3.5 text-teal-600" />
          Test Sample Speech
        </button>
      </div>
    </div>
  );
};
