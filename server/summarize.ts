import { detectRedFlagKeywords, LANGUAGES } from "../shared/languages.js";
import type { SummarizeRequest, SummarizeResponse } from "../shared/types.js";
import { getEffectiveLlmKey } from "./store.js";

interface KeywordRule {
  tag: string;
  label: string;
  patterns: string[];
  photoTrigger?: boolean;
}

const KEYWORD_RULES: KeywordRule[] = [
  {
    tag: "fever",
    label: "fever / elevated temperature",
    patterns: [
      "fever",
      "temperature",
      "temp",
      "100",
      "101",
      "102",
      "103",
      "ताप",
      "तापा",
      "बुखार",
      "ताउ",
      "તાવ",
      "ગરમ",
    ],
  },
  {
    tag: "cough",
    label: "cough / cold",
    patterns: ["cough", "cold", "throat", "sneeze", "खोकला", "खांसी", "खाँसी", "सर्दी", "गला", "ઉધરસ", "શરદી"],
  },
  {
    tag: "breathing trouble",
    label: "breathing difficulty",
    patterns: [
      "breath",
      "breathing",
      "inhaler",
      "nebulizer",
      "oxygen",
      "दम",
      "श्वास",
      "सांस",
      "શ્વાસ",
    ],
  },
  {
    tag: "swelling",
    label: "localized swelling",
    patterns: ["swelling", "swollen", "सूज", "सूजन", "સોજો"],
    photoTrigger: true,
  },
  {
    tag: "stitches",
    label: "surgical stitches concern",
    patterns: ["stitch", "stitches", "suture", "टाके", "टांके", "ટાંકા"],
    photoTrigger: true,
  },
  {
    tag: "rash",
    label: "skin rash",
    patterns: ["rash", "itching", "itchy", "पुरळ", "दाने", "खुजली", "ફોલ્લી", "ખંજવાળ"],
    photoTrigger: true,
  },
  {
    tag: "wound",
    label: "wound / dressing concern",
    patterns: ["wound", "dressing", "discharge", "pus", "जखम", "घाव", "ઘા"],
    photoTrigger: true,
  },
  {
    tag: "pain",
    label: "pain / body ache",
    patterns: [
      "pain",
      "ache",
      "hurt",
      "hurts",
      "sore",
      "headache",
      "stomach",
      "backache",
      "दुखतंय",
      "दुखत",
      "वेदना",
      "अंगदुखी",
      "दर्द",
      "सिरदर्द",
      "पेट",
      "દુખે",
      "દુખાવો",
    ],
  },
  {
    tag: "dizziness",
    label: "dizziness / fatigue",
    patterns: ["dizzy", "dizziness", "fatigue", "weak", "चक्कर", "थकान", "થાક", "ચક્કર"],
  },
  {
    tag: "nausea",
    label: "nausea / vomiting",
    patterns: ["nausea", "vomit", "vomiting", "मळमळ", "उल्टी", "ઉલટી"],
  },
  {
    tag: "BP",
    label: "blood pressure reading mentioned",
    patterns: ["bp", "blood pressure", "120", "130", "140", "150", "बीपी"],
  },
  {
    tag: "sugar",
    label: "blood sugar reading mentioned",
    patterns: ["sugar", "glucose", "शुगर", "साखर"],
  },
];

function summarizeWithFallback(req: SummarizeRequest): SummarizeResponse {
  const text = req.transcript.trim();
  const normalized = text.toLowerCase();
  const langName = LANGUAGES[req.language]?.name ?? "Local";

  const redFlagReason = detectRedFlagKeywords(text, req.language);
  const matchedTags: string[] = [];
  const descriptions: string[] = [];
  let needsPhotoOffer = false;

  if (redFlagReason) {
    if (redFlagReason.toLowerCase().includes("chest")) matchedTags.push("chest pain");
    if (redFlagReason.toLowerCase().includes("breath")) {
      matchedTags.push("severe breathlessness");
    }
    if (redFlagReason.toLowerCase().includes("bleeding")) {
      matchedTags.push("heavy bleeding");
    }
  }

  for (const rule of KEYWORD_RULES) {
    if (rule.patterns.some((p) => normalized.includes(p.toLowerCase()))) {
      if (!matchedTags.includes(rule.tag)) {
        matchedTags.push(rule.tag);
        descriptions.push(rule.label);
      }
      if (rule.photoTrigger) needsPhotoOffer = true;
    }
  }

  if (req.followUpAnswers?.feverAbove100 === true && !matchedTags.includes("fever")) {
    matchedTags.push("fever");
    descriptions.push("fever > 100°F confirmed");
  }
  if (
    req.followUpAnswers?.breathingTrouble === true &&
    !matchedTags.includes("breathing trouble")
  ) {
    matchedTags.push("breathing trouble");
    descriptions.push("breathing difficulty confirmed");
  }

  const wordCount = text.split(/\s+/).filter(Boolean).length;
  let confidence = 0.88;
  if (wordCount <= 2 && matchedTags.length === 0) {
    confidence = 0.6;
  } else if (matchedTags.length === 0) {
    confidence = 0.8;
  } else if (wordCount >= 4) {
    confidence = 0.91;
  }

  const casePrefix = req.caseTitle ? `${req.caseTitle}: ` : "";
  let englishSummary: string;

  if (redFlagReason) {
    englishSummary = `URGENT TRIAGE (${casePrefix}${langName}): ${redFlagReason}. Immediate medical evaluation advised. Patient statement recorded for doctor review.`;
  } else if (descriptions.length > 0) {
    const followUpNotes: string[] = [];
    if (req.followUpAnswers?.feverAbove100 === false) followUpNotes.push("denies fever >100°F");
    if (req.followUpAnswers?.breathingTrouble === false) {
      followUpNotes.push("denies breathing trouble");
    }
    const suffix = followUpNotes.length ? ` (${followUpNotes.join(", ")})` : "";
    englishSummary = `${casePrefix}Patient (${langName}) reports ${descriptions.join(", ")}${suffix}.`;
  } else {
    englishSummary = `${casePrefix}Patient (${langName}) shared symptom update requiring clinician review ("${text.slice(0, 120)}").`;
  }

  return {
    englishSummary,
    symptomTags: matchedTags.length > 0 ? matchedTags : ["general symptom"],
    confidence,
    isRedFlag: Boolean(redFlagReason),
    redFlagReason: redFlagReason ?? undefined,
    needsPhotoOffer,
    mode: "fallback",
  };
}

