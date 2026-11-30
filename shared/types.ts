export type LanguageCode = "en" | "mr" | "hi" | "gu";

export type CaseType = "post_op" | "disease" | "daily_checkin";

export type VoiceState =
  | "Idle"
  | "Listening"
  | "Processing"
  | "Speaking"
  | "Confirming"
  | "Sent";

export type LogStatus = "pending" | "replied" | "red_flag" | "needs_review";

export type UserRole = "patient" | "doctor";

export type TextSizeSetting = "normal" | "large" | "xlarge";

export interface AuthSession {
  role: UserRole;
  userId: string;
  name: string;
  languageSelected: boolean;
}

export interface Hospital {
  id: string;
  name: string;
  city: string;
  pinCode: string;
}

export interface Doctor {
  id: string;
  name: string;
  email: string;
  specialty: string;
  hospitalId: string;
}

export interface Patient {
  id: string;
  name: string;
  age: number;
  phone: string;
  preferredLanguage: LanguageCode;
  pinCode: string;
  phoneMask: string;
}

export interface PatientCase {
  id: string;
  patientId: string;
  doctorId: string;
  hospitalId: string;
  type: CaseType;
  title: string;
  operationName?: string;
  recoveryDay?: number;
  conditionName?: string;
  pinCode: string;
}

export interface FollowUpAnswers {
  feverAbove100?: boolean | null;
  breathingTrouble?: boolean | null;
}

export interface SymptomLog {
  id: string;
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
  status: LogStatus;
  seenAt?: string;
  doctorReply?: string;
  doctorReplyLocalized?: Partial<Record<LanguageCode, string>>;
  doctorReplyOriginal?: string;
  doctorReplyIsTranslated?: boolean;
  doctorReplyAt?: string;
  createdAt: string;
}

export interface AppConfigStatus {
  wisprConfigured: boolean;
  llmConfigured: boolean;
  supabaseConfigured: boolean;
  storageMode: "memory" | "supabase";
}

export interface SummarizeRequest {
  transcript: string;
  language: LanguageCode;
  caseType?: CaseType;
  caseTitle?: string;
  followUpAnswers?: FollowUpAnswers;
}

export interface SummarizeResponse {
  englishSummary: string;
  symptomTags: string[];
  confidence: number;
  isRedFlag: boolean;
  redFlagReason?: string;
  needsPhotoOffer: boolean;
  mode: "llm" | "fallback";
}

export interface TranscribeResponse {
  transcript: string;
  confidence: number;
  mode: "wispr";
}

export interface OutbreakAlert {
  pinCode: string;
  count: number;
  windowHours: number;
  symptoms: string[];
  latestAt: string;
}

export interface WorkspaceSnapshot {
  patients: Patient[];
  doctors: Doctor[];
  hospitals: Hospital[];
  cases: PatientCase[];
  logs: SymptomLog[];
  outbreaks: OutbreakAlert[];
  config: AppConfigStatus;
}

export type SSEEventPayload =
  | { type: "snapshot"; data: WorkspaceSnapshot }
  | { type: "log_created"; data: SymptomLog; outbreaks: OutbreakAlert[] }
  | { type: "log_updated"; data: SymptomLog; outbreaks: OutbreakAlert[] };
