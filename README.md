# Sign Chat

Talk to ChatGPT with American Sign Language. Sign letters at your webcam, the
app transcribes them to text, sends the message to ChatGPT, and reads the
response back to you.

## Quickstart

```bash
npm install
cp .env.local.example .env.local
# edit .env.local — set OPENAI_API_KEY=sk-...
npm run dev
```

Open http://localhost:3000 and allow camera access.

## How it works

```
 [Webcam] ──► [MediaPipe HandLandmarker]  ──► 21 hand landmarks per frame
                                                  │
                                                  ▼
                                  [Fingerpose: rule-based ASL letter classifier]
                                                  │
                                                  ▼
                                  [Stability check — hold ~0.6 s to commit]
                                                  │
                                                  ▼
                                  [Sentence buffer — editable before send]
                                                  │
                                                  ▼
                       [POST /api/chat ──► OpenAI gpt-4o-mini (streaming)]
                                                  │
                                                  ▼
                          [Display response + Web Speech API speaks it]
```

Key properties:

- **Video stays in the browser.** MediaPipe runs locally via WebAssembly. Only
  the text you choose to send ever leaves your machine.
- **API key lives on the server.** `OPENAI_API_KEY` is read by the
  `/api/chat` route, never exposed to the client.
- **Streaming.** ChatGPT tokens stream back as they're produced.

## Supported gestures

| Letters | A B C D F I L V W Y |
|--|--|
| Space | open palm (5 fingers extended) |

Hold a sign steady for about 0.6 s to commit it to the buffer, then release
(change gesture or drop your hand) before the next letter.

Excluded letters either need motion (J, Z) or look too similar to neighbours
with rule-based finger-curl matching (E / M / N / S / T fist variants, U vs V).
The buffer is editable, and quick-phrase buttons cover **Hello, Yes, No,
Thank you, Please, Help, What, Where, How, Goodbye** for words that would be
slow to spell.

## Stack

- **Next.js 14** (App Router) · TypeScript · Tailwind CSS
- **`@mediapipe/tasks-vision`** — HandLandmarker, GPU-accelerated, in-browser
- **`fingerpose`** — rule-based gesture matching on landmarks
- **`openai`** SDK — `gpt-4o-mini`, streaming responses
- **Web Speech API** — text-to-speech, no extra dependency

## File layout

```
app/
  layout.tsx              Root HTML layout
  page.tsx                Loads SignChat client-side only (ssr: false)
  globals.css             Tailwind + base styles
  api/chat/route.ts       OpenAI streaming proxy

components/
  SignChat.tsx            Camera capture, recognition loop, chat UI

lib/
  asl-gestures.ts         Fingerpose GestureDescriptions for ASL letters
  sign-recognition.ts     MediaPipe init + per-frame detection
  fingerpose.d.ts         TypeScript declarations for the untyped package
```

## How the recognition loop works

`components/SignChat.tsx` runs a `requestAnimationFrame` loop that:

1. Calls `detectFrame(video, performance.now())` from `lib/sign-recognition.ts`.
2. Updates a small state machine that tracks the currently held gesture and
   how long it's been stable.
3. Once a gesture has been stable for `STABLE_FRAMES` (~0.6 s @ 30 fps), the
   character is appended to the buffer and the machine enters a `cooldown`
   state. Cooldown waits for `RELEASE_FRAMES` of a different gesture (or no
   hand) before it'll allow another emission — this prevents glitches from
   double-emitting.
4. Hand landmarks are drawn onto a `<canvas>` overlay so you can see what
   MediaPipe is tracking.

## Extending

- **More letters.** Add `GestureDescription`s in `lib/asl-gestures.ts`. Letters
  with motion (J, Z) need temporal modelling, not rule-based matching.
- **Word signs.** Wire up a hosted inference API (Roboflow, Hugging Face) for
  short video clips when the user toggles a "word mode."
- **Voice mode.** Swap Chat Completions for the OpenAI Realtime API and feed a
  synthesized voice rendering of the buffered text in as audio.
- **Tutorial overlay.** Show a reference image of each letter shape when the
  user mis-signs.

## Privacy

The webcam feed is processed entirely in your browser. No video, no images,
and no landmarks are uploaded. Only the recognized text (the prompts you
explicitly send) is transmitted to OpenAI's API.
