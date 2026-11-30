import React, { useState } from "react";
import { ArrowLeft, Check, KeyRound, Lock, Phone, ShieldAlert, Stethoscope, UserRound } from "lucide-react";
import { LANGUAGE_LIST } from "../../shared/languages.js";
import type { AuthSession, Doctor, LanguageCode, Patient } from "../../shared/types.js";

interface WelcomeScreenProps {
  onSelectRole: (role: "patient" | "doctor") => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onSelectRole }) => {
  return (
    <div className="dark-teal-glow flex min-h-screen flex-col items-center justify-center px-5 py-10 text-[#FFFEF5]">
      <div className="animate-fade-slide w-full max-w-md space-y-8 text-center">
        <div className="flex flex-col items-center">
          <img
            src="/icon.svg"
            alt="VaaniCare"
            className="h-16 w-16 rounded-2xl shadow-lg ring-1 ring-white/15"
          />
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-teal-300">
            VaaniCare
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Calm voice-first{" "}
            <span className="font-serif-italic text-4xl text-teal-300 sm:text-5xl">
              care
            </span>
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Speak in your own language. Connect with your doctor calmly.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4">
          <button
            type="button"
            onClick={() => onSelectRole("patient")}
            className="group flex min-h-[104px] items-center gap-4 rounded-3xl border border-white/12 bg-white/8 p-5 text-left backdrop-blur transition hover:border-teal-400/50 hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-teal-400"
          >
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-teal-500/20 text-teal-300 ring-1 ring-teal-400/30">
              <UserRound className="h-7 w-7" />
            </div>
            <div>
              <div className="text-lg font-bold text-white">I am a patient</div>
              <div className="mt-0.5 text-xs text-slate-300">
                Share symptoms by voice in Marathi, Hindi, or Gujarati
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectRole("doctor")}
            className="group flex min-h-[104px] items-center gap-4 rounded-3xl border border-white/12 bg-white/8 p-5 text-left backdrop-blur transition hover:border-violet-400/50 hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-violet-400"
          >
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-violet-500/20 text-violet-300 ring-1 ring-violet-400/30">
              <Stethoscope className="h-7 w-7" />
            </div>
            <div>
              <div className="text-lg font-bold text-white">I am a doctor</div>
              <div className="mt-0.5 text-xs text-slate-300">
                Triage patient updates, red flags, and send replies
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};

interface PatientLoginProps {
  patients: Patient[];
  onBack: () => void;
  onLogin: (session: AuthSession, preferredLang: LanguageCode) => void;
}

