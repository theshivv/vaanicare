import type {
  AppConfigStatus,
  Doctor,
  Hospital,
  OutbreakAlert,
  Patient,
  PatientCase,
  SymptomLog,
  WorkspaceSnapshot,
} from "../shared/types.js";

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600 * 1000).toISOString();

const SEED_HOSPITALS: Hospital[] = [
  {
    id: "hosp-1",
    name: "Sahyadri Community Hospital",
    city: "Pune",
    pinCode: "411038",
  },
  {
    id: "hosp-2",
    name: "Nanavati Care Center",
    city: "Mumbai",
    pinCode: "400001",
  },
];

const SEED_DOCTORS: Doctor[] = [
  {
    id: "doc-1",
    name: "Dr. Nilashree Rajput",
    email: "nilashree@vaanicare.demo",
    specialty: "General Surgery & Post-Op",
    hospitalId: "hosp-1",
  },
  {
    id: "doc-2",
    name: "Dr. Arjun Mehta",
    email: "arjun@vaanicare.demo",
    specialty: "Internal Medicine",
    hospitalId: "hosp-2",
  },
];

const SEED_PATIENTS: Patient[] = [
  {
    id: "pat-1",
    name: "Shivam Pawar",
    age: 54,
    phone: "9876543210",
    preferredLanguage: "mr",
    pinCode: "411038",
    phoneMask: "+91 •••• ••3210",
  },
  {
    id: "pat-2",
    name: "Rajesh Sharma",
    age: 41,
    phone: "9876547842",
    preferredLanguage: "hi",
    pinCode: "411038",
    phoneMask: "+91 •••• ••7842",
  },
  {
    id: "pat-3",
    name: "Meena Patel",
    age: 62,
    phone: "9876549104",
    preferredLanguage: "gu",
    pinCode: "400001",
    phoneMask: "+91 •••• ••9104",
  },
];

const SEED_CASES: PatientCase[] = [
  {
    id: "case-1",
    patientId: "pat-1",
    doctorId: "doc-1",
    hospitalId: "hosp-1",
    type: "post_op",
    title: "Knee Replacement · Day 5",
    operationName: "Total Knee Replacement",
    recoveryDay: 5,
    pinCode: "411038",
  },
  {
    id: "case-2",
    patientId: "pat-2",
    doctorId: "doc-2",
    hospitalId: "hosp-1",
    type: "disease",
    title: "Viral Fever & Respiratory Monitoring",
    conditionName: "Acute Febrile Illness",
    pinCode: "411038",
  },
  {
    id: "case-3",
    patientId: "pat-3",
    doctorId: "doc-2",
    hospitalId: "hosp-2",
    type: "daily_checkin",
    title: "Cardiac Post-Discharge Daily Check-in",
    conditionName: "Hypertension & Recovery",
    pinCode: "400001",
  },
  {
    id: "case-4",
    patientId: "pat-2",
    doctorId: "doc-1",
    hospitalId: "hosp-1",
    type: "post_op",
    title: "Appendectomy · Day 3",
    operationName: "Laparoscopic Appendectomy",
    recoveryDay: 3,
    pinCode: "411038",
  },
];

