import { LANGUAGES } from "../shared/languages.js";
import type { LanguageCode, TranscribeResponse } from "../shared/types.js";
import { getConfigStatus } from "./store.js";

export interface TranscribeError {
  status: number;
  error: string;
  keyMissing?: boolean;
}

export async function transcribeWithWispr(params: {
  audioBase64: string;
  language: LanguageCode;
}): Promise<TranscribeResponse | TranscribeError> {
  const { wisprConfigured } = getConfigStatus();
  const apiKey = process.env.WISPR_API_KEY?.trim();

  if (!wisprConfigured || !apiKey) {
    return {
      status: 503,
      error: "Wispr key not set",
      keyMissing: true,
    };
  }

  if (!params.audioBase64 || params.audioBase64.length < 64) {
    return {
      status: 400,
      error: "Empty or invalid 16kHz mono PCM WAV audio payload",
    };
  }

  const langConfig = LANGUAGES[params.language] ?? LANGUAGES.mr;

  try {
    const response = await fetch("https://platform-api.wisprflow.ai/api/v1/dash/api", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        audio: params.audioBase64,
        language: [langConfig.code, "en"],
        context: {
          app: { type: "other" },
          dictionary_context: langConfig.dictionaryTerms,
          textbox_contents: {
            before_text: "",
            selected_text: "",
            after_text: "",
          },
        },
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      return {
        status: response.status,
        error: `Wispr Flow API error (${response.status}): ${detail.slice(0, 180)}`,
      };
    }

    const data = (await response.json()) as {
      text?: string;
      transcript?: string;
      confidence?: number;
    };

    const transcript = (data.text ?? data.transcript ?? "").trim();
    return {
      transcript,
      confidence: typeof data.confidence === "number" ? data.confidence : transcript ? 0.92 : 0.4,
      mode: "wispr",
    };
  } catch (err) {
    return {
      status: 502,
      error: err instanceof Error ? err.message : "Failed to reach Wispr Flow API",
    };
  }
}
