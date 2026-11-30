# VaaniCare — Voice-First Multilingual Patient Triage PWA

VaaniCare is a voice-first Progressive Web App where patients speak their symptoms in **Marathi**, **Hindi**, or **Gujarati** (including English code-mixing), and doctors triage incoming logs in real time over Server-Sent Events.

> **Clinical Safety Notice:** VaaniCare never diagnoses or prescribes medication. All medical advice comes strictly from the doctor's reply.

---

## One-Command Start

```bash
docker compose up
```

Then open **http://localhost:3000** (Port `3000`).

No `.env` file or API keys are required—VaaniCare boots into full **Demo Mode** automatically:
- **Voice Capture:** Uses Wispr Flow API (`16kHz mono PCM WAV` + `dictionary_context`) when `WISPR_API_KEY` is set; otherwise displays `"Wispr key not set"` and uses browser `SpeechRecognition` (with 3 tappable sample utterances per language + text input fallback if unsupported).
- **Clinical Summary:** Uses `LLM_API_KEY` (OpenAI or Gemini) when set; otherwise uses a multilingual + code-mixed keyword-matching fallback.
- **Storage & Live Sync:** Uses an in-memory seeded store (3 patients, 2 doctors, 2 hospitals, 4 cases, 6 logs) with live **Server-Sent Events** (`/api/events`), or Supabase REST when `SUPABASE_URL` + `SUPABASE_ANON_KEY` are configured.

### Local Development (without Docker)

```bash
npm install
npm run build
npm start
```

Or run frontend + backend with hot reload:

```bash
npm run dev
```

---

# vaanicare