const SEED_LOGS: SymptomLog[] = [
  {
    id: "log-1",
    caseId: "case-3",
    patientId: "pat-3",
    doctorId: "doc-2",
    hospitalId: "hosp-2",
    pinCode: "400001",
    language: "gu",
    localTranscript: "અત્યારે અચાનક છાતીમાં દુખાવો થાય છે અને શ્વાસ નથી લેવાતો.",
    englishSummary:
      "URGENT: Patient reports sudden onset chest pain and severe difficulty breathing.",
    symptomTags: ["chest pain", "severe breathlessness"],
    confidence: 0.94,
    isRedFlag: true,
    redFlagReason: "Severe chest pain and breathlessness reported",
    needsHumanReview: false,
    followUpAnswers: { feverAbove100: false, breathingTrouble: true },
    status: "red_flag",
    createdAt: hoursAgo(1),
  },
  {
    id: "log-2",
    caseId: "case-1",
    patientId: "pat-1",
    doctorId: "doc-1",
    hospitalId: "hosp-1",
    pinCode: "411038",
    language: "mr",
    localTranscript:
      "कालपासून गुडघ्याच्या stitches जवळ सूज आहे आणि १०१ fever जाणवतोय.",
    englishSummary:
      "Post-op Day 5 (Knee Replacement): Patient reports swelling near surgical stitches and fever around 101°F since yesterday.",
    symptomTags: ["swelling", "stitches", "fever"],
    confidence: 0.91,
    isRedFlag: false,
    needsHumanReview: false,
    followUpAnswers: { feverAbove100: true, breathingTrouble: false },
    status: "pending",
    createdAt: hoursAgo(3),
  },
  {
    id: "log-3",
    caseId: "case-2",
    patientId: "pat-2",
    doctorId: "doc-2",
    hospitalId: "hosp-1",
    pinCode: "411038",
    language: "hi",
    localTranscript:
      "दो दिन से तेज बुखार और सूखी खांसी है, आज थोड़ा दम फूल रहा है।",
    englishSummary:
      "Patient reports high fever and dry cough for 2 days with mild breathlessness today.",
    symptomTags: ["fever", "cough", "breathing trouble"],
    confidence: 0.89,
    isRedFlag: false,
    needsHumanReview: false,
    followUpAnswers: { feverAbove100: true, breathingTrouble: true },
    status: "pending",
    createdAt: hoursAgo(8),
  },
  {
    id: "log-4",
    caseId: "case-4",
    patientId: "pat-2",
    doctorId: "doc-1",
    hospitalId: "hosp-1",
    pinCode: "411038",
    language: "hi",
    localTranscript:
      "रात से 100.8 temperature है और खांसी के कारण टांकों पर हल्का खिंचाव महसूस हो रहा है।",
    englishSummary:
      "Post-op Day 3 (Appendectomy): Patient reports 100.8°F fever since last night and mild pulling pain near stitches while coughing.",
    symptomTags: ["fever", "cough", "stitches", "pain"],
    confidence: 0.88,
    isRedFlag: false,
    needsHumanReview: false,
    followUpAnswers: { feverAbove100: true, breathingTrouble: false },
    status: "pending",
    createdAt: hoursAgo(16),
  },
  {
    id: "log-5",
    caseId: "case-1",
    patientId: "pat-1",
    doctorId: "doc-1",
    hospitalId: "hosp-1",
    pinCode: "411038",
    language: "mr",
    localTranscript:
      "आज सकाळी चालताना गुडघ्यात थोडं दुखतंय, पण जखम कोरडी आहे.",
    englishSummary:
      "Post-op Day 5: Mild knee pain while walking this morning; surgical wound appears dry.",
    symptomTags: ["pain", "wound"],
    confidence: 0.9,
    isRedFlag: false,
    needsHumanReview: false,
    followUpAnswers: { feverAbove100: false, breathingTrouble: false },
    status: "replied",
    seenAt: hoursAgo(21),
    doctorReply:
      "Continue prescribed pain relief after meals and keep the dressing dry. Elevate your leg while resting.",
    doctorReplyLocalized: {
      mr: "जेवणानंतर ठरलेली औषधे सुरू ठेवा आणि पट्टी कोरडी ठेवा. आराम करताना पाय उंच ठेवा.",
      hi: "भोजन के बाद निर्धारित दर्द की दवा जारी रखें और पट्टी सूखी रखें। आराम करते समय पैर ऊंचा रखें।",
      gu: "જમ્યા પછી નિર્ધારિત દવા ચાલુ રાખો અને પટ્ટી સૂકી રાખો. આરામ કરતી વખતે પગ ઊંચો રાખો.",
    },
    doctorReplyIsTranslated: true,
    doctorReplyAt: hoursAgo(20),
    createdAt: hoursAgo(24),
  },
  {
    id: "log-6",
    caseId: "case-3",
    patientId: "pat-3",
    doctorId: "doc-2",
    hospitalId: "hosp-2",
    pinCode: "400001",
    language: "gu",
    localTranscript: "સવારે BP ચેક કર્યું, 128/82 હતું અને થોડો થાક લાગે છે.",
    englishSummary:
      "Daily Check-in: Morning BP reading 128/82; patient reports mild fatigue.",
    symptomTags: ["BP", "fatigue"],
    confidence: 0.87,
    isRedFlag: false,
    needsHumanReview: false,
    followUpAnswers: { feverAbove100: false, breathingTrouble: false },
    status: "replied",
    seenAt: hoursAgo(29),
    doctorReply:
      "Your BP reading is stable. Stay hydrated and continue your morning medication schedule.",
    doctorReplyLocalized: {
      gu: "તમારું બીપી સામાન્ય છે. પૂરતું પાણી પીઓ અને સવારની દવાઓ નિયમિત ચાલુ રાખો.",
      mr: "तुमचा रक्तदाब स्थिर आहे. भरपूर पाणी प्या आणि सकाळची औषधे नियमित घ्या.",
      hi: "आपका बीपी सामान्य है। पर्याप्त पानी पिएं और सुबह की दवाइयां नियमित रूप से लें।",
    },
    doctorReplyIsTranslated: true,
    doctorReplyAt: hoursAgo(28),
    createdAt: hoursAgo(30),
  },
];