export const PatientLoginScreen: React.FC<PatientLoginProps> = ({
  patients,
  onBack,
  onLogin,
}) => {
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPhone = phone.replace(/\D/g, "").slice(-10);
    if (cleanedPhone.length < 10) {
      setError("Please enter a valid 10-digit phone number.");
      return;
    }
    if (otp.trim() !== "123456") {
      setError("Invalid OTP. Use demo OTP 123456.");
      return;
    }
    const matched =
      patients.find((p) => p.phone.endsWith(cleanedPhone)) ?? patients[0];
    onLogin(
      {
        role: "patient",
        userId: matched.id,
        name: matched.name,
        languageSelected: false,
      },
      matched.preferredLanguage
    );
  };

  const handleDemoLogin = () => {
    const demo = patients[0];
    onLogin(
      {
        role: "patient",
        userId: demo.id,
        name: demo.name,
        languageSelected: false,
      },
      demo.preferredLanguage
    );
  };

  return (
    <div className="dark-teal-glow flex min-h-screen flex-col items-center justify-center px-5 py-10 text-[#FFFEF5]">
      <div className="animate-fade-slide w-full max-w-md space-y-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-slate-300 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        <div>
          <h1 className="text-3xl font-bold text-white">
            Patient{" "}
            <span className="font-serif-italic text-4xl text-teal-300">sign in</span>
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            Enter your phone number and demo OTP <strong className="text-white">123456</strong>.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-white/12 bg-white/8 p-6 backdrop-blur"
        >
          {error && (
            <div className="rounded-2xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-sm font-medium text-rose-200">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-300">
              Phone Number
            </label>
            <div className="relative">
              <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="min-h-[56px] w-full rounded-2xl border border-white/15 bg-black/30 pl-10 pr-4 text-base text-white placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-300">
              One-Time Passcode (Demo: 123456)
            </label>
            <div className="relative">
              <KeyRound className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                inputMode="numeric"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="min-h-[56px] w-full rounded-2xl border border-white/15 bg-black/30 pl-10 pr-4 text-base tracking-widest text-white placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="min-h-[56px] w-full rounded-2xl bg-teal-600 text-base font-bold text-white shadow-lg transition hover:bg-teal-500"
          >
            Continue
          </button>

          <button
            type="button"
            onClick={handleDemoLogin}
            className="min-h-[56px] w-full rounded-2xl border border-violet-400/40 bg-violet-500/15 text-sm font-bold text-violet-200 transition hover:bg-violet-500/25"
          >
            Use demo account (Shivam Pawar)
          </button>
        </form>
      </div>
    </div>
  );
};

interface DoctorLoginProps {
  doctors: Doctor[];
  onBack: () => void;
  onLogin: (session: AuthSession) => void;
}

export const DoctorLoginScreen: React.FC<DoctorLoginProps> = ({
  doctors,
  onBack,
  onLogin,
}) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@") || password.trim().length < 4) {
      setError("Enter a valid clinician email and password (min 4 chars).");
      return;
    }
    const matched =
      doctors.find((d) => d.email.toLowerCase() === email.trim().toLowerCase()) ??
      doctors[0];
    onLogin({
      role: "doctor",
      userId: matched.id,
      name: matched.name,
      languageSelected: true,
    });
  };

  const handleDemoLogin = () => {
    const demo = doctors[0];
    onLogin({
      role: "doctor",
      userId: demo.id,
      name: demo.name,
      languageSelected: true,
    });
  };

  return (
    <div className="dark-teal-glow flex min-h-screen flex-col items-center justify-center px-5 py-10 text-[#FFFEF5]">
      <div className="animate-fade-slide w-full max-w-md space-y-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-slate-300 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        <div>
          <h1 className="text-3xl font-bold text-white">
            Clinician{" "}
            <span className="font-serif-italic text-4xl text-violet-300">workspace</span>
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            Sign in to triage patient check-ins and red flags.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-white/12 bg-white/8 p-6 backdrop-blur"
        >
          {error && (
            <div className="rounded-2xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-sm font-medium text-rose-200">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-300">
              Clinician Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nilashree@vaanicare.demo"
              className="min-h-[56px] w-full rounded-2xl border border-white/15 bg-black/30 px-4 text-base text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-300">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="min-h-[56px] w-full rounded-2xl border border-white/15 bg-black/30 pl-10 pr-4 text-base text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="min-h-[56px] w-full rounded-2xl bg-teal-600 text-base font-bold text-white shadow-lg transition hover:bg-teal-500"
          >
            Sign in
          </button>

          <button
            type="button"
            onClick={handleDemoLogin}
            className="min-h-[56px] w-full rounded-2xl border border-violet-400/40 bg-violet-500/15 text-sm font-bold text-violet-200 transition hover:bg-violet-500/25"
          >
            Use demo account (Dr. Nilashree Rajput)
          </button>
        </form>
      </div>
    </div>
  );
};

interface LanguagePickerScreenProps {
  currentLanguage: LanguageCode;
  onSelectLanguage: (lang: LanguageCode) => void;
}

export const LanguagePickerScreen: React.FC<LanguagePickerScreenProps> = ({
  currentLanguage,
  onSelectLanguage,
}) => {
  return (
    <div className="dark-teal-glow flex min-h-screen flex-col items-center justify-center px-5 py-10 text-[#FFFEF5]">
      <div className="animate-fade-slide w-full max-w-md space-y-6 text-center">
        <div>
          <h1 className="text-3xl font-bold text-white">
            Choose your{" "}
            <span className="font-serif-italic text-4xl text-teal-300">Language</span>
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            तुमची भाषा निवडा · अपनी भाषा चुनें · તમારી ભાષા પસંદ કરો
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3.5">
          {LANGUAGE_LIST.map((langCfg) => {
            const active = langCfg.code === currentLanguage;
            return (
              <button
                key={langCfg.code}
                type="button"
                onClick={() => onSelectLanguage(langCfg.code)}
                className={`flex min-h-[76px] items-center justify-between rounded-3xl border px-6 py-4 text-left transition ${
                  active
                    ? "border-teal-400 bg-teal-500/20 text-white"
                    : "border-white/15 bg-white/8 text-white hover:border-teal-400/50 hover:bg-white/12"
                }`}
              >
                <span className="text-2xl font-bold">{langCfg.nativeName}</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-teal-300">
                  <Check className="h-5 w-5" />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface RoleBlockedScreenProps {
  actualRole: "patient" | "doctor";
  targetRole: "patient" | "doctor";
  onGoHome: () => void;
}

export const RoleBlockedScreen: React.FC<RoleBlockedScreenProps> = ({
  actualRole,
  targetRole,
  onGoHome,
}) => {
  return (
    <div className="surface-warm flex min-h-screen flex-col items-center justify-center px-5 py-10">
      <div className="card-calm max-w-md space-y-4 p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          Access restricted to {targetRole}s
        </h1>
        <p className="text-sm text-slate-600">
          You are currently signed in as a <strong>{actualRole}</strong>. To switch
          roles, log out from Settings first.
        </p>
        <button
          type="button"
          onClick={onGoHome}
          className="min-h-[56px] w-full rounded-2xl bg-teal-600 px-6 text-base font-bold text-white hover:bg-teal-700"
        >
          Go to my {actualRole} workspace
        </button>
      </div>
    </div>
  );
};
