import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  CloudOff,
  LogOut,
  MessageCircleHeart,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Send,
  Settings as SettingsIcon,
  ShieldCheck,
  Volume2,
  X,
} from "lucide-react";
import {
  detectRedFlagKeywords,
  formatLocalizedNumber,
  LANGUAGE_LIST,
  LANGUAGES,
} from "../../shared/languages.js";
import type {
  AppConfigStatus,
  Doctor,
  FollowUpAnswers,
  Hospital,
  LanguageCode,
  Patient,
  PatientCase,
  SummarizeResponse,
  SymptomLog,
  TextSizeSetting,
  VoiceState,
} from "../../shared/types.js";
import {
  createSymptomLog,
  summarizeTranscript,
  transcribeAudio,
  type CreateLogPayload,
} from "../utils/api.js";
import {
  getPlatformInfo,
  getSpeechRecognitionCtor,
  isSpeechRecognitionSupported,
  mapMicError,
  parseVoiceYesNo,
  playPatientReplyChime,
  sessionMic,
  speakText,
  stopSpeaking,
  triggerHaptic,
  WisprAudioRecorder,
  type LocalizedMicErrorInfo,
  type SpeechRecognitionLike,
} from "../utils/audio.js";
import { ApiKeyManager, ApiKeyPromptModal } from "./ApiKeyManager.js";
import { VoiceDiagnostics } from "./VoiceDiagnostics.js";

interface PatientViewProps {
  patientId: string;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  config: AppConfigStatus;
  patients: Patient[];
  doctors: Doctor[];
  hospitals: Hospital[];
  cases: PatientCase[];
  logs: SymptomLog[];
  offlineQueueCount: number;
  onQueueOffline: (payload: CreateLogPayload) => Promise<void>;
  onLogSubmitted: (log: SymptomLog) => void;
  onConfigUpdated: (next: AppConfigStatus) => void;
  onLogout: () => void;
}

type PatientTab = "checkin" | "replies" | "settings";
type FollowUpStep = "none" | "misheard" | "fever" | "breathing" | "photo" | "typing_fallback";