const OUTBREAK_TAGS = new Set([
  "fever",
  "cough",
  "breathing",
  "breathing trouble",
  "respiratory",
  "severe breathlessness",
]);

function isPlaceholder(val: string | undefined): boolean {
  if (!val) return true;
  const trimmed = val.trim();
  return (
    !trimmed ||
    trimmed.startsWith("your_") ||
    trimmed.includes("your-project-ref")
  );
}

const runtimeKeys: { wispr: string; llm: string } = {
  wispr: "",
  llm: "",
};

export function setRuntimeKeys(opts: {
  wisprApiKey?: string;
  llmApiKey?: string;
  clearWispr?: boolean;
  clearLlm?: boolean;
}): AppConfigStatus {
  if (opts.clearWispr) runtimeKeys.wispr = "";
  else if (typeof opts.wisprApiKey === "string" && opts.wisprApiKey.trim()) {
    runtimeKeys.wispr = opts.wisprApiKey.trim();
  }

  if (opts.clearLlm) runtimeKeys.llm = "";
  else if (typeof opts.llmApiKey === "string" && opts.llmApiKey.trim()) {
    runtimeKeys.llm = opts.llmApiKey.trim();
  }

  return getConfigStatus();
}

export function getEffectiveWisprKey(): string | undefined {
  if (runtimeKeys.wispr) return runtimeKeys.wispr;
  const envKey = process.env.WISPR_API_KEY?.trim();
  return !isPlaceholder(envKey) ? envKey : undefined;
}

export function getEffectiveLlmKey(): string | undefined {
  if (runtimeKeys.llm) return runtimeKeys.llm;
  const envKey = process.env.LLM_API_KEY?.trim();
  return !isPlaceholder(envKey) ? envKey : undefined;
}

export function getConfigStatus(): AppConfigStatus {
  const wisprConfigured = Boolean(getEffectiveWisprKey());
  const llmConfigured = Boolean(getEffectiveLlmKey());
  const supabaseConfigured =
    !isPlaceholder(process.env.SUPABASE_URL) &&
    !isPlaceholder(process.env.SUPABASE_ANON_KEY);

  return {
    wisprConfigured,
    llmConfigured,
    supabaseConfigured,
    storageMode: supabaseConfigured ? "supabase" : "memory",
  };
}

