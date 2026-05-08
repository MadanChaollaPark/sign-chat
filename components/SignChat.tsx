'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  initRecognizer,
  detectFrame,
  HAND_CONNECTIONS,
  type RecognitionResult,
} from '@/lib/sign-recognition';
import { SUPPORTED_LETTERS } from '@/lib/asl-gestures';

type Message = { role: 'user' | 'assistant'; content: string };

const STABLE_FRAMES = 18; // ~600ms at ~30fps before a sign is committed
const RELEASE_FRAMES = 5; // ~165ms of "different gesture" required before next emission

const QUICK_PHRASES = [
  'Hello',
  'Yes',
  'No',
  'Thank you',
  'Please',
  'Help',
  'What',
  'Where',
  'How',
  'Goodbye',
];

interface EmissionState {
  mode: 'ready' | 'cooldown';
  stableGesture: string | null;
  framesStable: number;
  emittedGesture: string | null;
  releaseFrames: number;
}

export default function SignChat() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');

  const [currentGesture, setCurrentGesture] = useState<string | null>(null);
  const [confidence, setConfidence] = useState(0);
  const [stableProgress, setStableProgress] = useState(0);

  const [buffer, setBuffer] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);

  const stateRef = useRef<EmissionState>({
    mode: 'ready',
    stableGesture: null,
    framesStable: 0,
    emittedGesture: null,
    releaseFrames: 0,
  });

  const transcriptRef = useRef<HTMLDivElement>(null);

  const appendChar = useCallback((ch: string) => {
    setBuffer((b) => b + ch);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;

    async function setup() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: 'user' },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        await initRecognizer();
        if (cancelled) return;

        setStatus('ready');
        rafRef.current = requestAnimationFrame(tick);
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        setErrorMsg(msg);
        setStatus('error');
      }
    }

    function tick() {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2) {
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      const result = detectFrame(video, performance.now());

      setCurrentGesture(result.gesture);
      setConfidence(result.confidence);

      drawOverlay(canvas, video, result);

      const s = stateRef.current;
      if (s.mode === 'ready') {
        if (result.gesture && result.gesture === s.stableGesture) {
          s.framesStable += 1;
        } else {
          s.stableGesture = result.gesture;
          s.framesStable = result.gesture ? 1 : 0;
        }

        setStableProgress(
          result.gesture ? Math.min(1, s.framesStable / STABLE_FRAMES) : 0
        );

        if (result.gesture && s.framesStable >= STABLE_FRAMES) {
          const ch = result.gesture === '␣' ? ' ' : result.gesture;
          appendChar(ch);
          s.mode = 'cooldown';
          s.emittedGesture = result.gesture;
          s.releaseFrames = 0;
        }
      } else {
        // cooldown — wait for the user to release / change gesture
        if (result.gesture === s.emittedGesture) {
          s.releaseFrames = 0;
        } else {
          s.releaseFrames += 1;
          if (s.releaseFrames >= RELEASE_FRAMES) {
            s.mode = 'ready';
            s.stableGesture = result.gesture;
            s.framesStable = result.gesture ? 1 : 0;
            s.emittedGesture = null;
            s.releaseFrames = 0;
          }
        }
        setStableProgress(0);
      }

      rafRef.current = requestAnimationFrame(tick);
    }

    setup();

    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      const video = videoRef.current;
      if (video?.srcObject) {
        (video.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
        video.srcObject = null;
      }
      if ('speechSynthesis' in window) speechSynthesis.cancel();
    };
  }, [appendChar]);

  // Auto-scroll transcript on new content
  useEffect(() => {
    const el = transcriptRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  function drawOverlay(
    canvas: HTMLCanvasElement,
    video: HTMLVideoElement,
    result: RecognitionResult
  ) {
    if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
    if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!result.landmarks) return;

    const W = canvas.width;
    const H = canvas.height;

    ctx.strokeStyle = 'rgba(16, 185, 129, 0.9)';
    ctx.lineWidth = 3;
    for (const [a, b] of HAND_CONNECTIONS) {
      const p1 = result.landmarks[a];
      const p2 = result.landmarks[b];
      if (!p1 || !p2) continue;
      ctx.beginPath();
      ctx.moveTo(p1.x * W, p1.y * H);
      ctx.lineTo(p2.x * W, p2.y * H);
      ctx.stroke();
    }
    ctx.fillStyle = '#fde047';
    for (const p of result.landmarks) {
      ctx.beginPath();
      ctx.arc(p.x * W, p.y * H, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  async function handleSend() {
    const text = buffer.trim();
    if (!text || streaming) return;

    const userMsg: Message = { role: 'user', content: text };
    const history = [...messages, userMsg];
    setMessages([...history, { role: 'assistant', content: '' }]);
    setBuffer('');
    setStreaming(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history }),
      });
      if (!res.ok || !res.body) {
        const errText = await res.text().catch(() => `HTTP ${res.status}`);
        throw new Error(errText || `HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let assistantText = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        assistantText += decoder.decode(value, { stream: true });
        setMessages([...history, { role: 'assistant', content: assistantText }]);
      }

      if (ttsEnabled && assistantText) speak(assistantText);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setMessages((prev) => {
        const trimmed = prev.slice(0, -1);
        return [...trimmed, { role: 'assistant', content: `[error: ${msg}]` }];
      });
    } finally {
      setStreaming(false);
    }
  }

  function speak(text: string) {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.0;
    u.pitch = 1.0;
    speechSynthesis.speak(u);
  }

  function insertPhrase(phrase: string) {
    setBuffer((b) => (b ? `${b} ${phrase}` : phrase));
  }

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-7xl mx-auto">
      <header className="mb-4 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Sign Chat</h1>
          <p className="text-sm text-neutral-400">
            Sign with your hand to chat with ChatGPT
          </p>
        </div>
        <label className="text-sm flex items-center gap-2 select-none">
          <input
            type="checkbox"
            checked={ttsEnabled}
            onChange={(e) => setTtsEnabled(e.target.checked)}
          />
          Speak responses
        </label>
      </header>

      <div className="grid md:grid-cols-2 gap-4">
        <section className="space-y-3">
          <div className="relative bg-black rounded-lg overflow-hidden aspect-[4/3]">
            <video
              ref={videoRef}
              playsInline
              muted
              className="absolute inset-0 w-full h-full object-cover scale-x-[-1]"
            />
            <canvas
              ref={canvasRef}
              className="absolute inset-0 w-full h-full scale-x-[-1] pointer-events-none"
            />
            {status === 'loading' && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-sm">
                Loading model & camera…
              </div>
            )}
            {status === 'error' && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/85 text-red-300 text-sm p-4 text-center">
                {errorMsg || 'Unable to start camera'}
              </div>
            )}

            <div className="absolute top-2 left-2 bg-black/60 backdrop-blur rounded px-2 py-1.5 text-xs">
              <div>
                Detected:{' '}
                <span className="font-mono text-emerald-300">
                  {currentGesture === '␣' ? 'SPACE' : currentGesture ?? '—'}
                </span>
                {currentGesture && (
                  <span className="text-neutral-400">
                    {' '}
                    ({Math.round(confidence * 100)}%)
                  </span>
                )}
              </div>
              <div className="mt-1 h-1 w-32 bg-neutral-700 rounded overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-[width] duration-75"
                  style={{ width: `${stableProgress * 100}%` }}
                />
              </div>
            </div>
          </div>

          <div className="text-xs text-neutral-400 leading-relaxed">
            <div>
              <span className="text-neutral-200">Supported letters:</span>{' '}
              <span className="font-mono">{SUPPORTED_LETTERS.join(' ')}</span>
            </div>
            <div>
              <span className="text-neutral-200">Open palm</span> = space.{' '}
              Hold a sign for ~0.6s to commit, then release before the next.
            </div>
          </div>

          <div>
            <div className="text-xs text-neutral-500 mb-1">Quick phrases</div>
            <div className="flex flex-wrap gap-1">
              {QUICK_PHRASES.map((p) => (
                <button
                  key={p}
                  onClick={() => insertPhrase(p)}
                  className="px-2 py-1 text-xs bg-neutral-800 hover:bg-neutral-700 rounded"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <div
            ref={transcriptRef}
            className="flex-1 min-h-[300px] max-h-[60vh] overflow-y-auto bg-neutral-900 rounded-lg p-4 space-y-3"
          >
            {messages.length === 0 && (
              <p className="text-sm text-neutral-500">
                Your conversation will appear here.
              </p>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                className={`text-sm whitespace-pre-wrap ${
                  m.role === 'user' ? 'text-emerald-300' : 'text-neutral-100'
                }`}
              >
                <span className="text-[10px] uppercase tracking-wider text-neutral-500 mr-2">
                  {m.role}
                </span>
                {m.content}
                {m.role === 'assistant' &&
                  streaming &&
                  i === messages.length - 1 && (
                    <span className="inline-block w-2 h-4 bg-neutral-400 ml-1 align-middle animate-pulse" />
                  )}
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <textarea
              value={buffer}
              onChange={(e) => setBuffer(e.target.value)}
              placeholder="Buffered text — sign or type, then send"
              rows={2}
              className="w-full bg-neutral-900 border border-neutral-700 rounded p-2 text-sm font-mono focus:outline-none focus:border-emerald-500"
            />
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setBuffer((b) => b.slice(0, -1))}
                className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 rounded text-sm"
              >
                ⌫ Backspace
              </button>
              <button
                onClick={() => setBuffer('')}
                className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 rounded text-sm"
              >
                Clear
              </button>
              <button
                onClick={handleSend}
                disabled={!buffer.trim() || streaming}
                className="ml-auto px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-neutral-800 disabled:text-neutral-500 rounded text-sm font-medium"
              >
                {streaming ? 'Thinking…' : 'Send'}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