export async function summarizeSymptoms(
  req: SummarizeRequest
): Promise<SummarizeResponse> {
  const deterministicRedFlag = detectRedFlagKeywords(req.transcript, req.language);
  const apiKey = getEffectiveLlmKey();

  if (!apiKey) {
    return summarizeWithFallback(req);
  }

  const systemPrompt = `You are a medical triage intake summarizer (NEVER diagnose or give medical advice).
Convert the patient's local-language/code-mixed symptom transcript into strict JSON:
{
  "englishSummary": "concise clinical English triage summary (1-2 sentences, no diagnosis)",
  "symptomTags": ["short lowercase tags like fever, cough, swelling, stitches, rash, pain"],
  "confidence": 0.0 to 1.0,
  "isRedFlag": boolean (true ONLY for chest pain, severe breathlessness, or heavy bleeding),
  "redFlagReason": "short reason or null",
  "needsPhotoOffer": boolean (true if swelling, rash, stitches, or wound is mentioned)
}`;

  const userPrompt = `Language: ${req.language}
Case: ${req.caseTitle ?? req.caseType ?? "General"}
Follow-up answers: ${JSON.stringify(req.followUpAnswers ?? {})}
Transcript: "${req.transcript}"`;

  try {
    let rawJsonText = "";

    if (apiKey.startsWith("AIza")) {
      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
          }),
        }
      );
      if (geminiRes.ok) {
        const gData = (await geminiRes.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        rawJsonText = gData.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      }
    } else {
      const openaiRes = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.1,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      });
      if (openaiRes.ok) {
        const oData = (await openaiRes.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        rawJsonText = oData.choices?.[0]?.message?.content ?? "";
      }
    }

    if (rawJsonText) {
      const parsed = JSON.parse(rawJsonText) as Partial<SummarizeResponse>;
      const fallback = summarizeWithFallback(req);
      const isRedFlag = Boolean(deterministicRedFlag) || Boolean(parsed.isRedFlag);
      return {
        englishSummary: parsed.englishSummary || fallback.englishSummary,
        symptomTags:
          Array.isArray(parsed.symptomTags) && parsed.symptomTags.length > 0
            ? parsed.symptomTags
            : fallback.symptomTags,
        confidence:
          typeof parsed.confidence === "number" ? parsed.confidence : fallback.confidence,
        isRedFlag,
        redFlagReason:
          deterministicRedFlag ?? parsed.redFlagReason ?? fallback.redFlagReason,
        needsPhotoOffer: Boolean(parsed.needsPhotoOffer) || fallback.needsPhotoOffer,
        mode: "llm",
      };
    }
  } catch {
    // Fall back gracefully without crashing
  }

  return summarizeWithFallback(req);
}

export async function translateDoctorReply(
  replyText: string,
  targetLanguage: "en" | "mr" | "hi" | "gu"
): Promise<{ translatedText: string; isTranslated: boolean }> {
  if (targetLanguage === "en") {
    return { translatedText: replyText, isTranslated: true };
  }
  const apiKey = getEffectiveLlmKey();
  if (!apiKey) {
    return { translatedText: replyText, isTranslated: false };
  }

  const langName = LANGUAGES[targetLanguage]?.name ?? "Marathi";
  const prompt = `Translate this doctor's triage message into warm, clear ${langName} for a patient. Return ONLY the translated text without quotes or commentary:\n\n${replyText}`;

  try {
    if (apiKey.startsWith("AIza")) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.1 },
          }),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return { translatedText: text, isTranslated: true };
      }
    } else {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.1,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) return { translatedText: text, isTranslated: true };
      }
    }
  } catch {
    // Fall back gracefully
  }

  return { translatedText: replyText, isTranslated: false };
}
