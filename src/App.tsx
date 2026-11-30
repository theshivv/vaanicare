import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AppConfigStatus,
  AuthSession,
  LanguageCode,
  OutbreakAlert,
  SymptomLog,
  WorkspaceSnapshot,
} from "../shared/types.js";
import {
  DoctorLoginScreen,
  LanguagePickerScreen,
  PatientLoginScreen,
  RoleBlockedScreen,
  WelcomeScreen,
} from "./components/AuthFlow.js";
import { DoctorView } from "./components/DoctorView.js";
import { PatientView } from "./components/PatientView.js";
import {
  createSymptomLog,
  fetchSnapshot,
  subscribeEvents,
  type CreateLogPayload,
} from "./utils/api.js";
import { playDoctorRedFlagAlert } from "./utils/audio.js";
import {
  enqueueOfflineLog,
  getOfflineQueue,
  removeOfflineLog,
} from "./utils/offlineQueue.js";

function sortQueue(logs: SymptomLog[]): SymptomLog[] {
  return [...logs].sort((a, b) => {
    const aPinned = a.isRedFlag && a.status !== "replied" ? 2 : a.isRedFlag ? 1 : 0;
    const bPinned = b.isRedFlag && b.status !== "replied" ? 2 : b.isRedFlag ? 1 : 0;
    if (aPinned !== bPinned) return bPinned - aPinned;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

const DEFAULT_CONFIG: AppConfigStatus = {
  wisprConfigured: false,
  llmConfigured: false,
  supabaseConfigured: false,
  storageMode: "memory",
};

const SESSION_KEY = "vaanicare_session_v1";
const LANG_KEY = "vaanicare_lang_v1";

function loadStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

function loadStoredLang(): LanguageCode {
  try {
    const raw = localStorage.getItem(LANG_KEY);
    if (raw === "en" || raw === "mr" || raw === "hi" || raw === "gu") return raw;
  } catch {
    // ignore
  }
  return "en";
}

export function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || "/");
  const [session, setSession] = useState<AuthSession | null>(loadStoredSession);
  const [language, setLanguage] = useState<LanguageCode>(loadStoredLang);
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const [offlineQueueCount, setOfflineQueueCount] = useState(0);

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const navigate = useCallback((to: string) => {
    if (window.location.pathname !== to) {
      window.history.pushState({}, "", to);
    }
    setPathname(to);
  }, []);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname || "/");
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const persistSession = useCallback((next: AuthSession | null) => {
    setSession(next);
    try {
      if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next));
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  }, []);

  const persistLanguage = useCallback((lang: LanguageCode) => {
    setLanguage(lang);
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // ignore
    }
  }, []);

  const syncOfflineQueue = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    const queued = await getOfflineQueue();
    setOfflineQueueCount(queued.length);
    if (queued.length === 0) return;

    for (const item of queued) {
      try {
        await createSymptomLog(item.payload);
        await removeOfflineLog(item.id);
      } catch {
        break;
      }
    }
    const remaining = await getOfflineQueue();
    setOfflineQueueCount(remaining.length);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchSnapshot()
      .then((data) => {
        if (!cancelled) setSnapshot(data);
      })
      .catch(() => undefined);

    const unsubscribe = subscribeEvents((event) => {
      if (event.type === "snapshot") {
        setSnapshot(event.data);
      } else if (event.type === "log_created") {
        if (sessionRef.current?.role === "doctor" && event.data.isRedFlag) {
          playDoctorRedFlagAlert();
        }
        setSnapshot((prev) => {
          if (!prev) return prev;
          const exists = prev.logs.some((l) => l.id === event.data.id);
          const nextLogs = exists ? prev.logs : sortQueue([event.data, ...prev.logs]);
          return { ...prev, logs: nextLogs, outbreaks: event.outbreaks };
        });
      } else if (event.type === "log_updated") {
        setSnapshot((prev) => {
          if (!prev) return prev;
          const nextLogs = sortQueue(
            prev.logs.map((l) => (l.id === event.data.id ? event.data : l))
          );
          return { ...prev, logs: nextLogs, outbreaks: event.outbreaks };
        });
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    let timer: number | null = null;
    let backoffMs = 2000;

    const run = async () => {
      await syncOfflineQueue();
      const remaining = await getOfflineQueue();
      setOfflineQueueCount(remaining.length);
      if (remaining.length > 0) {
        backoffMs = Math.min(30000, backoffMs * 2);
        timer = window.setTimeout(() => void run(), backoffMs);
      } else {
        backoffMs = 2000;
      }
    };

    void run();
    const onOnline = () => {
      backoffMs = 2000;
      void run();
    };
    window.addEventListener("online", onOnline);

    return () => {
      window.removeEventListener("online", onOnline);
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [syncOfflineQueue]);

  const handleQueueOffline = async (payload: CreateLogPayload) => {
    await enqueueOfflineLog(payload);
    const queued = await getOfflineQueue();
    setOfflineQueueCount(queued.length);
    window.setTimeout(() => void syncOfflineQueue(), 4000);
  };

  const handleLogSubmitted = (log: SymptomLog) => {
    setSnapshot((prev) => {
      if (!prev) return prev;
      if (prev.logs.some((l) => l.id === log.id)) return prev;
      return { ...prev, logs: sortQueue([log, ...prev.logs]) };
    });
  };

  const handleReplySent = (updatedLog: SymptomLog, outbreaks: OutbreakAlert[]) => {
    setSnapshot((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        logs: sortQueue(prev.logs.map((l) => (l.id === updatedLog.id ? updatedLog : l))),
        outbreaks,
      };
    });
  };

  const handleConfigUpdated = (nextConfig: AppConfigStatus) => {
    setSnapshot((prev) => (prev ? { ...prev, config: nextConfig } : prev));
  };

  const handleLogout = () => {
    persistSession(null);
    navigate("/");
  };

  // Loading skeleton while initial snapshot loads
  if (!snapshot) {
    return (
      <div className="dark-teal-glow flex min-h-screen flex-col items-center justify-center px-6">
        <div className="w-full max-w-sm space-y-4">
          <div className="skeleton-shimmer mx-auto h-14 w-14 rounded-2xl opacity-30" />
          <div className="skeleton-shimmer mx-auto h-5 w-44 rounded-full opacity-30" />
          <div className="skeleton-shimmer h-20 w-full rounded-3xl opacity-20" />
        </div>
      </div>
    );
  }

  // Separate route areas (/patient, /doctor), each blocked for the other role
  if (pathname.startsWith("/patient")) {
    if (!session) {
      return (
        <PatientLoginScreen
          patients={snapshot.patients}
          onBack={() => navigate("/")}
          onLogin={(s, prefLang) => {
            persistLanguage(prefLang);
            persistSession(s);
            navigate("/patient");
          }}
        />
      );
    }
    if (session.role !== "patient") {
      return (
        <RoleBlockedScreen
          actualRole={session.role}
          targetRole="patient"
          onGoHome={() => navigate("/doctor")}
        />
      );
    }
    if (!session.languageSelected) {
      return (
        <LanguagePickerScreen
          currentLanguage={language}
          onSelectLanguage={(lang) => {
            persistLanguage(lang);
            persistSession({ ...session, languageSelected: true });
          }}
        />
      );
    }
    return (
      <PatientView
        patientId={session.userId}
        language={language}
        onLanguageChange={persistLanguage}
        config={snapshot.config ?? DEFAULT_CONFIG}
        patients={snapshot.patients}
        doctors={snapshot.doctors}
        hospitals={snapshot.hospitals}
        cases={snapshot.cases}
        logs={snapshot.logs}
        offlineQueueCount={offlineQueueCount}
        onQueueOffline={handleQueueOffline}
        onLogSubmitted={handleLogSubmitted}
        onConfigUpdated={handleConfigUpdated}
        onLogout={handleLogout}
      />
    );
  }

  if (pathname.startsWith("/doctor")) {
    if (!session) {
      return (
        <DoctorLoginScreen
          doctors={snapshot.doctors}
          onBack={() => navigate("/")}
          onLogin={(s) => {
            persistSession(s);
            navigate("/doctor");
          }}
        />
      );
    }
    if (session.role !== "doctor") {
      return (
        <RoleBlockedScreen
          actualRole={session.role}
          targetRole="doctor"
          onGoHome={() => navigate("/patient")}
        />
      );
    }
    return (
      <DoctorView
        doctorName={session.name}
        config={snapshot.config ?? DEFAULT_CONFIG}
        patients={snapshot.patients}
        doctors={snapshot.doctors}
        hospitals={snapshot.hospitals}
        cases={snapshot.cases}
        logs={snapshot.logs}
        outbreaks={snapshot.outbreaks}
        onReplySent={handleReplySent}
        onConfigUpdated={handleConfigUpdated}
        onLogout={handleLogout}
      />
    );
  }

  if (pathname === "/login/patient") {
    return (
      <PatientLoginScreen
        patients={snapshot.patients}
        onBack={() => navigate("/")}
        onLogin={(s, prefLang) => {
          persistLanguage(prefLang);
          persistSession(s);
          navigate("/patient");
        }}
      />
    );
  }

  if (pathname === "/login/doctor") {
    return (
      <DoctorLoginScreen
        doctors={snapshot.doctors}
        onBack={() => navigate("/")}
        onLogin={(s) => {
          persistSession(s);
          navigate("/doctor");
        }}
      />
    );
  }

  // Root ("/") -> if already signed in, route to their role area
  if (session?.role === "patient") {
    navigate("/patient");
    return null;
  }
  if (session?.role === "doctor") {
    navigate("/doctor");
    return null;
  }

  return (
    <WelcomeScreen
      onSelectRole={(role) =>
        navigate(role === "patient" ? "/login/patient" : "/login/doctor")
      }
    />
  );
}

export default App;