export function computeOutbreaks(logs: SymptomLog[]): OutbreakAlert[] {
  const cutoffMs = Date.now() - 48 * 3600 * 1000;
  const byPin = new Map<
    string,
    { count: number; symptoms: Set<string>; latestAt: string }
  >();

  for (const log of logs) {
    const createdMs = new Date(log.createdAt).getTime();
    if (Number.isNaN(createdMs) || createdMs < cutoffMs) continue;

    const hasFeverOrResp =
      log.followUpAnswers?.feverAbove100 === true ||
      log.followUpAnswers?.breathingTrouble === true ||
      log.symptomTags.some((tag) => OUTBREAK_TAGS.has(tag.toLowerCase()));

    if (!hasFeverOrResp) continue;

    const existing = byPin.get(log.pinCode) ?? {
      count: 0,
      symptoms: new Set<string>(),
      latestAt: log.createdAt,
    };
    existing.count += 1;
    for (const tag of log.symptomTags) {
      if (OUTBREAK_TAGS.has(tag.toLowerCase())) {
        existing.symptoms.add(tag);
      }
    }
    if (log.followUpAnswers?.feverAbove100) existing.symptoms.add("fever");
    if (log.followUpAnswers?.breathingTrouble) {
      existing.symptoms.add("breathing trouble");
    }
    if (new Date(log.createdAt) > new Date(existing.latestAt)) {
      existing.latestAt = log.createdAt;
    }
    byPin.set(log.pinCode, existing);
  }

  const alerts: OutbreakAlert[] = [];
  for (const [pinCode, entry] of byPin.entries()) {
    if (entry.count >= 3) {
      alerts.push({
        pinCode,
        count: entry.count,
        windowHours: 48,
        symptoms: Array.from(entry.symptoms),
        latestAt: entry.latestAt,
      });
    }
  }
  return alerts.sort((a, b) => b.count - a.count);
}

