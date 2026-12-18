import { GoogleGenAI, Type } from '@google/genai';
import { NextResponse } from 'next/server';

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface CopilotRequestBody {
  prompt?: string;
  history?: ChatTurn[];
  activeNote?: {
    id: string;
    title: string;
    body: string;
    language: string;
  } | null;
  workspaceSummary?: string;
}

interface CopilotJsonResponse {
  reply: string;
  proposedBody?: string;
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          'GEMINI_API_KEY is missing. Add GEMINI_API_KEY=... to .env.local and restart the server.',
      },
      { status: 503 }
    );
  }

  let body: CopilotRequestBody;
  try {
    body = (await request.json()) as CopilotRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  const userPrompt = (body.prompt ?? '').trim();
  if (!userPrompt) {
    return NextResponse.json(
      { error: 'Prompt cannot be empty.' },
      { status: 400 }
    );
  }

  const activeNote = body.activeNote ?? null;
  const recentHistory = Array.isArray(body.history)
    ? body.history.slice(-6)
    : [];

  const systemContext = [
    'You are the built-in Copilot inside Personal OS (a single-user local-first notes & code workspace).',
    'Be concise, practical, and accurate.',
    'If the user asks you to fix, edit, refactor, comment, or rewrite the active note or code snippet, return the complete updated note body in `proposedBody` (preserving markdown code fences if present) AND explain the change in `reply`.',
    'If the user is only asking a question or summary without wanting edits, omit `proposedBody` (or leave it empty).',
    body.workspaceSummary ? `Workspace stats: ${body.workspaceSummary}` : '',
    activeNote
      ? `Active Note Title: ${activeNote.title}\nDetected Language: ${activeNote.language}\nActive Note Body:\n${activeNote.body.slice(0, 12000)}`
      : 'No note is currently open.',
    recentHistory.length > 0
      ? `Recent conversation:\n${recentHistory
          .map((t) => `${t.role === 'user' ? 'User' : 'Copilot'}: ${t.text}`)
          .join('\n')}`
      : '',
    `User request: ${userPrompt}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: 'v1beta' },
    });

    const candidateModels = [
      'gemini-2.5-flash',
      'gemini-3-flash-preview',
      'gemini-flash-latest',
    ];

    let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null =
      null;
    let lastError: unknown = null;

    for (const model of candidateModels) {
      try {
        response = await ai.models.generateContent({
          model,
          contents: systemContext,
          config: {
            responseMimeType: 'application/json',
            responseJsonSchema: {
              type: Type.OBJECT,
              properties: {
                reply: {
                  type: Type.STRING,
                  description:
                    'Clear, concise explanation, answer, or summary for the user.',
                },
                proposedBody: {
                  type: Type.STRING,
                  description:
                    'Optional full updated note body when the user requested a code/text edit or fix.',
                },
              },
              required: ['reply'],
            },
          },
        });
        break;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (!msg.includes('404') && !msg.includes('NOT_FOUND')) {
          throw err;
        }
      }
    }

    if (!response) {
      throw lastError ?? new Error('No supported Gemini model available.');
    }

    const parsed = JSON.parse(
      response.text ?? '{}'
    ) as Partial<CopilotJsonResponse>;

    return NextResponse.json({
      reply: (parsed.reply ?? '').trim() || 'Done.',
      proposedBody:
        parsed.proposedBody && parsed.proposedBody.trim().length > 0
          ? parsed.proposedBody
          : undefined,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : 'Gemini Copilot request failed.',
      },
      { status: 502 }
    );
  }
}
