# BugMaffia

> BugMaffia code review assistant built with **Next.js** and **Node.js**.
>
> **The Code Has a New Boss.**
> 
> **Live Demo - https://bugmaffia.vercel.app/**


Paste your code, pick a language, and get back:

- 🐛 **Bug detection**
- ⚡ **Optimization suggestions**
- 📖 **Readability improvements**
- ♻️ **Refactored code**
- 🎓 **Mentor-style explanation**
- 🧭 **Line-by-line code walkthrough**
- 📦 **Library and dependency analysis**
- 🏆 **Quality score (1–10)**

---

## Requirements

| Tool | Minimum Version | Notes |
|---|---|---|
| Node.js | 20.9+ | Required by Next.js 16 |
| npm | 8 | Bundled with Node.js |
| Python | 3.9+ | Required only when using Gemini |
| AI API key | — | Required only for the selected provider |

---

## Setup

### 1. Clone & install Node dependencies

```bash
git clone https://github.com/YOUR_USERNAME/code-review-assistant.git
cd code-review-assistant
npm install
```

### 2. Install Python dependencies only for Gemini

```bash
pip install -r requirements.txt
```

### 3. Configure environment variables

Create `.env` from `.env.example` only if you do not already have one. Preserve existing values when adding configuration.

For Groq, configure the selected provider and its server-side key:

```env
AI_PROVIDER=groq
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=openai/gpt-oss-20b
```

> Add the real Groq key only to the server environment or ignored local `.env`. Never use a `NEXT_PUBLIC_` variable for provider credentials.

To use Gemini instead, configure its key and model, and select it:

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.8-flash
```

Gemini uses the official Google Gen AI SDK from `scripts/review_code.py`. Install `requirements.txt` in the backend environment when selecting it.

### 4. Run in development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### 5. Build for production

```bash
npm run build
npm run start
```

Run the Groq service tests with `npm test`. Run the Gemini service tests with `python -m unittest test.test_review_code`.

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `AI_PROVIDER` | — | `groq` (default) or `gemini` |
| `GROQ_API_KEY` | For Groq | Groq API key; server-side only |
| `GROQ_MODEL` | — | Model ID; defaults to `openai/gpt-oss-20b` |
| `GEMINI_API_KEY` | For Gemini | Required only when `AI_PROVIDER=gemini` |
| `GEMINI_MODEL` | — | Optional Gemini model override |
| `CODE_REVIEW_TIMEOUT_MS` | — | Provider timeout budget; defaults to 180000 ms |
| `PYTHON_PATH` | For Gemini | Python executable used by the Gemini integration |
| `VERCEL` | Automatic | Set by Vercel; used to detect unsupported Gemini subprocess execution |

---

## Groq API Key

1. Create a key in [GroqCloud](https://console.groq.com/keys).
2. Set `GROQ_API_KEY` in the server environment.
3. Set `AI_PROVIDER=groq` and choose a currently available model in `GROQ_MODEL`.

The key is used only by the Node.js backend. The Groq review path does not start Python or execute submitted source code.

## Gemini Setup

Set `AI_PROVIDER=gemini` and provide `GEMINI_API_KEY` and, optionally, `GEMINI_MODEL`. Install the Python dependencies from `requirements.txt`. The Gemini key is required only when Gemini is selected; the Groq key is not needed in this configuration.

Gemini is supported for local Python/Node deployments. Vercel serverless functions do not provide a reliable local Python executable for `child_process`, so set `AI_PROVIDER=groq` for Vercel deployments.

To switch back, set `AI_PROVIDER=groq` and configure `GROQ_API_KEY`. The application does not silently switch providers when a selected provider fails.

---

## Python on Windows 11

1. Download from [https://www.python.org/downloads/windows/](https://www.python.org/downloads/windows/)
2. ✅ Check **"Add Python to PATH"** during installation
3. Verify: open a terminal and run `python --version`
4. Install dependencies: `pip install -r requirements.txt`

If you have multiple Python versions, set `PYTHON_PATH` in `.env`:

```env
PYTHON_PATH=C:\Python312\python.exe
```

---

## API Endpoints

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/review` | Submit code for AI review |
| `POST` | `/api/explain` | Explain supported source code line by line |
| `POST` | `/api/libraries` | Analyze imports and optional dependency manifests |

Review history, editor preferences, and selected dependency manifests are held
only in page memory. Supported project manifests include `package.json`,
`requirements.txt`, `pyproject.toml`, `Cargo.toml`, `go.mod`, and `pom.xml`.
Imports observed in source are reported separately from packages declared in
dependency files; project folders are not uploaded or stored as a whole.

---

## Vercel Deployment

1. Import the GitHub repository in Vercel.
2. Use Next.js as the detected framework.
3. Keep the project root as the repository root.
4. Set `AI_PROVIDER=groq` and provide `GROQ_API_KEY` and `GROQ_MODEL` as server-side environment variables.
5. Deploy through Vercel's Git integration.

Do not upload `.env` or set `GROQ_API_KEY` with a `NEXT_PUBLIC_` prefix. The Groq provider uses no Python subprocess and is compatible with Vercel serverless functions.

---

## Project Structure

```
code-review-assistant/
├── app/
│   ├── api/[[...path]]/route.js   # API routes
│   ├── globals.css                # Global styles
│   ├── layout.js                  # Root layout
│   └── page.js                    # Main UI
├── components/ui/                 # shadcn/ui components
├── hooks/                         # React hooks
├── lib/
│   ├── llm-service.js             # Groq backend and optional Gemini bridge
│   └── utils.js                   # Utilities
├── scripts/
│   └── review_code.py             # Existing optional Gemini review script
├── .env.example                   # Template — copy to .env
├── requirements.txt               # Python dependencies
├── package.json                   # Node.js dependencies
└── README.md                      # This file
```

---

## License

MIT © Manshi Kumawat
