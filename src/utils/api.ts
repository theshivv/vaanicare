import type {
  AppConfigStatus,
  FollowUpAnswers,
  LanguageCode,
  OutbreakAlert,
  SSEEventPayload,
  SummarizeRequest,
  SummarizeResponse,
  SymptomLog,
  TranscribeResponse,
  WorkspaceSnapshot,
} from "../../shared/types.js";

export interface CreateLogPayload {
  caseId: string;
  patientId: string;
  doctorId: string;
  hospitalId: string;
  pinCode: string;
  language: LanguageCode;
  localTranscript: string;
  englishSummary: string;
  symptomTags: string[];
  confidence: number;
  isRedFlag: boolean;
  redFlagReason?: string;
  needsHumanReview: boolean;
  followUpAnswers: FollowUpAnswers;
  audioDataUrl?: string;
  photoDataUrl?: string;
}

export async function saveApiKeys(payload: {
  wisprApiKey?: string;
  llmApiKey?: string;
  clearWispr?: boolean;
  clearLlm?: boolean;
}): Promise<AppConfigStatus> {
  const res = await fetch("/api/config/keys", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to save API keys");
  return (await res.json()) as AppConfigStatus;
}

export async function fetchSnapshot(): Promise<WorkspaceSnapshot> {
  const res = await fetch("/api/snapshot");
  if (!res.ok) throw new Error("Failed to load workspace snapshot");
  return (await res.json()) as WorkspaceSnapshot;
}

export async function transcribeAudio(
  audioBase64: string,
  language: LanguageCode
): Promise<TranscribeResponse> {
  const res = await fetch("/api/transcribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ audioBase64, language }),
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || "Transcription failed");
  }
  return (await res.json()) as TranscribeResponse;
}

export async function summarizeTranscript(
  payload: SummarizeRequest
): Promise<SummarizeResponse> {
  const res = await fetch("/api/summarize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Summarization failed");
  return (await res.json()) as SummarizeResponse;
}

export async function createSymptomLog(
  payload: CreateLogPayload
): Promise<{ log: SymptomLog; outbreaks: OutbreakAlert[] }> {
  const res = await fetch("/api/logs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to save symptom log");
  return (await res.json()) as { log: SymptomLog; outbreaks: OutbreakAlert[] };
}

export async function markLogSeen(
  logId: string
): Promise<{ log: SymptomLog; outbreaks: OutbreakAlert[] }> {
  const res = await fetch(`/api/logs/${encodeURIComponent(logId)}/seen`, {
    method: "POST",
  });
  if (!res.ok) throw new Error("Failed to mark log seen");
  return (await res.json()) as { log: SymptomLog; outbreaks: OutbreakAlert[] };
}

export async function sendDoctorReply(
  logId: string,
  reply: string,
  options?: { templateId?: string; patientLanguage?: LanguageCode }
): Promise<{ log: SymptomLog; outbreaks: OutbreakAlert[] }> {
  const res = await fetch(`/api/logs/${encodeURIComponent(logId)}/reply`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      reply,
      templateId: options?.templateId,
      patientLanguage: options?.patientLanguage,
    }),
  });
  if (!res.ok) throw new Error("Failed to send reply");
  return (await res.json()) as { log: SymptomLog; outbreaks: OutbreakAlert[] };
}

export function subscribeEvents(
  onEvent: (event: SSEEventPayload) => void,
  onStatus?: (connected: boolean) => void
): () => void {
  let es: EventSource | null = null;
  let isClosed = false;
  let retryTimer: number | null = null;

  function connect() {
    if (isClosed) return;
    if (es) {
      try {
        es.close();
      } catch {
        // ignore
      }
    }

    try {
      es = new EventSource("/api/events");
      es.onopen = () => onStatus?.(true);
      es.onerror = () => {
        onStatus?.(false);
        // EventSource will auto-retry, but if connection is severed during sleep, refresh it
        if (!isClosed && !retryTimer) {
          retryTimer = window.setTimeout(() => {
            retryTimer = null;
            connect();
          }, 4000);
        }
      };
      es.onmessage = (msg) => {
        try {
          const parsed = JSON.parse(msg.data) as SSEEventPayload;
          onEvent(parsed);
        } catch {
          // ignore ping or malformed
        }
      };
    } catch {
      onStatus?.(false);
    }
  }

  connect();

  // Safari/iOS sleeps background tabs: reconnect on visibilitychange when tab resumes
  const onVisibilityChange = () => {
    if (document.visibilityState === "visible") {
      connect();
    }
  };
  document.addEventListener("visibilitychange", onVisibilityChange);

  return () => {
    isClosed = true;
    if (retryTimer) clearTimeout(retryTimer);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    if (es) {
      try {
        es.close();
      } catch {
        // ignore
      }
      es = null;
    }
  };
}
