import React, { useState } from "react";
import { Check, Eye, EyeOff, KeyRound, Trash2, X } from "lucide-react";
import type { AppConfigStatus } from "../../shared/types.js";
import { saveApiKeys } from "../utils/api.js";

interface ApiKeyManagerProps {
  config: AppConfigStatus;
  onConfigUpdated: (next: AppConfigStatus) => void;
}

export const ApiKeyManager: React.FC<ApiKeyManagerProps> = ({
  config,
  onConfigUpdated,
}) => {
  const [wisprInput, setWisprInput] = useState("");
  const [llmInput, setLlmInput] = useState("");
  const [showWispr, setShowWispr] = useState(false);
  const [showLlm, setShowLlm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wisprInput.trim() && !llmInput.trim()) return;
    setSaving(true);
    setError(null);
    setSavedNotice(null);
    try {
      const next = await saveApiKeys({
        wisprApiKey: wisprInput.trim() || undefined,
        llmApiKey: llmInput.trim() || undefined,
      });
      onConfigUpdated(next);
      setWisprInput("");
      setLlmInput("");
      setSavedNotice("API keys saved on server.");
      window.setTimeout(() => setSavedNotice(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save keys");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async (target: "wispr" | "llm") => {
    setSaving(true);
    setError(null);
    try {
      const next = await saveApiKeys({
        clearWispr: target === "wispr",
        clearLlm: target === "llm",
      });
      onConfigUpdated(next);
      setSavedNotice(
        target === "wispr" ? "Wispr key cleared." : "LLM key cleared."
      );
      window.setTimeout(() => setSavedNotice(null), 2500);
    } catch {
      setError("Failed to clear key");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="card-calm space-y-4 border border-slate-200/80 p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-teal-700" />
          <h3 className="text-sm font-bold text-slate-900">
            API Keys (Wispr Flow & LLM)
          </h3>
        </div>
        {savedNotice && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
            <Check className="h-3 w-3" />
            {savedNotice}
          </span>
        )}
      </div>

      <p className="text-xs text-slate-500">
        Keys are sent directly to the Express server in memory and never stored in
        the browser.
      </p>

      {error && (
        <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      {/* Wispr Flow Key */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <label className="font-bold text-slate-700">Wispr Flow API Key</label>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              config.wisprConfigured
                ? "bg-emerald-100 text-emerald-800"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            {config.wisprConfigured ? "Configured" : "Not set"}
          </span>
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              type={showWispr ? "text" : "password"}
              value={wisprInput}
              onChange={(e) => setWisprInput(e.target.value)}
              placeholder={
                config.wisprConfigured
                  ? "•••••••• (enter new key to replace)"
                  : "Paste WISPR_API_KEY..."
              }
              className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 pr-10 text-sm focus:border-teal-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowWispr((s) => !s)}
              aria-label={showWispr ? "Hide Wispr key" : "Show Wispr key"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              {showWispr ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {config.wisprConfigured && (
            <button
              type="button"
              onClick={() => void handleClear("wispr")}
              title="Clear Wispr key"
              className="flex min-h-[48px] w-11 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* LLM Key */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <label className="font-bold text-slate-700">
            LLM API Key (OpenAI or Gemini)
          </label>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              config.llmConfigured
                ? "bg-emerald-100 text-emerald-800"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            {config.llmConfigured ? "Configured" : "Not set"}
          </span>
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              type={showLlm ? "text" : "password"}
              value={llmInput}
              onChange={(e) => setLlmInput(e.target.value)}
              placeholder={
                config.llmConfigured
                  ? "•••••••• (enter new key to replace)"
                  : "Paste sk-... or AIza... key"
              }
              className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 pr-10 text-sm focus:border-teal-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowLlm((s) => !s)}
              aria-label={showLlm ? "Hide LLM key" : "Show LLM key"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              {showLlm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {config.llmConfigured && (
            <button
              type="button"
              onClick={() => void handleClear("llm")}
              title="Clear LLM key"
              className="flex min-h-[48px] w-11 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <button
        type="submit"
        disabled={saving || (!wisprInput.trim() && !llmInput.trim())}
        className="min-h-[48px] w-full rounded-2xl bg-teal-600 text-sm font-bold text-white shadow-xs transition hover:bg-teal-700 disabled:opacity-45"
      >
        {saving ? "Saving..." : "Save API Keys"}
      </button>
    </form>
  );
};

interface ApiKeyPromptModalProps {
  reason: string;
  config: AppConfigStatus;
  onConfigUpdated: (next: AppConfigStatus) => void;
  onRetryAction: () => void;
  onContinueWithoutKey?: () => void;
  onClose: () => void;
}

export const ApiKeyPromptModal: React.FC<ApiKeyPromptModalProps> = ({
  reason,
  config,
  onConfigUpdated,
  onRetryAction,
  onContinueWithoutKey,
  onClose,
}) => {
  const [wisprInput, setWisprInput] = useState("");
  const [llmInput, setLlmInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSaveAndRetry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wisprInput.trim() && !llmInput.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const next = await saveApiKeys({
        wisprApiKey: wisprInput.trim() || undefined,
        llmApiKey: llmInput.trim() || undefined,
      });
      onConfigUpdated(next);
      onRetryAction();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save key");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="card-calm animate-fade-slide w-full max-w-md space-y-4 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Add API Key to Continue
              </h2>
              <p className="text-xs text-slate-500">{reason}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSaveAndRetry} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Wispr Flow API Key {!config.wisprConfigured && "(Required for Wispr voice)"}
            </label>
            <input
              type="password"
              value={wisprInput}
              onChange={(e) => setWisprInput(e.target.value)}
              placeholder="Paste WISPR_API_KEY..."
              className="min-h-[48px] w-full rounded-xl border border-slate-200 px-3 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              LLM API Key (Optional: OpenAI sk-... or Gemini AIza...)
            </label>
            <input
              type="password"
              value={llmInput}
              onChange={(e) => setLlmInput(e.target.value)}
              placeholder="Paste LLM_API_KEY..."
              className="min-h-[48px] w-full rounded-xl border border-slate-200 px-3 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="submit"
              disabled={saving || (!wisprInput.trim() && !llmInput.trim())}
              className="min-h-[52px] w-full rounded-2xl bg-teal-600 text-sm font-bold text-white shadow hover:bg-teal-700 disabled:opacity-45"
            >
              {saving ? "Saving..." : "Save Key & Retry"}
            </button>
            <button
              type="button"
              onClick={onContinueWithoutKey ?? onClose}
              className="min-h-[44px] w-full rounded-2xl bg-slate-100 text-xs font-bold text-slate-700 hover:bg-slate-200"
            >
              {onContinueWithoutKey
                ? "Skip & Send Voice As-Is"
                : "Use Demo Mode (Sample / Fallback)"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
