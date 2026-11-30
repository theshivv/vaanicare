import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertOctagon,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  LogOut,
  MapPin,
  Mic,
  Play,
  Send,
  Settings as SettingsIcon,
  ShieldCheck,
  Stethoscope,
  X,
} from "lucide-react";
import { DOCTOR_REPLY_TEMPLATES, LANGUAGES } from "../../shared/languages.js";
import type {
  AppConfigStatus,
  CaseType,
  Doctor,
  Hospital,
  OutbreakAlert,
  Patient,
  PatientCase,
  SymptomLog,
} from "../../shared/types.js";
import { markLogSeen, sendDoctorReply } from "../utils/api.js";
import {
  getSpeechRecognitionCtor,
  speakText,
  stopSpeaking,
  triggerHaptic,
} from "../utils/audio.js";
import { ApiKeyManager } from "./ApiKeyManager.js";

interface DoctorViewProps {
  doctorName: string;
  config: AppConfigStatus;
  patients: Patient[];
  doctors: Doctor[];
  hospitals: Hospital[];
  cases: PatientCase[];
  logs: SymptomLog[];
  outbreaks: OutbreakAlert[];
  onReplySent: (updatedLog: SymptomLog, outbreaks: OutbreakAlert[]) => void;
  onConfigUpdated: (next: AppConfigStatus) => void;
  onLogout: () => void;
}

type SegmentKey = "all" | "red_flag" | "needs_reply" | "replied";

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function formatRelativeMins(iso: string, nowMs: number): string {
  const diffMin = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  const hrs = Math.floor(diffMin / 60);
  return `${hrs}h ago`;
}

function formatWaitingMins(iso: string, nowMs: number): string {
  const diffMin = Math.max(1, Math.floor((nowMs - new Date(iso).getTime()) / 60000));
  return `waiting ${diffMin} min`;
}

