import OpenAI from 'openai';

export const runtime = 'nodejs';

const SYSTEM_PROMPT = `The user is communicating via American Sign Language transcribed to text. Their input may contain:
- ASL gloss grammar that omits articles and reorders words (e.g., "YOU NAME WHAT?" means "What is your name?")
- Misspellings or missing letters from imperfect fingerspelling recognition
- Missing punctuation and capitalization

Interpret the user's intent charitably. If a word looks misspelled, infer the most likely meaning. Respond in clear, plain English suitable for being read aloud by a screen reader. Keep responses concise (1-3 sentences) unless the user asks for more detail.`;

type Msg = { role: 'user' | 'assistant'; content: string };

export async function POST(req: Request) {
  if (!process.env.OPENAI_API_KEY) {
    return new Response('OPENAI_API_KEY not configured', { status: 500 });
  }

  let body: { messages?: Msg[] };
  try {
    body = await req.json();
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  const messages = body.messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    return new Response('messages required', { status: 400 });
  }

  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    stream: true,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      ...messages.map((m) => ({ role: m.role, content: m.content })),
    ],
  });

  const encoder = new TextEncoder();
  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of completion) {
          const text = chunk.choices[0]?.delta?.content ?? '';
          if (text) controller.enqueue(encoder.encode(text));
        }
        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
  });

  return new Response(readable, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache',
    },
  });
}