export const PatientView: React.FC<PatientViewProps> = ({
  patientId,
  language,
  onLanguageChange,
  config,
  patients,
  doctors,
  hospitals,
  cases,
  logs,
  offlineQueueCount,
  onQueueOffline,
  onLogSubmitted,
  onConfigUpdated,
  onLogout,
}) => {
  const cfg = LANGUAGES[language];

  const [tab, setTab] = useState<PatientTab>("checkin");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    () => cases.find((c) => c.patientId === patientId)?.id ?? cases[0]?.id ?? "case-1"
  );
  const [caseSheetOpen, setCaseSheetOpen] = useState(false);

  const [textSize, setTextSize] = useState<TextSizeSetting>("normal");
  const [voiceSpeed, setVoiceSpeed] = useState<number>(0.96);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  const [voiceState, setVoiceState] = useState<VoiceState>("Idle");
  const [followUpStep, setFollowUpStep] = useState<FollowUpStep>("none");

  const [liveTranscript, setLiveTranscript] = useState("");
  const [summaryData, setSummaryData] = useState<SummarizeResponse | null>(null);
  const [followUpAnswers, setFollowUpAnswers] = useState<FollowUpAnswers>({});
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | undefined>(undefined);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [submittedLogId, setSubmittedLogId] = useState<string | null>(null);

  const [reRecordCount, setReRecordCount] = useState(0);
  const [misheardFailures, setMisheardFailures] = useState(0);
  const [needsHumanReview, setNeedsHumanReview] = useState(false);

  const [spokenCaption, setSpokenCaption] = useState<string>("");
  const [noiseWarning, setNoiseWarning] = useState<string>("");
  const [silenceBanner, setSilenceBanner] = useState<string>("");
  const [micBlocked, setMicBlocked] = useState(false);
  const [micBlockedDetail, setMicBlockedDetail] = useState<LocalizedMicErrorInfo | null>(null);
  const [redFlagAlert, setRedFlagAlert] = useState<string | null>(null);
  const [typedInput, setTypedInput] = useState("");
  const [audioLevel, setAudioLevel] = useState(0);
  const [savedOfflineNotice, setSavedOfflineNotice] = useState(false);
  const [highlightReplyId, setHighlightReplyId] = useState<string | null>(null);
  const [playingReplyId, setPlayingReplyId] = useState<string | null>(null);
  const [fallbackToast, setFallbackToast] = useState<string | null>(null);
  const [apiKeyPromptReason, setApiKeyPromptReason] = useState<string | null>(null);

  const platform = useMemo(() => getPlatformInfo(), []);
  const speechSupported = useMemo(() => isSpeechRecognitionSupported(), []);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recRestartsRef = useRef<number>(0);
  const isListeningRef = useRef<boolean>(false);
  const followUpRecRef = useRef<SpeechRecognitionLike | null>(null);
  const wisprRecorderRef = useRef<WisprAudioRecorder | null>(null);
  const pendingAudioBase64Ref = useRef<string | null>(null);
  const pendingDurationRef = useRef<number>(0);
  const silenceTimer1Ref = useRef<number | null>(null);
  const silenceTimer2Ref = useRef<number | null>(null);
  const transcriptAccRef = useRef<string>("");
  const lastHeardAtRef = useRef<number>(0);
  const lastSeenReplyIdRef = useRef<string | null>(null);

  const activeCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) ?? cases[0],
    [cases, selectedCaseId]
  );
  const activePatient = useMemo(
    () => patients.find((p) => p.id === (activeCase?.patientId ?? patientId)) ?? patients[0],
    [patients, activeCase, patientId]
  );
  const activeDoctor = useMemo(
    () => doctors.find((d) => d.id === activeCase?.doctorId),
    [doctors, activeCase]
  );
  const activeHospital = useMemo(
    () => hospitals.find((h) => h.id === activeCase?.hospitalId),
    [hospitals, activeCase]
  );

  const caseLogs = useMemo(
    () => logs.filter((l) => l.caseId === activeCase?.id),
    [logs, activeCase]
  );

  const replyLogs = useMemo(
    () => caseLogs.filter((l) => Boolean(l.doctorReply)),
    [caseLogs]
  );
  const latestReplyLog = replyLogs[0] ?? null;

  const submittedLog = useMemo(
    () => (submittedLogId ? logs.find((l) => l.id === submittedLogId) ?? null : null),
    [logs, submittedLogId]
  );

  const speakLocalized = useCallback(
    (text: string, lang: LanguageCode | "en") => {
      return speakText(text, lang, setSpokenCaption, {
        rate: voiceSpeed,
        soundEnabled,
      });
    },
    [voiceSpeed, soundEnabled]
  );

  const showToast = useCallback((msg: string) => {
    setFallbackToast(msg);
    window.setTimeout(() => setFallbackToast(null), 3200);
  }, []);

  const getLocalizedReplyText = useCallback(
    (log: SymptomLog): { text: string; isOriginalOnly: boolean } => {
      const translated = log.doctorReplyLocalized?.[language];
      if (translated) return { text: translated, isOriginalOnly: false };
      return {
        text: log.doctorReply ?? "",
        isOriginalOnly: !log.doctorReplyIsTranslated,
      };
    },
    [language]
  );

  const getCaseDisplayTitle = useCallback(
    (c: PatientCase) => {
      const base = cfg.caseNames[c.id] ?? cfg.prompts.caseTypeLabels[c.type];
      if (c.recoveryDay !== undefined) {
        return `${base} · ${cfg.prompts.dayLabel} ${formatLocalizedNumber(c.recoveryDay, language)}`;
      }
      return base;
    },
    [cfg, language]
  );

  const localizeTag = useCallback(
    (tag: string) => cfg.symptomTagLabels[tag.toLowerCase()] ?? cfg.symptomTagLabels[tag] ?? tag,
    [cfg]
  );

  // Chime, highlight, and speak aloud when a new doctor reply arrives
  useEffect(() => {
    if (!latestReplyLog?.doctorReply) return;
    const key = `${latestReplyLog.id}:${latestReplyLog.doctorReplyAt ?? ""}`;
    if (lastSeenReplyIdRef.current === null) {
      lastSeenReplyIdRef.current = key;
      return;
    }
    if (lastSeenReplyIdRef.current !== key) {
      lastSeenReplyIdRef.current = key;
      if (soundEnabled) playPatientReplyChime();
      triggerHaptic([20, 40, 20]);
      setHighlightReplyId(latestReplyLog.id);
      const { text } = getLocalizedReplyText(latestReplyLog);
      void speakLocalized(text, language);
      const t = window.setTimeout(() => setHighlightReplyId(null), 5000);
      return () => window.clearTimeout(t);
    }
  }, [latestReplyLog, language, soundEnabled, getLocalizedReplyText, speakLocalized]);

  const clearTimers = useCallback(() => {
    if (silenceTimer1Ref.current !== null) {
      window.clearTimeout(silenceTimer1Ref.current);
      silenceTimer1Ref.current = null;
    }
    if (silenceTimer2Ref.current !== null) {
      window.clearTimeout(silenceTimer2Ref.current);
      silenceTimer2Ref.current = null;
    }
  }, []);

  const stopActiveCapture = useCallback(() => {
    isListeningRef.current = false;
    clearTimers();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (followUpRecRef.current) {
      try {
        followUpRecRef.current.onend = null;
        followUpRecRef.current.onerror = null;
        followUpRecRef.current.abort();
      } catch {
        // ignore
      }
      followUpRecRef.current = null;
    }
    if (wisprRecorderRef.current) {
      try {
        wisprRecorderRef.current.stop();
      } catch {
        // ignore
      }
      wisprRecorderRef.current = null;
    }
  }, [clearTimers]);

  useEffect(() => {
    return () => {
      stopActiveCapture();
      stopSpeaking();
    };
  }, [stopActiveCapture]);

  const buildPayload = useCallback(
    (
      transcript: string,
      summary: SummarizeResponse,
      answers: FollowUpAnswers,
      photo?: string,
      humanReview?: boolean
    ): CreateLogPayload => ({
      caseId: activeCase?.id ?? "case-1",
      patientId: activeCase?.patientId ?? patientId,
      doctorId: activeCase?.doctorId ?? "doc-1",
      hospitalId: activeCase?.hospitalId ?? "hosp-1",
      pinCode: activeCase?.pinCode ?? "411038",
      language,
      localTranscript: transcript,
      englishSummary: summary.englishSummary,
      symptomTags: summary.symptomTags,
      confidence: summary.confidence,
      isRedFlag: summary.isRedFlag,
      redFlagReason: summary.redFlagReason,
      needsHumanReview: Boolean(humanReview),
      followUpAnswers: answers,
      audioDataUrl: recordedAudioUrl,
      photoDataUrl: photo,
    }),
    [activeCase, language, patientId, recordedAudioUrl]
  );

  const submitLogNow = useCallback(
    async (payload: CreateLogPayload) => {
      try {
        if (!navigator.onLine) throw new Error("Offline");
        const res = await createSymptomLog(payload);
        setSavedOfflineNotice(false);
        setSubmittedLogId(res.log.id);
        onLogSubmitted(res.log);
      } catch {
        await onQueueOffline(payload);
        setSavedOfflineNotice(true);
      }
    },
    [onLogSubmitted, onQueueOffline]
  );

  const triggerNoiseRecovery = useCallback(async () => {
    stopActiveCapture();
    setNoiseWarning(cfg.prompts.noiseWarning);
    setVoiceState("Speaking");
    await speakLocalized(cfg.prompts.noiseSpeakPrompt, language);
    setVoiceState("Idle");
  }, [cfg.prompts.noiseSpeakPrompt, cfg.prompts.noiseWarning, language, speakLocalized, stopActiveCapture]);

  const enterConfirmStage = useCallback(
    async (_summary: SummarizeResponse) => {
      setFollowUpStep("none");
      setVoiceState("Confirming");
    },
    []
  );

  const startVoiceYesNoListener = useCallback(
    (onAnswer: (val: boolean) => void) => {
      // Do not run SpeechRecognition if standalone iOS PWA or if mic stream is active
      const p = getPlatformInfo();
      if (p.isiOS && p.isStandalonePWA) return;

      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) return;
      if (followUpRecRef.current) {
        try {
          followUpRecRef.current.abort();
        } catch {
          // ignore
        }
      }
      try {
        const rec = new Ctor();
        rec.lang = cfg.speechLang;
        rec.continuous = false;
        rec.interimResults = false;
        rec.maxAlternatives = 2;
        rec.onresult = (event) => {
          const text = event.results[0]?.[0]?.transcript ?? "";
          const parsed = parseVoiceYesNo(text);
          if (parsed !== null) {
            try {
              rec.stop();
            } catch {
              // ignore
            }
            onAnswer(parsed);
          }
        };
        rec.onerror = () => undefined;
        followUpRecRef.current = rec;
        rec.start();
      } catch {
        // user can tap Yes/No
      }
    },
    [cfg.speechLang]
  );

  const advanceToBreathingQuestion = useCallback(
    async (summary: SummarizeResponse) => {
      setFollowUpStep("breathing");
      setVoiceState("Speaking");
      await speakLocalized(cfg.prompts.followUpBreathingQuestion, language);
      setVoiceState("Idle");
      startVoiceYesNoListener((ans) => {
        setFollowUpAnswers((prev) => ({ ...prev, breathingTrouble: ans }));
        if (summary.needsPhotoOffer) {
          setFollowUpStep("photo");
        } else {
          void enterConfirmStage(summary);
        }
      });
    },
    [
      cfg.prompts.followUpBreathingQuestion,
      enterConfirmStage,
      language,
      speakLocalized,
      startVoiceYesNoListener,
    ]
  );

  const startFollowUpFlow = useCallback(
    async (summary: SummarizeResponse) => {
      if (summary.needsPhotoOffer) {
        setFollowUpStep("photo");
        setVoiceState("Idle");
      } else {
        await enterConfirmStage(summary);
      }
    },
    [enterConfirmStage]
  );

  const processTranscript = useCallback(
    async (rawTranscript: string, confidenceOverride?: number) => {
      const cleaned = rawTranscript.trim().replace(/\s+/g, " ");
      if (!cleaned) {
        await triggerNoiseRecovery();
        return;
      }

      setNoiseWarning("");
      setSilenceBanner("");
      setLiveTranscript(cleaned);
      setVoiceState("Processing");

      const localRedFlag = detectRedFlagKeywords(cleaned, language);

      let summary: SummarizeResponse;
      try {
        if (!navigator.onLine) throw new Error("Offline");
        summary = await summarizeTranscript({
          transcript: cleaned,
          language,
          caseType: activeCase?.type,
          caseTitle: activeCase?.title,
          followUpAnswers,
        });
        if (summary.mode === "fallback") {
          showToast(cfg.prompts.fallbackToastSummary);
        }
      } catch {
        showToast(cfg.prompts.fallbackToastSummary);
        summary = {
          englishSummary: `Patient (${cfg.name}) reports: "${cleaned}"`,
          symptomTags: localRedFlag ? ["red flag"] : ["general symptom"],
          confidence: confidenceOverride ?? 0.85,
          isRedFlag: Boolean(localRedFlag),
          redFlagReason: localRedFlag ?? undefined,
          needsPhotoOffer: /swell|rash|stitch|wound|सूज|टाके|पुरळ|जखम|सूजन|टांके|સોજો|ટાંકા/i.test(
            cleaned
          ),
          mode: "fallback",
        };
      }

      if (typeof confidenceOverride === "number" && confidenceOverride < summary.confidence) {
        summary = { ...summary, confidence: confidenceOverride };
      }

      setSummaryData(summary);

      if (summary.isRedFlag || localRedFlag) {
        const finalSummary: SummarizeResponse = {
          ...summary,
          isRedFlag: true,
          redFlagReason: summary.redFlagReason ?? localRedFlag ?? cfg.prompts.redFlagBannerTitle,
        };
        setSummaryData(finalSummary);
        setRedFlagAlert(cfg.prompts.redFlagBannerTitle);
        setVoiceState("Speaking");
        const payload = buildPayload(
          cleaned,
          finalSummary,
          followUpAnswers,
          photoDataUrl,
          needsHumanReview
        );
        await submitLogNow(payload);
        await speakLocalized(cfg.prompts.redFlagUrgentInstruction, language);
        setVoiceState("Sent");
        return;
      }

      if (summary.confidence < 0.75) {
        setFollowUpStep("misheard");
        setVoiceState("Speaking");
        await speakLocalized(`${cfg.prompts.misheardPrompt} ${cleaned}`, language);
        setVoiceState("Idle");
        return;
      }

      await startFollowUpFlow(summary);
    },
    [
      activeCase,
      buildPayload,
      cfg.name,
      cfg.prompts.fallbackToastSummary,
      cfg.prompts.misheardPrompt,
      cfg.prompts.redFlagBannerTitle,
      cfg.prompts.redFlagUrgentInstruction,
      followUpAnswers,
      language,
      localizeTag,
      needsHumanReview,
      photoDataUrl,
      showToast,
      speakLocalized,
      startFollowUpFlow,
      submitLogNow,
      triggerNoiseRecovery,
    ]
  );

  const armSilenceTimers = useCallback(() => {
    clearTimers();
    lastHeardAtRef.current = Date.now();
    silenceTimer1Ref.current = window.setTimeout(() => {
      if (!transcriptAccRef.current.trim()) {
        setSilenceBanner(cfg.prompts.silenceWarning);
        void speakLocalized(cfg.prompts.silenceSpeakPrompt, language);
      }
    }, 6000);

    silenceTimer2Ref.current = window.setTimeout(() => {
      if (!transcriptAccRef.current.trim()) {
        stopActiveCapture();
        setSilenceBanner(cfg.prompts.silenceReturnedIdle);
        setVoiceState("Idle");
      }
    }, 12500);
  }, [
    cfg.prompts.silenceReturnedIdle,
    cfg.prompts.silenceSpeakPrompt,
    cfg.prompts.silenceWarning,
    clearTimers,
    language,
    speakLocalized,
    stopActiveCapture,
  ]);

  const finishListeningAndProcess = useCallback(async () => {
    clearTimers();
    triggerHaptic(18);

    if (wisprRecorderRef.current) {
      const recorded = wisprRecorderRef.current.stop();
      wisprRecorderRef.current = null;
      setAudioLevel(0);

      if (recorded.durationSec < 0.35 || recorded.rms < 0.003) {
        await triggerNoiseRecovery();
        return;
      }

      const wavDataUrl = `data:audio/wav;base64,${recorded.base64}`;
      setRecordedAudioUrl(wavDataUrl);

      if (!config.wisprConfigured) {
        // Prompt user to enter Wispr Flow API key, or skip to send voice recording as-is
        pendingAudioBase64Ref.current = recorded.base64;
        pendingDurationRef.current = recorded.durationSec;
        setApiKeyPromptReason(
          "Enter your Wispr Flow API key to convert voice to text, or skip to send the voice message as-is."
        );
        setVoiceState("Idle");
        return;
      }

      setVoiceState("Processing");
      try {
        const wisprRes = await transcribeAudio(recorded.base64, language);
        pendingAudioBase64Ref.current = null;
        await processTranscript(wisprRes.transcript, wisprRes.confidence);
      } catch (err) {
        const errMessage = err instanceof Error ? err.message : String(err);
        if (
          errMessage.toLowerCase().includes("wispr") ||
          errMessage.toLowerCase().includes("key") ||
          errMessage.includes("401") ||
          errMessage.includes("403")
        ) {
          pendingAudioBase64Ref.current = recorded.base64;
          setApiKeyPromptReason(errMessage);
          setVoiceState("Idle");
          return;
        }
        await triggerNoiseRecovery();
      }
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }

    const captured = transcriptAccRef.current.trim();
    if (!captured) {
      await triggerNoiseRecovery();
      return;
    }
    await processTranscript(captured);
  }, [
    clearTimers,
    config.wisprConfigured,
    language,
    processTranscript,
    triggerNoiseRecovery,
  ]);

  const startListening = useCallback(async () => {
    stopActiveCapture();
    stopSpeaking();
    triggerHaptic(22);

    setMicBlocked(false);
    setMicBlockedDetail(null);
    setNoiseWarning("");
    setSilenceBanner("");
    setRedFlagAlert(null);
    setFollowUpStep("none");
    setSummaryData(null);
    setLiveTranscript("");
    setRecordedAudioUrl(undefined);
    setSubmittedLogId(null);
    transcriptAccRef.current = "";
    recRestartsRef.current = 0;
    isListeningRef.current = true;

    // Check secure context
    const plat = getPlatformInfo();
    if (!plat.isSecureOrigin) {
      setMicBlocked(true);
      setMicBlockedDetail(mapMicError(new Error("InsecureContext"), language));
      setVoiceState("Idle");
      isListeningRef.current = false;
      return;
    }

    // Request microphone permission directly on user tap (no weird TTS sound before recording)
    try {
      await sessionMic.getStream();
    } catch (err) {
      setMicBlocked(true);
      setMicBlockedDetail(mapMicError(err, language));
      setVoiceState("Idle");
      isListeningRef.current = false;
      return;
    }

    if (!isListeningRef.current) return;

    // 2. Voice capture: record 16kHz mono PCM WAV silently and immediately
    const useWisprRecorder = config.wisprConfigured || true;

    if (useWisprRecorder) {
      try {
        const recorder = new WisprAudioRecorder();
        await recorder.start((lvl) => {
          setAudioLevel(lvl);
          if (lvl > 0.03) lastHeardAtRef.current = Date.now();
        });
        wisprRecorderRef.current = recorder;
        setVoiceState("Listening");
        armSilenceTimers();
        return;
      } catch (err) {
        // If Wispr audio context fails, fall back to browser recognition
        console.warn("Wispr audio recorder fallback to browser speech", err);
      }
    }

    // 3. Browser SpeechRecognition fallback
    if (plat.isiOS && plat.isStandalonePWA) {
      // In iOS standalone PWA, SpeechRecognition is disabled by iOS Safari sandbox
      showToast("For live speech recognition, open in Safari browser or use sample buttons.");
    } else {
      showToast(cfg.prompts.fallbackToastSpeech);
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceState("Idle");
      isListeningRef.current = false;
      return;
    }

    // Do NOT run AudioContext recorder simultaneously with SpeechRecognition on Safari to avoid hardware conflict
    // Animate waveform using a smooth simulated audio level
    let waveSimTimer: number | null = null;
    const startSimulatedWaveform = () => {
      waveSimTimer = window.setInterval(() => {
        if (!isListeningRef.current) {
          if (waveSimTimer) clearInterval(waveSimTimer);
          return;
        }
        setAudioLevel(0.35 + Math.random() * 0.45);
      }, 140);
    };

    const runRecognitionSession = () => {
      if (!isListeningRef.current) return;

      try {
        const recognition = new Ctor();
        // Safari handles speech best with continuous=false and interimResults=true
        recognition.lang = cfg.speechLang;
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        let minConfidence = 1;

        recognition.onresult = (event) => {
          let finalStr = "";
          let interimStr = "";
          for (let i = 0; i < event.results.length; i++) {
            const r = event.results[i];
            const alt = r[0];
            if (!alt) continue;
            if (r.isFinal) {
              finalStr += `${alt.transcript} `;
              if (typeof alt.confidence === "number" && alt.confidence > 0) {
                minConfidence = Math.min(minConfidence, alt.confidence);
              }
            } else {
              interimStr += `${alt.transcript} `;
            }
          }
          const combined = `${transcriptAccRef.current ? transcriptAccRef.current + " " : ""}${finalStr}${interimStr}`.trim();
          if (combined) {
            transcriptAccRef.current = combined;
            setLiveTranscript(combined);
            clearTimers();
          }
        };

        recognition.onerror = (event) => {
          if (
            event.error === "not-allowed" ||
            event.error === "service-not-allowed" ||
            event.error === "audio-capture"
          ) {
            stopActiveCapture();
            if (waveSimTimer) clearInterval(waveSimTimer);
            setMicBlocked(true);
            setMicBlockedDetail(mapMicError(new Error(event.error), language));
            setVoiceState("Idle");
          } else if (event.error === "no-speech") {
            // Safari ended after silence: if nothing was said, check restart cap
            if (isListeningRef.current && recRestartsRef.current < 2) {
              recRestartsRef.current += 1;
              setTimeout(runRecognitionSession, 250);
            } else {
              void triggerNoiseRecovery();
            }
          }
        };

        recognition.onend = () => {
          if (!isListeningRef.current) {
            if (waveSimTimer) clearInterval(waveSimTimer);
            return;
          }

          // Safari naturally closes SpeechRecognition after pauses.
          // If the user hasn't pressed Done yet and is still in Listening state, restart with short delay up to 3 times
          if (recRestartsRef.current < 3) {
            recRestartsRef.current += 1;
            setTimeout(runRecognitionSession, 200);
          } else {
            if (waveSimTimer) clearInterval(waveSimTimer);
            recognitionRef.current = null;
            const captured = transcriptAccRef.current.trim();
            if (captured) {
              void processTranscript(captured, minConfidence < 1 ? minConfidence : undefined);
            } else {
              void triggerNoiseRecovery();
            }
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
        startSimulatedWaveform();
      } catch (err) {
        setMicBlocked(true);
        setMicBlockedDetail(mapMicError(err, language));
        setVoiceState("Idle");
      }
    };

    setVoiceState("Listening");
    runRecognitionSession();
    armSilenceTimers();
  }, [
    armSilenceTimers,
    cfg.greeting,
    cfg.prompts.fallbackToastSpeech,
    cfg.speechLang,
    clearTimers,
    config.wisprConfigured,
    language,
    processTranscript,
    speakLocalized,
    stopActiveCapture,
    triggerNoiseRecovery,
    showToast,
  ]);

  const handleFollowUpFever = (ans: boolean) => {
    if (followUpRecRef.current) {
      try {
        followUpRecRef.current.abort();
      } catch {
        // ignore
      }
    }
    setFollowUpAnswers((prev) => ({ ...prev, feverAbove100: ans }));
    if (summaryData) void advanceToBreathingQuestion(summaryData);
  };

  const handleFollowUpBreathing = (ans: boolean) => {
    if (followUpRecRef.current) {
      try {
        followUpRecRef.current.abort();
      } catch {
        // ignore
      }
    }
    const nextAnswers = { ...followUpAnswers, breathingTrouble: ans };
    setFollowUpAnswers(nextAnswers);
    if (summaryData?.needsPhotoOffer) {
      setFollowUpStep("photo");
    } else if (summaryData) {
      void enterConfirmStage(summaryData);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhotoDataUrl(reader.result);
        if (summaryData) void enterConfirmStage(summaryData);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmAndSend = async () => {
    if (!summaryData || !liveTranscript.trim()) return;
    triggerHaptic([24, 30, 24]);
    setVoiceState("Processing");
    const payload = buildPayload(
      liveTranscript,
      summaryData,
      followUpAnswers,
      photoDataUrl,
      needsHumanReview
    );
    await submitLogNow(payload);
    setVoiceState("Sent");
    void speakLocalized(cfg.prompts.sentSuccess, language);
  };

  const handleReRecord = () => {
    if (reRecordCount >= 3) return;
    setReRecordCount((c) => c + 1);
    void startListening();
  };

  const handleMisheardYes = () => {
    if (summaryData) void startFollowUpFlow(summaryData);
  };

  const handleMisheardNo = () => {
    const nextFail = misheardFailures + 1;
    setMisheardFailures(nextFail);
    if (nextFail >= 2) {
      setNeedsHumanReview(true);
      setFollowUpStep("typing_fallback");
      setVoiceState("Idle");
    } else {
      void startListening();
    }
  };

  const handleTypedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedInput.trim()) return;
    await processTranscript(typedInput, 0.9);
    setTypedInput("");
  };

  const resetForNewCheckIn = () => {
    stopActiveCapture();
    stopSpeaking();
    setVoiceState("Idle");
    setFollowUpStep("none");
    setLiveTranscript("");
    setSummaryData(null);
    setFollowUpAnswers({});
    setRecordedAudioUrl(undefined);
    setPhotoDataUrl(undefined);
    setSubmittedLogId(null);
    setReRecordCount(0);
    setMisheardFailures(0);
    setNeedsHumanReview(false);
    setNoiseWarning("");
    setSilenceBanner("");
    setRedFlagAlert(null);
    setSavedOfflineNotice(false);
  };

  const textScaleClass =
    textSize === "xlarge"
      ? "text-lg"
      : textSize === "large"
        ? "text-base"
        : "text-sm";

  // FULL-SCREEN DARK LISTENING VIEW
  if (voiceState === "Listening") {
    const words = liveTranscript.split(/\s+/).filter(Boolean);
    const orbScale = 1 + Math.min(0.28, audioLevel * 0.35);

    return (
      <div className="dark-teal-glow fixed inset-0 z-50 flex flex-col justify-between px-6 py-8 text-[#FFFEF5]">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-teal-200">
            {cfg.nativeName}
          </span>
          <button
            type="button"
            onClick={() => {
              stopActiveCapture();
              setVoiceState("Idle");
            }}
            aria-label={cfg.buttonLabels.close}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="flex flex-col items-center text-center">
          <div className="relative flex items-center justify-center">
            <span
              className="orb-ring absolute h-52 w-52 rounded-full bg-teal-400/20"
              style={{ transform: `scale(${orbScale})` }}
            />
            <span className="orb-ring absolute h-40 w-40 rounded-full bg-violet-400/15" />
            <div
              className="relative flex h-32 w-32 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-violet-500 shadow-2xl transition-transform duration-150"
              style={{ transform: `scale(${orbScale})` }}
            >
              <Mic className="h-12 w-12 text-white" />
            </div>
          </div>

          <p className="mt-8 text-base font-semibold text-teal-200">
            {cfg.prompts.listeningNow}
          </p>

          <div className="mt-6 min-h-[110px] max-w-md text-2xl font-bold leading-relaxed text-white sm:text-3xl">
            {words.length > 0 ? (
              words.map((w, i) => (
                <span key={`${w}-${i}`} className="animate-fade-slide mr-2 inline-block">
                  {w}
                </span>
              ))
            ) : (
              <span className="text-slate-400">...</span>
            )}
          </div>
        </div>

        <div className="mx-auto w-full max-w-md">
          <button
            type="button"
            onClick={() => void finishListeningAndProcess()}
            className="min-h-[60px] w-full rounded-3xl bg-teal-500 text-lg font-bold text-slate-950 shadow-xl transition hover:bg-teal-400"
          >
            {cfg.buttonLabels.done}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`surface-warm min-h-screen pb-28 ${textScaleClass}`}>
      {/* Fallback Toast */}
      {fallbackToast && (
        <div className="fixed left-1/2 top-4 z-40 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {fallbackToast}
        </div>
      )}

      {/* Offline Queue Pill */}
      {(savedOfflineNotice || offlineQueueCount > 0) && (
        <div className="mx-auto max-w-lg px-4 pt-3">
          <div className="flex items-center justify-center gap-2 rounded-2xl bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900 ring-1 ring-amber-200">
            <CloudOff className="h-4 w-4" />
            <span>
              {cfg.prompts.offlineQueuedBadge}
              {offlineQueueCount > 0
                ? ` (${formatLocalizedNumber(offlineQueueCount, language)})`
                : ""}
            </span>
          </div>
        </div>
      )}

      {/* TAB 1: CHECK-IN */}
      {tab === "checkin" && (
        <div className="animate-fade-slide mx-auto max-w-lg space-y-5 px-4 pt-6">
          {/* Idle Home Screen */}
          {voiceState === "Idle" &&
            followUpStep === "none" &&
            !liveTranscript &&
            !redFlagAlert && (
              <>
                <div className="text-center">
                  <h1 className="text-3xl font-bold tracking-tight text-slate-900">
                    {cfg.prompts.helloGreetingPrefix}{" "}
                    <span className="font-serif-italic text-4xl text-teal-700">
                      {activePatient?.name.split(" ")[0]}
                    </span>
                  </h1>

                  {/* Slim Active-Case Chip (tap to open bottom sheet) */}
                  {activeCase && (
                    <button
                      type="button"
                      onClick={() => setCaseSheetOpen(true)}
                      className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-teal-400"
                    >
                      <span className="h-2 w-2 rounded-full bg-teal-500" />
                      <span>{getCaseDisplayTitle(activeCase)}</span>
                      <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  )}
                </div>

                {/* Warnings / Mic Blocked */}
                {(noiseWarning || silenceBanner) && (
                  <div className="rounded-3xl bg-amber-50 p-4 text-center text-sm font-medium text-amber-950 ring-1 ring-amber-200">
                    {noiseWarning || silenceBanner}
                  </div>
                )}

                {micBlocked && (
                  <div className="card-calm border border-rose-200 bg-rose-50/70 p-5 text-center">
                    <MicOff className="mx-auto h-7 w-7 text-rose-600" />
                    <h2 className="mt-2 text-base font-bold text-rose-950">
                      {micBlockedDetail?.title || cfg.prompts.micBlockedTitle}
                    </h2>
                    <p className="mt-1 text-xs text-rose-900 leading-relaxed">
                      {micBlockedDetail?.instructions || cfg.prompts.micBlockedInstructions}
                    </p>
                    <button
                      type="button"
                      onClick={() => void startListening()}
                      className="mt-4 inline-flex min-h-[56px] items-center gap-2 rounded-2xl bg-rose-600 px-6 text-sm font-bold text-white shadow-xs hover:bg-rose-700"
                    >
                      <RotateCcw className="h-4 w-4" />
                      {cfg.buttonLabels.retryMic}
                    </button>
                  </div>
                )}

                {/* Very Large Animated Mic Orb */}
                <div className="flex flex-col items-center py-6">
                  <div className="relative flex items-center justify-center">
                    <span className="orb-ring absolute h-48 w-48 rounded-full bg-teal-500/15" />
                    <span
                      className="orb-ring absolute h-36 w-36 rounded-full bg-violet-500/15"
                      style={{ animationDelay: "0.9s" }}
                    />
                    <button
                      type="button"
                      onClick={() => void startListening()}
                      aria-label={cfg.buttonLabels.speakNow}
                      className="relative flex h-32 w-32 items-center justify-center rounded-full bg-gradient-to-br from-teal-600 to-teal-700 text-white shadow-xl ring-4 ring-white transition hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-teal-600"
                    >
                      <Mic className="h-12 w-12" />
                    </button>
                  </div>
                  <p className="mt-6 text-base font-semibold text-slate-700">
                    {cfg.prompts.tapMicToStart}
                  </p>
                </div>

                {/* Unsupported Speech Fallback (3 sample utterances + text box) */}
                {((!config.wisprConfigured && !speechSupported) || micBlocked) && (
                  <div className="card-calm space-y-3 p-5">
                    <p className="text-xs font-semibold text-slate-600">
                      {cfg.prompts.speechUnsupportedFallback}
                    </p>
                    {cfg.sampleUtterances.map((sample, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => void processTranscript(sample.text, 0.91)}
                        className="min-h-[56px] w-full rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-left transition hover:border-teal-400 hover:bg-teal-50/50"
                      >
                        <div className="text-xs font-bold text-teal-800">
                          {sample.label}
                        </div>
                        <div className="mt-0.5 text-sm text-slate-800">{sample.text}</div>
                      </button>
                    ))}
                    <form onSubmit={handleTypedSubmit} className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={typedInput}
                        onChange={(e) => setTypedInput(e.target.value)}
                        placeholder={cfg.prompts.typeSymptomsPlaceholder}
                        className="min-h-[56px] flex-1 rounded-2xl border border-slate-200 px-4 text-sm focus:border-teal-600 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="min-h-[56px] rounded-2xl bg-teal-600 px-5 text-sm font-bold text-white"
                      >
                        {cfg.buttonLabels.submitTyped}
                      </button>
                    </form>
                  </div>
                )}

                {/* Peeking Card with Latest Doctor Reply */}
                {latestReplyLog && (
                  <button
                    type="button"
                    onClick={() => setTab("replies")}
                    className="card-calm flex w-full items-center justify-between gap-3 border border-violet-100 bg-violet-50/40 p-4 text-left transition hover:bg-violet-50/70"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-violet-700">
                        {cfg.prompts.latestReplyLabel}
                      </div>
                      <p className="mt-1 truncate text-sm font-semibold text-slate-900">
                        {getLocalizedReplyText(latestReplyLog).text}
                      </p>
                    </div>
                    <ChevronRight className="h-5 w-5 shrink-0 text-violet-500" />
                  </button>
                )}
              </>
            )}

          {/* Processing Shimmer Skeleton */}
          {voiceState === "Processing" && (
            <div className="card-calm space-y-4 p-6">
              <p className="text-sm font-bold text-teal-800">{cfg.prompts.processingNow}</p>
              <div className="skeleton-shimmer h-5 w-3/4 rounded-full" />
              <div className="skeleton-shimmer h-4 w-full rounded-full" />
              <div className="flex gap-2 pt-2">
                <div className="skeleton-shimmer h-9 w-24 rounded-full" />
                <div className="skeleton-shimmer h-9 w-28 rounded-full" />
              </div>
            </div>
          )}

          {/* Red Flag Emergency Screen */}
          {redFlagAlert && (
            <div className="card-calm border-2 border-rose-500 bg-rose-50 p-6 text-rose-950">
              <AlertTriangle className="h-10 w-10 text-rose-600" />
              <h2 className="mt-3 text-xl font-extrabold text-rose-900">
                {cfg.prompts.redFlagBannerTitle}
              </h2>
              <p className="mt-2 text-sm font-semibold leading-relaxed">
                {cfg.prompts.redFlagUrgentInstruction}
              </p>
              <div className="mt-5 flex flex-col gap-3">
                <a
                  href="tel:108"
                  className="flex min-h-[56px] items-center justify-center rounded-2xl bg-rose-600 text-base font-bold text-white shadow"
                >
                  {cfg.prompts.callEmergencyBtn}
                </a>
                <button
                  type="button"
                  onClick={resetForNewCheckIn}
                  className="min-h-[56px] rounded-2xl bg-white text-sm font-bold text-slate-700 ring-1 ring-slate-200"
                >
                  {cfg.buttonLabels.newCheckIn}
                </button>
              </div>
            </div>
          )}

          {/* Misheard (< 0.75 confidence) */}
          {followUpStep === "misheard" && summaryData && !redFlagAlert && (
            <div className="card-calm space-y-4 p-6">
              <p className="text-sm font-semibold text-amber-800">
                {cfg.prompts.misheardPrompt}
              </p>
              {liveTranscript && (
                <div className="rounded-2xl bg-amber-50/90 p-4 text-base font-semibold text-slate-900 ring-1 ring-amber-200/80">
                  “{liveTranscript}”
                </div>
              )}
              {summaryData.symptomTags.some((tag) => tag !== "general symptom") && (
                <div className="flex flex-wrap gap-2">
                  {summaryData.symptomTags
                    .filter((tag) => tag !== "general symptom")
                    .map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-950"
                      >
                        {localizeTag(tag)}
                      </span>
                    ))}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleMisheardYes}
                  className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-teal-600 text-base font-bold text-white"
                >
                  <Check className="h-5 w-5" />
                  {cfg.buttonLabels.yes}
                </button>
                <button
                  type="button"
                  onClick={handleMisheardNo}
                  className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white text-base font-bold text-slate-800"
                >
                  <X className="h-5 w-5" />
                  {cfg.buttonLabels.noSayAgain}
                </button>
              </div>
            </div>
          )}

          {/* Typing Fallback after 2 misheard failures */}
          {followUpStep === "typing_fallback" && (
            <div className="card-calm space-y-4 p-6">
              <p className="text-sm font-semibold text-amber-900">
                {cfg.prompts.misheardFallbackTyping}
              </p>
              <form onSubmit={handleTypedSubmit} className="space-y-3">
                <textarea
                  rows={3}
                  value={typedInput}
                  onChange={(e) => setTypedInput(e.target.value)}
                  placeholder={cfg.prompts.typeSymptomsPlaceholder}
                  className="w-full rounded-2xl border border-slate-200 p-4 text-base focus:border-teal-600 focus:outline-none"
                />
                <button
                  type="submit"
                  className="min-h-[56px] w-full rounded-2xl bg-teal-600 text-base font-bold text-white"
                >
                  {cfg.buttonLabels.submitTyped}
                </button>
              </form>
            </div>
          )}

          {/* Follow-up Question 1: Fever > 100 */}
          {followUpStep === "fever" && (
            <div className="card-calm animate-fade-slide space-y-6 p-6 text-center">
              <div className="flex justify-center gap-2">
                <span className="h-2.5 w-8 rounded-full bg-teal-600" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
                {summaryData?.needsPhotoOffer && (
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
                )}
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                {cfg.prompts.followUpFeverQuestion}
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleFollowUpFever(true)}
                  className="flex min-h-[64px] items-center justify-center gap-2 rounded-2xl bg-teal-600 text-lg font-bold text-white shadow-sm hover:bg-teal-700"
                >
                  <Check className="h-6 w-6" />
                  {cfg.buttonLabels.yes}
                </button>
                <button
                  type="button"
                  onClick={() => handleFollowUpFever(false)}
                  className="flex min-h-[64px] items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 text-lg font-bold text-slate-800 hover:bg-slate-100"
                >
                  <X className="h-6 w-6" />
                  {cfg.buttonLabels.no}
                </button>
              </div>
            </div>
          )}

          {/* Follow-up Question 2: Breathing trouble */}
          {followUpStep === "breathing" && (
            <div className="card-calm animate-fade-slide space-y-6 p-6 text-center">
              <div className="flex justify-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-teal-300" />
                <span className="h-2.5 w-8 rounded-full bg-teal-600" />
                {summaryData?.needsPhotoOffer && (
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
                )}
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                {cfg.prompts.followUpBreathingQuestion}
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleFollowUpBreathing(true)}
                  className="flex min-h-[64px] items-center justify-center gap-2 rounded-2xl bg-teal-600 text-lg font-bold text-white shadow-sm hover:bg-teal-700"
                >
                  <Check className="h-6 w-6" />
                  {cfg.buttonLabels.yes}
                </button>
                <button
                  type="button"
                  onClick={() => handleFollowUpBreathing(false)}
                  className="flex min-h-[64px] items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 text-lg font-bold text-slate-800 hover:bg-slate-100"
                >
                  <X className="h-6 w-6" />
                  {cfg.buttonLabels.no}
                </button>
              </div>
            </div>
          )}

          {/* Photo Step */}
          {followUpStep === "photo" && (
            <div className="card-calm animate-fade-slide space-y-5 p-6 text-center">
              <div className="flex justify-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-teal-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-teal-300" />
                <span className="h-2.5 w-8 rounded-full bg-teal-600" />
              </div>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
                <Camera className="h-7 w-7" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {cfg.prompts.photoOfferTitle}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {cfg.prompts.photoOfferSubtitle}
                </p>
              </div>
              <label className="flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-teal-600 text-base font-bold text-white shadow hover:bg-teal-700">
                <Camera className="h-5 w-5" />
                {cfg.buttonLabels.takePhoto}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                />
              </label>
              <button
                type="button"
                onClick={() => summaryData && void enterConfirmStage(summaryData)}
                className="min-h-[48px] text-sm font-semibold text-slate-500 hover:text-slate-800"
              >
                {cfg.buttonLabels.skipPhoto}
              </button>
            </div>
          )}

          {/* Confirm Card */}
          {(voiceState === "Confirming" || (voiceState === "Speaking" && summaryData && followUpStep === "none")) &&
            summaryData &&
            !redFlagAlert && (
              <div className="card-calm animate-fade-slide space-y-5 p-6">
                <div className="text-xs font-bold uppercase tracking-wide text-teal-700">
                  {cfg.prompts.summaryCardTitle}
                </div>
                {recordedAudioUrl && (
                  <div className="rounded-2xl bg-slate-50 p-3">
                    <audio controls src={recordedAudioUrl} className="w-full" />
                  </div>
                )}
                <p className="rounded-2xl bg-slate-50 p-4 text-base font-medium text-slate-900">
                  “{liveTranscript}”
                </p>
                <div className="flex flex-wrap gap-2">
                  {summaryData.symptomTags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-teal-50 px-3.5 py-1.5 text-xs font-bold text-teal-800 ring-1 ring-teal-200"
                    >
                      {localizeTag(tag)}
                    </span>
                  ))}
                  {needsHumanReview && (
                    <span className="rounded-full bg-amber-100 px-3.5 py-1.5 text-xs font-bold text-amber-900">
                      {cfg.prompts.needsHumanReviewBadge}
                    </span>
                  )}
                </div>

                {photoDataUrl && (
                  <img
                    src={photoDataUrl}
                    alt=""
                    className="max-h-44 w-full rounded-2xl object-cover"
                  />
                )}

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => void handleConfirmAndSend()}
                    className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-teal-600 text-base font-bold text-white shadow-md hover:bg-teal-700"
                  >
                    <Send className="h-5 w-5" />
                    {cfg.buttonLabels.confirmAndSend}
                  </button>
                  <button
                    type="button"
                    disabled={reRecordCount >= 3}
                    onClick={handleReRecord}
                    className="min-h-[48px] w-full text-sm font-semibold text-slate-600 hover:text-slate-900 disabled:opacity-40"
                  >
                    {cfg.buttonLabels.reRecord} (
                    {formatLocalizedNumber(Math.max(0, 3 - reRecordCount), language)}/
                    {formatLocalizedNumber(3, language)})
                  </button>
                </div>
              </div>
            )}

          {/* Sent Screen with Live 3-Step Status (Sent -> Seen -> Replied) */}
          {voiceState === "Sent" && !redFlagAlert && (
            <div className="card-calm animate-fade-slide space-y-6 p-6 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-10 w-10" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {cfg.prompts.sentSuccess}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {activeDoctor?.name} · {activeHospital?.name}
                </p>
              </div>

              {/* 3-step live status */}
              <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-3">
                {[
                  { label: cfg.prompts.statusStepSent, active: true },
                  {
                    label: cfg.prompts.statusStepSeen,
                    active: Boolean(submittedLog?.seenAt || submittedLog?.doctorReply),
                  },
                  {
                    label: cfg.prompts.statusStepReplied,
                    active: Boolean(submittedLog?.doctorReply),
                  },
                ].map((step) => (
                  <div
                    key={step.label}
                    className={`rounded-xl py-2.5 text-xs font-bold transition ${
                      step.active
                        ? "bg-teal-600 text-white shadow-xs"
                        : "bg-white text-slate-400"
                    }`}
                  >
                    {step.label}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={resetForNewCheckIn}
                className="min-h-[56px] w-full rounded-2xl bg-slate-900 text-base font-bold text-white hover:bg-slate-800"
              >
                {cfg.buttonLabels.newCheckIn}
              </button>
            </div>
          )}

          {/* Spoken caption fallback */}
          {spokenCaption && voiceState !== "Idle" && (
            <div className="flex items-center gap-2 rounded-2xl bg-teal-50/80 px-4 py-2.5 text-xs font-medium text-teal-950">
              <Volume2 className="h-4 w-4 shrink-0 text-teal-700" />
              <span>{spokenCaption}</span>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: REPLIES (Chat-style thread) */}
      {tab === "replies" && (
        <div className="animate-fade-slide mx-auto max-w-lg space-y-4 px-4 pt-6">
          <h1 className="text-2xl font-bold text-slate-900">
            {cfg.prompts.doctorReplyTitle}
          </h1>

          {replyLogs.length === 0 ? (
            <div className="card-calm p-8 text-center">
              <MessageCircleHeart className="mx-auto h-12 w-12 text-violet-400" />
              <h2 className="mt-3 text-base font-bold text-slate-900">
                {cfg.prompts.noRepliesEmptyTitle}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {cfg.prompts.noRepliesEmptyBody}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {replyLogs.map((log) => {
                const { text, isOriginalOnly } = getLocalizedReplyText(log);
                const isPlaying = playingReplyId === log.id;
                const isHighlighted = highlightReplyId === log.id;

                return (
                  <div key={log.id} className="space-y-2">
                    {/* Patient bubble */}
                    <div className="ml-auto max-w-[85%] space-y-2 rounded-3xl rounded-br-md bg-teal-600 px-4 py-3 text-sm text-white shadow-xs">
                      {log.audioDataUrl && (
                        <audio controls src={log.audioDataUrl} className="h-9 w-full" />
                      )}
                      <div>“{log.localTranscript}”</div>
                    </div>

                    {/* Doctor reply bubble */}
                    <div
                      className={`card-calm mr-auto max-w-[92%] rounded-tl-md p-4 transition ${
                        isHighlighted ? "reply-highlight ring-2 ring-teal-500" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-violet-700">
                          {doctors.find((d) => d.id === log.doctorId)?.name}
                        </span>
                        {isOriginalOnly && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            {cfg.prompts.originalLabel}
                          </span>
                        )}
                      </div>

                      <p className="mt-2 text-base font-medium leading-relaxed text-slate-900">
                        {text}
                      </p>

                      {/* Audio player row with play, waveform, Replay */}
                      <div className="mt-3 flex items-center gap-3 rounded-2xl bg-slate-50 px-3 py-2">
                        <button
                          type="button"
                          onClick={async () => {
                            setPlayingReplyId(log.id);
                            await speakLocalized(text, isOriginalOnly ? "en" : language);
                            setPlayingReplyId(null);
                          }}
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-600 text-white"
                          aria-label={cfg.buttonLabels.play}
                        >
                          <Play className="h-5 w-5" />
                        </button>
                        <div className="flex flex-1 items-center gap-1">
                          {[0.3, 0.7, 0.5, 0.9, 0.6, 0.8, 0.4, 0.7].map((h, idx) => (
                            <span
                              key={idx}
                              className={`w-1.5 rounded-full bg-teal-500 ${isPlaying ? "wave-bar" : ""}`}
                              style={{
                                height: `${Math.round(h * 22)}px`,
                                animationDelay: `${idx * 0.08}s`,
                              }}
                            />
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            setPlayingReplyId(log.id);
                            await speakLocalized(text, isOriginalOnly ? "en" : language);
                            setPlayingReplyId(null);
                          }}
                          className="min-h-[44px] rounded-xl px-3 text-xs font-bold text-teal-700 hover:bg-teal-50"
                        >
                          {cfg.buttonLabels.replay}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SETTINGS */}
      {tab === "settings" && (
        <div className="animate-fade-slide mx-auto max-w-lg space-y-4 px-4 pt-6">
          <h1 className="text-2xl font-bold text-slate-900">{cfg.prompts.settingsTitle}</h1>

          {/* Language Picker (only place language can be changed) */}
          <div className="card-calm space-y-3 p-5">
            <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
              {cfg.prompts.settingsLanguage}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {LANGUAGE_LIST.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    onLanguageChange(l.code);
                  }}
                  className={`min-h-[56px] rounded-2xl border text-sm sm:text-base font-bold transition ${
                    l.code === language
                      ? "border-teal-600 bg-teal-600 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-800"
                  }`}
                >
                  {l.nativeName}
                </button>
              ))}
            </div>
          </div>

          {/* Text Size */}
          <div className="card-calm space-y-3 p-5">
            <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
              {cfg.prompts.settingsTextSize}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "normal", label: cfg.prompts.settingsTextNormal },
                  { id: "large", label: cfg.prompts.settingsTextLarge },
                  { id: "xlarge", label: cfg.prompts.settingsTextXLarge },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTextSize(opt.id)}
                  className={`min-h-[56px] rounded-2xl border text-sm font-bold ${
                    textSize === opt.id
                      ? "border-teal-600 bg-teal-50 text-teal-800"
                      : "border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Voice Speed & Sound */}
          <div className="card-calm space-y-4 p-5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-800">
                {cfg.prompts.settingsVoiceSpeed}
              </span>
              <div className="flex gap-1.5">
                {[0.8, 0.96, 1.15].map((spd, idx) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setVoiceSpeed(spd)}
                    className={`min-h-[44px] rounded-xl px-3 text-xs font-bold ${
                      voiceSpeed === spd
                        ? "bg-teal-600 text-white"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {idx === 0 ? "0.8×" : idx === 1 ? "1.0×" : "1.2×"}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="text-sm font-bold text-slate-800">
                {cfg.prompts.settingsSound}
              </span>
              <button
                type="button"
                onClick={() => setSoundEnabled((s) => !s)}
                className={`min-h-[48px] rounded-2xl px-5 text-sm font-bold ${
                  soundEnabled
                    ? "bg-teal-600 text-white"
                    : "bg-slate-200 text-slate-700"
                }`}
              >
                {soundEnabled ? cfg.prompts.settingsSoundOn : cfg.prompts.settingsSoundOff}
              </button>
            </div>
          </div>

          {/* System Status & Voice Diagnostics */}
          <div className="card-calm space-y-2 p-5 text-xs text-slate-600">
            <div className="font-bold uppercase tracking-wide text-slate-500">
              {cfg.prompts.settingsSystemStatus}
            </div>
            <div>Browser: {platform.browserLabel} {platform.isStandalonePWA ? "· Home-screen PWA" : ""}</div>
            <div>Wispr: {config.wisprConfigured ? "Active" : "Wispr key not set (Browser Speech / Sample fallback)"}</div>
            <div>LLM: {config.llmConfigured ? "Active" : "LLM key not set (Keyword Fallback)"}</div>
            <div>Storage: {config.storageMode === "supabase" ? "Supabase" : "Demo Store"}</div>
          </div>

          {/* Voice & Microphone Diagnostic Tool in Settings */}
          <VoiceDiagnostics language={language} wisprConfigured={config.wisprConfigured} />

          {/* API Key Manager in Settings */}
          <ApiKeyManager config={config} onConfigUpdated={onConfigUpdated} />

          {/* Safety Note */}
          <div className="flex items-start gap-2.5 rounded-2xl bg-slate-100 p-4 text-xs text-slate-600">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <span>{cfg.prompts.safetyDisclaimer}</span>
          </div>

          {/* Log out */}
          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 text-base font-bold text-rose-700 hover:bg-rose-100"
          >
            <LogOut className="h-5 w-5" />
            {cfg.prompts.settingsLogOut}
          </button>
        </div>
      )}

      {/* Case Switcher Bottom Sheet */}
      {apiKeyPromptReason && (
        <ApiKeyPromptModal
          reason={apiKeyPromptReason}
          config={config}
          onConfigUpdated={onConfigUpdated}
          onClose={() => {
            setApiKeyPromptReason(null);
            pendingAudioBase64Ref.current = null;
          }}
          onContinueWithoutKey={() => {
            const dur = pendingDurationRef.current || 1.0;
            setApiKeyPromptReason(null);
            pendingAudioBase64Ref.current = null;
            void processTranscript(`Voice message (${dur.toFixed(1)}s)`, 0.92);
          }}
          onRetryAction={() => {
            const pendingAudio = pendingAudioBase64Ref.current;
            setApiKeyPromptReason(null);
            if (pendingAudio) {
              setVoiceState("Processing");
              void transcribeAudio(pendingAudio, language)
                .then((res) => {
                  pendingAudioBase64Ref.current = null;
                  return processTranscript(res.transcript, res.confidence);
                })
                .catch((err) => {
                  setApiKeyPromptReason(
                    err instanceof Error ? err.message : "Transcription failed"
                  );
                  setVoiceState("Idle");
                });
            } else {
              void startListening();
            }
          }}
        />
      )}

      {/* Case Switcher Bottom Sheet */}
      {caseSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-xs"
          onClick={() => setCaseSheetOpen(false)}
        >
          <div
            className="animate-fade-slide w-full max-w-lg rounded-t-3xl bg-[#FFFEF5] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {cfg.prompts.switchCaseTitle}
              </h2>
              <button
                type="button"
                onClick={() => setCaseSheetOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2.5">
              {cases.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedCaseId(c.id);
                    setCaseSheetOpen(false);
                  }}
                  className={`flex min-h-[64px] w-full items-center justify-between rounded-2xl border p-4 text-left ${
                    c.id === activeCase?.id
                      ? "border-teal-600 bg-teal-50"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold text-teal-700">
                      {cfg.prompts.caseTypeLabels[c.type]} · {cfg.prompts.pinLabel}{" "}
                      {formatLocalizedNumber(Number(c.pinCode), language)}
                    </div>
                    <div className="mt-0.5 text-base font-bold text-slate-900">
                      {getCaseDisplayTitle(c)}
                    </div>
                  </div>
                  {c.id === activeCase?.id && <Check className="h-5 w-5 text-teal-600" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Tab Bar (Check-in, Replies, Settings) */}
      <nav
        aria-label="Patient navigation"
        className="safe-bottom-nav fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200/80 bg-[#FFFEF5]/95 backdrop-blur-safari"
      >
        <div className="mx-auto grid max-w-lg grid-cols-3">
          {(
            [
              { id: "checkin", label: cfg.prompts.tabCheckIn, Icon: Mic },
              {
                id: "replies",
                label: cfg.prompts.tabReplies,
                Icon: MessageCircleHeart,
                badge: replyLogs.length,
              },
              { id: "settings", label: cfg.prompts.tabSettings, Icon: SettingsIcon },
            ] as const
          ).map(({ id, label, Icon, ...rest }) => {
            const active = tab === id;
            const badge = "badge" in rest ? rest.badge : 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`relative flex min-h-[64px] flex-col items-center justify-center gap-1 text-xs font-bold transition ${
                  active ? "text-teal-700" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{label}</span>
                {badge > 0 && (
                  <span className="absolute right-6 top-2 rounded-full bg-violet-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {formatLocalizedNumber(badge, language)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