export const DoctorView: React.FC<DoctorViewProps> = ({
  doctorName,
  config,
  patients,
  doctors,
  hospitals,
  cases,
  logs,
  outbreaks,
  onReplySent,
  onConfigUpdated,
  onLogout,
}) => {
  const [segment, setSegment] = useState<SegmentKey>("all");
  const [caseTypeChip, setCaseTypeChip] = useState<CaseType | "all">("all");
  const [hospitalChip, setHospitalChip] = useState<string>("all");
  const [pinChip, setPinChip] = useState<string>("all");

  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
  const [listenLang, setListenLang] = useState<"local" | "en">("en");
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  const [replyDraft, setReplyDraft] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | undefined>(undefined);
  const [sendingReply, setSendingReply] = useState(false);
  const [isDictating, setIsDictating] = useState(false);

  const [outbreakExpanded, setOutbreakExpanded] = useState(false);
  const [outbreakDismissed, setOutbreakDismissed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const replyTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const seenSentIdsRef = useRef<Set<string>>(new Set());

  // Live 30s ticker for relative timestamps & red-flag waiting timer
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const distinctPins = useMemo(
    () => Array.from(new Set(logs.map((l) => l.pinCode))).sort(),
    [logs]
  );

  const segmentCounts = useMemo(() => {
    return {
      all: logs.length,
      red_flag: logs.filter((l) => l.isRedFlag).length,
      needs_reply: logs.filter((l) => l.status !== "replied").length,
      replied: logs.filter((l) => l.status === "replied").length,
    };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (segment === "red_flag" && !log.isRedFlag) return false;
      if (segment === "needs_reply" && log.status === "replied") return false;
      if (segment === "replied" && log.status !== "replied") return false;
      if (hospitalChip !== "all" && log.hospitalId !== hospitalChip) return false;
      if (pinChip !== "all" && log.pinCode !== pinChip) return false;
      if (caseTypeChip !== "all") {
        const c = cases.find((cs) => cs.id === log.caseId);
        if (c?.type !== caseTypeChip) return false;
      }
      return true;
    });
  }, [logs, segment, caseTypeChip, hospitalChip, pinChip, cases]);

  const selectedLog = useMemo(
    () => (selectedLogId ? logs.find((l) => l.id === selectedLogId) ?? null : null),
    [logs, selectedLogId]
  );

  // Mark log as seen when doctor selects it
  useEffect(() => {
    if (!selectedLog || selectedLog.seenAt || seenSentIdsRef.current.has(selectedLog.id)) {
      return;
    }
    seenSentIdsRef.current.add(selectedLog.id);
    void markLogSeen(selectedLog.id)
      .then((res) => onReplySent(res.log, res.outbreaks))
      .catch(() => undefined);
  }, [selectedLog, onReplySent]);

  const todayStats = useMemo(() => {
    const replied = logs.filter((l) => l.doctorReplyAt);
    const avgMins =
      replied.length > 0
        ? Math.round(
            replied.reduce((acc, l) => {
              const diff =
                (new Date(l.doctorReplyAt!).getTime() - new Date(l.createdAt).getTime()) /
                60000;
              return acc + Math.max(1, diff);
            }, 0) / replied.length
          )
        : 0;
    return {
      total: logs.length,
      redFlags: logs.filter((l) => l.isRedFlag).length,
      avgResponseMins: avgMins,
    };
  }, [logs]);

  const submitReplyAndAdvance = useCallback(async () => {
    if (!selectedLog || !replyDraft.trim() || sendingReply) return;
    setSendingReply(true);
    triggerHaptic(18);
    try {
      const res = await sendDoctorReply(selectedLog.id, replyDraft.trim(), {
        templateId: selectedTemplateId,
        patientLanguage: selectedLog.language,
      });
      onReplySent(res.log, res.outbreaks);
      setReplyDraft("");
      setSelectedTemplateId(undefined);

      // Advance to next unreplied patient in filteredLogs
      const idx = filteredLogs.findIndex((l) => l.id === selectedLog.id);
      const next =
        filteredLogs.find((l, i) => i > idx && l.status !== "replied") ??
        filteredLogs.find((l) => l.id !== selectedLog.id && l.status !== "replied") ??
        null;
      setSelectedLogId(next?.id ?? null);
    } finally {
      setSendingReply(false);
    }
  }, [
    filteredLogs,
    onReplySent,
    replyDraft,
    selectedLog,
    selectedTemplateId,
    sendingReply,
  ]);

  // Keyboard shortcuts: J / K move through queue, R focuses reply, Ctrl+Enter sends
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "TEXTAREA" || target?.tagName === "INPUT";

      if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && selectedLog) {
        e.preventDefault();
        void submitReplyAndAdvance();
        return;
      }
      if (isTyping) return;

      if (e.key.toLowerCase() === "j" && filteredLogs.length > 0) {
        e.preventDefault();
        const curIdx = filteredLogs.findIndex((l) => l.id === selectedLogId);
        const nextIdx = curIdx < 0 ? 0 : Math.min(filteredLogs.length - 1, curIdx + 1);
        setSelectedLogId(filteredLogs[nextIdx].id);
      } else if (e.key.toLowerCase() === "k" && filteredLogs.length > 0) {
        e.preventDefault();
        const curIdx = filteredLogs.findIndex((l) => l.id === selectedLogId);
        const prevIdx = curIdx <= 0 ? 0 : curIdx - 1;
        setSelectedLogId(filteredLogs[prevIdx].id);
      } else if (e.key.toLowerCase() === "r" && selectedLog) {
        e.preventDefault();
        replyTextareaRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [filteredLogs, selectedLog, selectedLogId, submitReplyAndAdvance]);

  const handleListen = async () => {
    if (!selectedLog) return;
    if (isPlayingAudio) {
      stopSpeaking();
      setIsPlayingAudio(false);
      return;
    }
    setIsPlayingAudio(true);
    if (listenLang === "local") {
      await speakText(selectedLog.localTranscript, selectedLog.language);
    } else {
      await speakText(selectedLog.englishSummary, "en");
    }
    setIsPlayingAudio(false);
  };

  const handleVoiceDictation = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    setIsDictating(true);
    try {
      const rec = new Ctor();
      rec.lang = "en-IN";
      rec.continuous = false;
      rec.interimResults = false;
      rec.onresult = (event) => {
        const text = event.results[0]?.[0]?.transcript ?? "";
        if (text) {
          setSelectedTemplateId(undefined);
          setReplyDraft((prev) => (prev ? `${prev} ${text}` : text));
        }
      };
      rec.onend = () => setIsDictating(false);
      rec.onerror = () => setIsDictating(false);
      rec.start();
    } catch {
      setIsDictating(false);
    }
  };

  const selectedPatient = patients.find((p) => p.id === selectedLog?.patientId);
  const selectedCase = cases.find((c) => c.id === selectedLog?.caseId);
  const selectedDoctor = doctors.find((d) => d.id === selectedLog?.doctorId);
  const selectedHospital = hospitals.find((h) => h.id === selectedLog?.hospitalId);

  return (
    <div className="surface-warm min-h-screen text-slate-900">
      {/* Zone 1: Calm Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-[#FFFEF5]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <img src="/icon.svg" alt="VaaniCare" className="h-9 w-9 rounded-xl" />
            <div>
              <div className="text-sm font-extrabold tracking-tight text-slate-900">
                VaaniCare{" "}
                <span className="font-serif-italic text-base font-normal text-teal-700">
                  triage
                </span>
              </div>
              <div className="text-xs text-slate-500">{doctorName}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 shadow-xs hover:bg-slate-50"
          >
            <SettingsIcon className="h-4 w-4 text-slate-500" />
            Settings
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
        {/* Compact Expandable Coral-Amber Outbreak Pill */}
        {outbreaks.length > 0 && !outbreakDismissed && (
          <div className="mb-4">
            <div className="inline-flex w-full flex-col rounded-3xl border border-amber-300/80 bg-gradient-to-r from-rose-50 via-amber-50 to-amber-50 px-4 py-2.5 shadow-xs">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setOutbreakExpanded((v) => !v)}
                  className="flex flex-1 items-center gap-2.5 text-left text-xs font-bold text-amber-950"
                >
                  <Activity className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>
                    Cluster signal: {outbreaks[0].count} fever/respiratory logs in PIN{" "}
                    {outbreaks[0].pinCode} (48h)
                  </span>
                  {outbreakExpanded ? (
                    <ChevronUp className="h-4 w-4 text-amber-700" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-amber-700" />
                  )}
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPinChip(outbreaks[0].pinCode)}
                    className="rounded-full bg-rose-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
                  >
                    Filter PIN
                  </button>
                  <button
                    type="button"
                    aria-label="Dismiss outbreak alert"
                    onClick={() => setOutbreakDismissed(true)}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-amber-800 hover:bg-amber-200/50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {outbreakExpanded && (
                <div className="mt-2.5 flex flex-wrap gap-2 border-t border-amber-200/70 pt-2.5 text-xs text-amber-950">
                  {outbreaks.map((ob) => (
                    <span
                      key={ob.pinCode}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 font-medium ring-1 ring-amber-200"
                    >
                      <MapPin className="h-3.5 w-3.5 text-rose-600" />
                      PIN {ob.pinCode} · {ob.count} cases ({ob.symptoms.join(", ")})
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Three-zone responsive workspace (Queue + Detail) */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Zone 2: Queue & Filters (hidden on mobile when a log is open full-screen) */}
          <section
            className={`space-y-3 lg:col-span-5 ${selectedLog ? "hidden lg:block" : "block"}`}
          >
            {/* Segmented Control */}
            <div className="grid grid-cols-4 gap-1 rounded-2xl border border-slate-200/80 bg-white p-1 shadow-xs">
              {(
                [
                  { id: "all", label: "All", count: segmentCounts.all },
                  { id: "red_flag", label: "Red flag", count: segmentCounts.red_flag },
                  { id: "needs_reply", label: "Needs reply", count: segmentCounts.needs_reply },
                  { id: "replied", label: "Replied", count: segmentCounts.replied },
                ] as const
              ).map((seg) => (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => setSegment(seg.id)}
                  className={`rounded-xl px-2 py-2 text-center text-xs font-bold transition ${
                    segment === seg.id
                      ? seg.id === "red_flag"
                        ? "bg-rose-600 text-white"
                        : "bg-teal-600 text-white"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {seg.label} ({seg.count})
                </button>
              ))}
            </div>

            {/* Horizontally Scrollable Filter Chips */}
            <div className="flex gap-2 overflow-x-auto pb-1">
              {(
                [
                  { id: "all", label: "All cases" },
                  { id: "post_op", label: "Post-Op" },
                  { id: "disease", label: "Disease" },
                  { id: "daily_checkin", label: "Check-in" },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCaseTypeChip(c.id)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    caseTypeChip === c.id
                      ? "bg-slate-900 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {c.label}
                </button>
              ))}

              {hospitals.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() =>
                    setHospitalChip((prev) => (prev === h.id ? "all" : h.id))
                  }
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    hospitalChip === h.id
                      ? "bg-violet-600 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {h.name.split(" ")[0]}
                </button>
              ))}

              {distinctPins.map((pin) => (
                <button
                  key={pin}
                  type="button"
                  onClick={() => setPinChip((prev) => (prev === pin ? "all" : pin))}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    pinChip === pin
                      ? "bg-teal-700 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  PIN {pin}
                </button>
              ))}
            </div>

            {/* Queue Cards */}
            <div className="max-h-[680px] space-y-2.5 overflow-y-auto pr-1">
              {filteredLogs.length === 0 ? (
                <div className="card-calm p-8 text-center text-sm text-slate-500">
                  No patients match the selected filters.
                </div>
              ) : (
                filteredLogs.map((log) => {
                  const pt = patients.find((p) => p.id === log.patientId);
                  const cs = cases.find((c) => c.id === log.caseId);
                  const isSelected = selectedLog?.id === log.id;

                  return (
                    <button
                      key={log.id}
                      type="button"
                      onClick={() => setSelectedLogId(log.id)}
                      className={`card-calm w-full p-4 text-left transition ${
                        log.isRedFlag
                          ? `red-flag-glow border-l-4 border-l-rose-500 ${
                              isSelected ? "ring-2 ring-rose-400" : ""
                            }`
                          : isSelected
                            ? "ring-2 ring-teal-600"
                            : "hover:bg-slate-50/70"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-sm font-bold ${
                            log.isRedFlag
                              ? "bg-rose-100 text-rose-700"
                              : "bg-teal-50 text-teal-800"
                          }`}
                        >
                          {getInitials(pt?.name ?? "P")}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="truncate text-sm font-bold text-slate-900">
                              {pt?.name}, {pt?.age}
                            </div>
                            <span className="shrink-0 text-[11px] font-medium text-slate-500">
                              {log.isRedFlag && log.status !== "replied" ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 font-bold text-rose-700">
                                  <AlertOctagon className="h-3 w-3" />
                                  {formatWaitingMins(log.createdAt, nowMs)}
                                </span>
                              ) : (
                                formatRelativeMins(log.createdAt, nowMs)
                              )}
                            </span>
                          </div>

                          <div className="mt-0.5 truncate text-xs font-medium text-teal-700">
                            {cs?.title}
                          </div>
                          <p className="mt-1 truncate text-xs text-slate-600">
                            {log.englishSummary}
                          </p>

                          <div className="mt-2 flex items-center gap-2">
                            <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[10px] font-bold text-violet-700">
                              {LANGUAGES[log.language]?.nativeName}
                            </span>
                            {log.status === "replied" && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                <Check className="h-3 w-3" />
                                Replied
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Zone 3: Detail Panel (or Today's Stats empty state) */}
          <section
            className={`lg:col-span-7 ${
              selectedLog ? "block" : "hidden lg:block"
            }`}
          >
            {!selectedLog ? (
              <div className="card-calm flex min-h-[520px] flex-col items-center justify-center p-8 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
                  <Stethoscope className="h-7 w-7" />
                </div>
                <h2 className="mt-4 text-2xl font-bold text-slate-900">
                  Select a{" "}
                  <span className="font-serif-italic text-3xl text-teal-700">
                    patient
                  </span>
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Use <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">J</kbd> /{" "}
                  <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">K</kbd> to step
                  through the queue.
                </p>

                <div className="mt-8 grid w-full max-w-md grid-cols-3 gap-3">
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <div className="text-2xl font-extrabold text-slate-900">
                      {todayStats.total}
                    </div>
                    <div className="mt-1 text-xs font-medium text-slate-500">
                      Total logs
                    </div>
                  </div>
                  <div className="rounded-2xl bg-rose-50 p-4">
                    <div className="text-2xl font-extrabold text-rose-700">
                      {todayStats.redFlags}
                    </div>
                    <div className="mt-1 text-xs font-medium text-rose-700">
                      Red flags
                    </div>
                  </div>
                  <div className="rounded-2xl bg-teal-50 p-4">
                    <div className="text-2xl font-extrabold text-teal-800">
                      {todayStats.avgResponseMins}m
                    </div>
                    <div className="mt-1 text-xs font-medium text-teal-800">
                      Avg response
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="card-calm animate-fade-slide overflow-hidden">
                {/* Sticky Patient Header */}
                <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-white/95 px-6 py-4 backdrop-blur">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedLogId(null)}
                      aria-label="Back to queue"
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-700 lg:hidden"
                    >
                      <ArrowLeft className="h-5 w-5" />
                    </button>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-extrabold text-slate-900">
                          {selectedPatient?.name} ({selectedPatient?.age})
                        </h2>
                        {selectedLog.isRedFlag && (
                          <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                            Red Flag
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {selectedCase?.title} · {selectedHospital?.name} · PIN{" "}
                        {selectedLog.pinCode} · {selectedDoctor?.name}
                      </p>
                    </div>
                  </div>

                  {/* Local / English Segmented Switch */}
                  <div className="flex items-center gap-1 rounded-2xl bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => setListenLang("local")}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                        listenLang === "local"
                          ? "bg-white text-teal-800 shadow-xs"
                          : "text-slate-600"
                      }`}
                    >
                      {LANGUAGES[selectedLog.language]?.nativeName}
                    </button>
                    <button
                      type="button"
                      onClick={() => setListenLang("en")}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                        listenLang === "en"
                          ? "bg-white text-teal-800 shadow-xs"
                          : "text-slate-600"
                      }`}
                    >
                      English
                    </button>
                  </div>
                </div>

                <div className="space-y-5 p-6">
                  {/* Patient Recorded Voice Message (when available) */}
                  {selectedLog.audioDataUrl && (
                    <div className="space-y-1.5 rounded-2xl border border-teal-100 bg-teal-50/40 p-3.5">
                      <div className="text-xs font-bold uppercase tracking-wide text-teal-800">
                        Original Voice Message
                      </div>
                      <audio controls src={selectedLog.audioDataUrl} className="w-full" />
                    </div>
                  )}

                  {/* Audio Player with Waveform & Listen button (TTS) */}
                  <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3.5">
                    <button
                      type="button"
                      onClick={() => void handleListen()}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-600 text-white hover:bg-teal-700"
                    >
                      <Play className="h-5 w-5" />
                    </button>
                    <div className="flex flex-1 items-center gap-1">
                      {[0.35, 0.75, 0.5, 0.9, 0.6, 0.85, 0.4, 0.7, 0.55, 0.8].map(
                        (h, idx) => (
                          <span
                            key={idx}
                            className={`w-1.5 rounded-full bg-teal-500 ${
                              isPlayingAudio ? "wave-bar" : ""
                            }`}
                            style={{
                              height: `${Math.round(h * 24)}px`,
                              animationDelay: `${idx * 0.07}s`,
                            }}
                          />
                        )
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleListen()}
                      className="rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-teal-800 ring-1 ring-slate-200"
                    >
                      {isPlayingAudio ? "Stop" : "Listen"}
                    </button>
                  </div>

                  {/* Transcript / Summary */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wide text-slate-400">
                      {listenLang === "local" ? "Patient Speech" : "Clinical Summary"}
                    </div>
                    <p className="rounded-2xl bg-[#FFFEF5] p-4 text-base font-medium leading-relaxed text-slate-900 ring-1 ring-slate-200/80">
                      {listenLang === "local"
                        ? `“${selectedLog.localTranscript}”`
                        : selectedLog.englishSummary}
                    </p>
                  </div>

                  {/* Symptom Chips & Yes/No Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {selectedLog.symptomTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800"
                        >
                          {tag}
                        </span>
                      ))}
                      {selectedLog.needsHumanReview && (
                        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                          Needs Human Review
                        </span>
                      )}
                    </div>

                    <div className="flex gap-2 text-xs font-semibold">
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                        Fever &gt;100°F:{" "}
                        {selectedLog.followUpAnswers?.feverAbove100 === true
                          ? "Yes"
                          : selectedLog.followUpAnswers?.feverAbove100 === false
                            ? "No"
                            : "—"}
                      </span>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                        Breathing:{" "}
                        {selectedLog.followUpAnswers?.breathingTrouble === true
                          ? "Yes"
                          : selectedLog.followUpAnswers?.breathingTrouble === false
                            ? "No"
                            : "—"}
                      </span>
                    </div>
                  </div>

                  {/* Photo Preview */}
                  {selectedLog.photoDataUrl && (
                    <img
                      src={selectedLog.photoDataUrl}
                      alt="Patient uploaded wound or symptom"
                      className="max-h-56 rounded-2xl border border-slate-200 object-contain"
                    />
                  )}

                  {/* Reply Composer */}
                  <div className="space-y-3 border-t border-slate-100 pt-4">
                    <div className="flex flex-wrap gap-1.5">
                      {DOCTOR_REPLY_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => {
                            setReplyDraft(tpl.en);
                            setSelectedTemplateId(tpl.id);
                          }}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                            selectedTemplateId === tpl.id
                              ? "bg-teal-600 text-white"
                              : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-teal-50"
                          }`}
                        >
                          {tpl.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative">
                      <textarea
                        ref={replyTextareaRef}
                        rows={3}
                        value={replyDraft}
                        onChange={(e) => {
                          setReplyDraft(e.target.value);
                          setSelectedTemplateId(undefined);
                        }}
                        placeholder="Write reply (press R to focus, Ctrl+Enter to send)..."
                        className="w-full rounded-2xl border border-slate-200 p-3.5 pr-12 text-sm focus:border-teal-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleVoiceDictation}
                        title="Dictate reply"
                        className={`absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full transition ${
                          isDictating
                            ? "bg-rose-600 text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-teal-50 hover:text-teal-700"
                        }`}
                      >
                        <Mic className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[11px] text-slate-400">
                        Will deliver in{" "}
                        <strong>{LANGUAGES[selectedLog.language]?.name}</strong>
                      </span>
                      <button
                        type="button"
                        disabled={!replyDraft.trim() || sendingReply}
                        onClick={() => void submitReplyAndAdvance()}
                        className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-teal-600 px-5 text-sm font-bold text-white shadow hover:bg-teal-700 disabled:opacity-45"
                      >
                        <Send className="h-4 w-4" />
                        {sendingReply ? "Sending..." : "Send & next patient"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Clinician Settings Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            className="card-calm animate-fade-slide w-full max-w-md space-y-4 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Clinician Settings</h2>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1.5 rounded-2xl bg-slate-50 p-4 text-xs text-slate-600">
              <div className="font-bold uppercase tracking-wide text-slate-500">
                System Status
              </div>
              <div>Wispr: {config.wisprConfigured ? "Active" : "Wispr key not set"}</div>
              <div>LLM: {config.llmConfigured ? "Active" : "LLM key not set (Fallback)"}</div>
              <div>Storage: {config.storageMode === "supabase" ? "Supabase" : "Demo Store"}</div>
            </div>

            <ApiKeyManager config={config} onConfigUpdated={onConfigUpdated} />

            <div className="flex items-start gap-2 rounded-2xl bg-slate-50 p-3.5 text-xs text-slate-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
              <span>
                VaaniCare surfaces patient-reported symptoms for clinician triage. All
                medical guidance comes from your reply.
              </span>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 text-sm font-bold text-rose-700 hover:bg-rose-100"
            >
              <LogOut className="h-4 w-4" />
              Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
