import express from "express";
import fs from "node:fs";
import path from "node:path";
import { detectRedFlagKeywords, DOCTOR_REPLY_TEMPLATES } from "../shared/languages.js";
import type { LanguageCode, SSEEventPayload, SummarizeRequest } from "../shared/types.js";
import { getConfigStatus, setRuntimeKeys, store } from "./store.js";
import { summarizeSymptoms, translateDoctorReply } from "./summarize.js";
import { transcribeWithWispr } from "./transcribe.js";

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "15mb" }));

// Disable x-powered-by and set safe cookie helper / header controls
app.disable("x-powered-by");

const sseClients = new Set<express.Response>();

function broadcastSSE(payload: SSEEventPayload): void {
  const serialized = `data: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    client.write(serialized);
  }
}

app.get("/api/health", (_req, res) => {
  res.cookie("vaani_session", "demo_guest", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  res.json({ ok: true, config: getConfigStatus() });
});

app.get("/api/config", (_req, res) => {
  res.json(getConfigStatus());
});

app.post("/api/config/keys", (req, res) => {
  const body = req.body as {
    wisprApiKey?: string;
    llmApiKey?: string;
    clearWispr?: boolean;
    clearLlm?: boolean;
  };
  const status = setRuntimeKeys({
    wisprApiKey: body?.wisprApiKey,
    llmApiKey: body?.llmApiKey,
    clearWispr: body?.clearWispr,
    clearLlm: body?.clearLlm,
  });
  res.json(status);
});

app.get("/api/snapshot", async (_req, res) => {
  const snapshot = await store.getSnapshot();
  res.json(snapshot);
});

app.get("/api/events", async (_req, res) => {
  // Set SSE headers preventing proxy buffering or compression on Safari/iOS
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  sseClients.add(res);

  const snapshot = await store.getSnapshot();
  const initial: SSEEventPayload = { type: "snapshot", data: snapshot };
  res.write(`data: ${JSON.stringify(initial)}\n\n`);

  // Heartbeat every 15 seconds so mobile Safari / proxy does not drop connection
  const heartbeat = setInterval(() => {
    res.write(": ping\n\n");
  }, 15000);

  res.on("close", () => {
    clearInterval(heartbeat);
    sseClients.delete(res);
  });
});

app.post("/api/transcribe", async (req, res) => {
  const { audioBase64, language } = req.body as {
    audioBase64?: string;
    language?: LanguageCode;
  };
  const result = await transcribeWithWispr({
    audioBase64: audioBase64 ?? "",
    language: language ?? "mr",
  });
  if ("error" in result) {
    res.status(result.status).json(result);
    return;
  }
  res.json(result);
});

app.post("/api/summarize", async (req, res) => {
  const body = req.body as SummarizeRequest;
  if (!body || !body.transcript?.trim()) {
    res.status(400).json({ error: "Transcript is required" });
    return;
  }
  const result = await summarizeSymptoms(body);
  res.json(result);
});

app.post("/api/logs", async (req, res) => {
  const body = req.body as {
    caseId?: string;
    patientId?: string;
    doctorId?: string;
    hospitalId?: string;
    pinCode?: string;
    language?: LanguageCode;
    localTranscript?: string;
    englishSummary?: string;
    symptomTags?: string[];
    confidence?: number;
    isRedFlag?: boolean;
    redFlagReason?: string;
    needsHumanReview?: boolean;
    followUpAnswers?: { feverAbove100?: boolean | null; breathingTrouble?: boolean | null };
    audioDataUrl?: string;
    photoDataUrl?: string;
  };

  const transcript = body.localTranscript?.trim();
  if (!transcript) {
    res.status(400).json({ error: "localTranscript is required" });
    return;
  }

  const language: LanguageCode = body.language ?? "mr";
  const keywordRedFlag = detectRedFlagKeywords(transcript, language);
  const isRedFlag = Boolean(body.isRedFlag) || Boolean(keywordRedFlag);

  const { log, outbreaks } = await store.addLog({
    caseId: body.caseId ?? "case-1",
    patientId: body.patientId ?? "pat-1",
    doctorId: body.doctorId ?? "doc-1",
    hospitalId: body.hospitalId ?? "hosp-1",
    pinCode: body.pinCode ?? "411038",
    language,
    localTranscript: transcript,
    englishSummary: body.englishSummary?.trim() || transcript,
    symptomTags: Array.isArray(body.symptomTags) ? body.symptomTags : ["general symptom"],
    confidence: typeof body.confidence === "number" ? body.confidence : 0.85,
    isRedFlag,
    redFlagReason: body.redFlagReason ?? keywordRedFlag ?? undefined,
    needsHumanReview: Boolean(body.needsHumanReview),
    followUpAnswers: body.followUpAnswers ?? {},
    audioDataUrl: body.audioDataUrl,
    photoDataUrl: body.photoDataUrl,
  });

  broadcastSSE({ type: "log_created", data: log, outbreaks });
  res.status(201).json({ log, outbreaks });
});

app.post("/api/logs/:id/seen", async (req, res) => {
  const updated = await store.markLogSeen(req.params.id);
  if (!updated) {
    res.status(404).json({ error: "Log not found" });
    return;
  }
  broadcastSSE({ type: "log_updated", data: updated.log, outbreaks: updated.outbreaks });
  res.json(updated);
});

app.post("/api/logs/:id/reply", async (req, res) => {
  const { reply, templateId, patientLanguage } = req.body as {
    reply?: string;
    templateId?: string;
    patientLanguage?: LanguageCode;
  };
  if (!reply?.trim()) {
    res.status(400).json({ error: "reply text is required" });
    return;
  }

  const trimmed = reply.trim();
  const matchedTemplate = templateId
    ? DOCTOR_REPLY_TEMPLATES.find((t) => t.id === templateId)
    : DOCTOR_REPLY_TEMPLATES.find((t) => t.en === trimmed);

  let localized: Partial<Record<LanguageCode, string>> | undefined;
  let isTranslated = false;

  if (matchedTemplate) {
    localized = {
      en: matchedTemplate.en,
      mr: matchedTemplate.mr,
      hi: matchedTemplate.hi,
      gu: matchedTemplate.gu,
    };
    isTranslated = true;
  } else if (patientLanguage) {
    const tr = await translateDoctorReply(trimmed, patientLanguage);
    if (tr.isTranslated) {
      localized = { [patientLanguage]: tr.translatedText };
      isTranslated = true;
    }
  }

  const updated = await store.addDoctorReply(req.params.id, trimmed, {
    localized,
    isTranslated,
  });
  if (!updated) {
    res.status(404).json({ error: "Log not found" });
    return;
  }

  broadcastSSE({ type: "log_updated", data: updated.log, outbreaks: updated.outbreaks });
  res.json(updated);
});

const distDir = path.resolve(process.cwd(), "dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, "index.html"));
  });
}

app.listen(PORT, "0.0.0.0", () => {
  const cfg = getConfigStatus();
  console.log(
    `VaaniCare server listening on http://localhost:${PORT} (storage=${cfg.storageMode}, wispr=${cfg.wisprConfigured}, llm=${cfg.llmConfigured})`
  );
});
