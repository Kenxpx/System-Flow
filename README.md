# Nervide

Graph-first collaborative system design workspace for interview prep, architecture reviews, and AI-assisted design walkthroughs.

Live app: [https://nervide.vercel.app](https://nervide.vercel.app)

## What this is

Nervide is a visual system design studio built with Next.js, React Flow, Yjs, and Gemini. It is designed for system design rounds where you want to:

- sketch architecture quickly on a clean graph canvas
- collaborate live with another person using a shared room link
- ask an LLM normal chat-style questions about the current graph
- generate deeper copilot suggestions for architecture, APIs, scaling, tradeoffs, and failure handling
- run the current design and get a concise run summary with strengths, risks, and next actions

This repository is the codebase for the Nervide product. The GitHub repo name is `System-Flow`, but the in-app product name is `Nervide`.

## Core features

- Graph-first canvas with system design node types such as client, gateway, service, database, cache, queue, worker, auth, monitoring, and note
- Near full-screen focus mode so the graph stays central
- Live room-based collaboration powered by Yjs and WebRTC
- Gemini-backed chat experience that behaves like a normal LLM assistant
- Context-aware AI suggestions based on the brief, graph structure, selected node, and recent conversation
- Run flow that generates a structured run summary
- Built-in fallback heuristics when Gemini is not configured
- Template-driven starting points for common interview-style system design scenarios

## Tech stack

- Next.js 16 App Router
- React 19
- TypeScript
- React Flow (`@xyflow/react`)
- Yjs + `y-webrtc`
- Gemini API via Google Generative Language REST API
- Tailwind CSS 4
- Lucide icons

## Product workflow

1. Open the app.
2. A room ID is created automatically in the URL as `?room=...`.
3. Build or edit the architecture graph.
4. Share the room link to collaborate live.
5. Use the AI chat for normal conversation.
6. Use the copilot panel to refine architecture, zoom into a node, or run the current graph.
7. Review the generated run summary, gaps, tradeoffs, and next actions.

## Project structure

```text
src/
  app/
    api/
      chat/route.ts        # Gemini-backed chat endpoint
      copilot/route.ts     # Gemini-backed copilot + run summary endpoint
    globals.css            # Global styles and visual system
    layout.tsx             # App metadata and fonts
    page.tsx               # Root route entry
  components/
    flow-node.tsx          # Custom graph node UI
    kenx-studio-shell.tsx  # Client-only loading shell
    kenx-studio.tsx        # Main workspace UI and interaction logic
  lib/
    chat.ts                # Chat context building and heuristic fallback
    copilot.ts             # Copilot payload shaping and fallback logic
    diagram-data.ts        # Templates, node factories, reports, run summary types
    gemini.ts              # Gemini JSON generation helper
```

## Local development

### Prerequisites

- Node.js 20 or newer
- npm
- A Gemini API key if you want real LLM responses

### Setup

```bash
git clone https://github.com/Kenxpx/System-Flow.git
cd System-Flow
npm install
```

Create a local env file:

```bash
cp .env.example .env.local
```

On PowerShell, you can also use:

```powershell
Copy-Item .env.example .env.local
```

Set the environment variables in `.env.local`:

```env
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-2.5-flash
```

Start the app:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment variables

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Yes for real LLM responses | none | Enables Gemini-backed chat and copilot |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Controls which Gemini model the API routes call |

If `GEMINI_API_KEY` is missing, the app still runs, but the AI layer falls back to built-in heuristic responses.

## Available scripts

```bash
npm run dev
npm run build
npm run start
npm run lint
```

## How AI works

### Chat API

`src/app/api/chat/route.ts`

The chat endpoint builds context from:

- the interview brief
- the current nodes and edges
- the currently selected node
- recent chat history
- a graph context digest and conversation memory

It then asks Gemini for structured JSON with:

- `answer`
- `bullets`
- `followUps`

If Gemini is unavailable, it falls back to the local heuristic response builder in `src/lib/chat.ts`.

### Copilot API

`src/app/api/copilot/route.ts`

The copilot endpoint supports deeper architecture help, including:

- refined brief
- architecture guidance
- API design notes
- scaling plan
- node-specific advice
- interview talk track
- interviewer questions
- failure scenarios
- tradeoffs
- verification checks
- build order
- run summary

If Gemini is unavailable, it falls back to the heuristic builder in `src/lib/copilot.ts`.

## Collaboration model

Collaboration is handled client-side with Yjs and `y-webrtc`.

- each room is keyed by the `room` query parameter
- snapshots are stored in Yjs and mirrored to local storage
- sharing the same room link lets multiple participants work on the same graph

For the best collaboration experience:

- use the same exact `?room=` URL across participants
- use a modern browser with WebRTC enabled
- prefer HTTPS when sharing the live deployment

## Deployment

This app is designed to run as a standard Next.js server deployment.

### Deploy on Vercel

1. Import the repository into Vercel.
2. Add the required environment variables:
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL`
3. Deploy.

The project already uses the standard Next.js scripts required for deployment:

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start"
  }
}
```

### Production checklist

- Set `GEMINI_API_KEY`
- Keep `GEMINI_MODEL=gemini-2.5-flash` or switch to another supported Gemini model
- Verify `/api/chat` and `/api/copilot` return `source: "gemini"`
- Open the live app once and confirm the graph renders and room sharing works

## Troubleshooting

### AI is responding with fallback answers

Make sure `GEMINI_API_KEY` is set in your runtime environment. If it is missing, the app intentionally falls back to heuristic responses.

### The graph or collaboration state looks stale

Refresh the browser and reopen the same `?room=` URL. The app syncs a room snapshot through Yjs and local storage.

### The UI loads but chat fails

Check the network requests to:

- `/api/chat`
- `/api/copilot`

If either route returns a non-200 response, verify your environment variables and deployment logs.

## Why this project exists

Most whiteboard-style system design tools are either too generic, too heavy, or disconnected from the interview flow. Nervide is meant to be a focused workspace where the graph, the explanation, and the AI assistance all stay in one place.

## License

No license file is currently included in this repository. Add one if you want to make reuse terms explicit.