export function sortLogsForQueue(logs: SymptomLog[]): SymptomLog[] {
  return [...logs].sort((a, b) => {
    const aPinned = a.isRedFlag && a.status !== "replied" ? 2 : a.isRedFlag ? 1 : 0;
    const bPinned = b.isRedFlag && b.status !== "replied" ? 2 : b.isRedFlag ? 1 : 0;
    if (aPinned !== bPinned) return bPinned - aPinned;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

class MemoryStore {
  private patients: Patient[] = [...SEED_PATIENTS];
  private doctors: Doctor[] = [...SEED_DOCTORS];
  private hospitals: Hospital[] = [...SEED_HOSPITALS];
  private cases: PatientCase[] = [...SEED_CASES];
  private logs: SymptomLog[] = [...SEED_LOGS];

  async getSnapshot(): Promise<WorkspaceSnapshot> {
    const config = getConfigStatus();
    if (config.supabaseConfigured) {
      const supaLogs = await this.tryFetchSupabaseLogs();
      if (supaLogs) {
        this.logs = supaLogs;
      }
    }
    const sorted = sortLogsForQueue(this.logs);
    return {
      patients: this.patients,
      doctors: this.doctors,
      hospitals: this.hospitals,
      cases: this.cases,
      logs: sorted,
      outbreaks: computeOutbreaks(sorted),
      config,
    };
  }

  async addLog(
    input: Omit<SymptomLog, "id" | "createdAt" | "status">
  ): Promise<{ log: SymptomLog; outbreaks: OutbreakAlert[] }> {
    const status = input.isRedFlag
      ? "red_flag"
      : input.needsHumanReview
        ? "needs_review"
        : "pending";

    const log: SymptomLog = {
      ...input,
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      status,
      createdAt: new Date().toISOString(),
    };

    this.logs.unshift(log);

    if (getConfigStatus().supabaseConfigured) {
      await this.tryPersistSupabaseLog(log);
    }

    return {
      log,
      outbreaks: computeOutbreaks(this.logs),
    };
  }

  async markLogSeen(
    logId: string
  ): Promise<{ log: SymptomLog; outbreaks: OutbreakAlert[] } | null> {
    const target = this.logs.find((l) => l.id === logId);
    if (!target) return null;
    if (!target.seenAt) {
      target.seenAt = new Date().toISOString();
    }
    return {
      log: { ...target },
      outbreaks: computeOutbreaks(this.logs),
    };
  }

  async addDoctorReply(
    logId: string,
    replyText: string,
    options?: {
      localized?: Partial<Record<"mr" | "hi" | "gu", string>>;
      isTranslated?: boolean;
    }
  ): Promise<{ log: SymptomLog; outbreaks: OutbreakAlert[] } | null> {
    const target = this.logs.find((l) => l.id === logId);
    if (!target) return null;

    target.doctorReply = replyText.trim();
    target.doctorReplyOriginal = replyText.trim();
    target.doctorReplyLocalized = options?.localized;
    target.doctorReplyIsTranslated = Boolean(options?.isTranslated);
    if (!target.seenAt) {
      target.seenAt = new Date().toISOString();
    }
    target.doctorReplyAt = new Date().toISOString();
    target.status = "replied";

    if (getConfigStatus().supabaseConfigured) {
      await this.tryUpdateSupabaseReply(logId, target.doctorReply, target.doctorReplyAt);
    }

    return {
      log: { ...target },
      outbreaks: computeOutbreaks(this.logs),
    };
  }

  private async tryFetchSupabaseLogs(): Promise<SymptomLog[] | null> {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_ANON_KEY;
    if (!url || !key) return null;

    try {
      const res = await fetch(`${url}/rest/v1/symptom_logs?select=*&order=created_at.desc`, {
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
        },
      });
      if (!res.ok) return null;
      const rows = (await res.json()) as Array<Record<string, unknown>>;
      if (!Array.isArray(rows) || rows.length === 0) return null;
      return rows.map((r) => ({
        id: String(r.id),
        caseId: String(r.case_id ?? "case-1"),
        patientId: String(r.patient_id ?? "pat-1"),
        doctorId: String(r.doctor_id ?? "doc-1"),
        hospitalId: String(r.hospital_id ?? "hosp-1"),
        pinCode: String(r.pin_code ?? "411038"),
        language: (r.language as SymptomLog["language"]) ?? "mr",
        localTranscript: String(r.local_transcript ?? ""),
        englishSummary: String(r.english_summary ?? ""),
        symptomTags: Array.isArray(r.symptom_tags) ? (r.symptom_tags as string[]) : [],
        confidence: Number(r.confidence ?? 0.85),
        isRedFlag: Boolean(r.is_red_flag),
        redFlagReason: r.red_flag_reason ? String(r.red_flag_reason) : undefined,
        needsHumanReview: Boolean(r.needs_human_review),
        followUpAnswers: (r.follow_up_answers as SymptomLog["followUpAnswers"]) ?? {},
        audioDataUrl: r.audio_data_url ? String(r.audio_data_url) : undefined,
        photoDataUrl: r.photo_data_url ? String(r.photo_data_url) : undefined,
        status: (r.status as SymptomLog["status"]) ?? "pending",
        doctorReply: r.doctor_reply ? String(r.doctor_reply) : undefined,
        doctorReplyAt: r.doctor_reply_at ? String(r.doctor_reply_at) : undefined,
        createdAt: String(r.created_at ?? new Date().toISOString()),
      }));
    } catch {
      return null;
    }
  }

  private async tryPersistSupabaseLog(log: SymptomLog): Promise<void> {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_ANON_KEY;
    if (!url || !key) return;

    try {
      await fetch(`${url}/rest/v1/symptom_logs`, {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          id: log.id,
          case_id: log.caseId,
          patient_id: log.patientId,
          doctor_id: log.doctorId,
          hospital_id: log.hospitalId,
          pin_code: log.pinCode,
          language: log.language,
          local_transcript: log.localTranscript,
          english_summary: log.englishSummary,
          symptom_tags: log.symptomTags,
          confidence: log.confidence,
          is_red_flag: log.isRedFlag,
          red_flag_reason: log.redFlagReason ?? null,
          needs_human_review: log.needsHumanReview,
          follow_up_answers: log.followUpAnswers,
          audio_data_url: log.audioDataUrl ?? null,
          photo_data_url: log.photoDataUrl ?? null,
          status: log.status,
          created_at: log.createdAt,
        }),
      });
    } catch {
      // Fall back silently to in-memory store
    }
  }

  private async tryUpdateSupabaseReply(
    logId: string,
    reply: string,
    repliedAt: string
  ): Promise<void> {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_ANON_KEY;
    if (!url || !key) return;

    try {
      await fetch(`${url}/rest/v1/symptom_logs?id=eq.${encodeURIComponent(logId)}`, {
        method: "PATCH",
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          doctor_reply: reply,
          doctor_reply_at: repliedAt,
          status: "replied",
        }),
      });
    } catch {
      // Fall back silently to in-memory store
    }
  }
}

export const store = new MemoryStore();
