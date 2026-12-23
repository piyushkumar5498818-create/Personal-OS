import { GoogleGenAI, Type } from '@google/genai';
import { NextResponse } from 'next/server';
import {
  DAILY_AI_LIMIT,
  MAX_BODY_CHARS,
  MAX_NOTE_BODY_CHARS,
  MAX_PROMPT_CHARS,
  validateCopilotPayload,
} from '@/lib/ai/copilot-validation';
import { createSupabaseServerClient } from '@/lib/supabase/server';

interface CopilotJsonResponse {
  reply: string;
  proposedBody?: string;
}

// Fallback in-memory counter if ai_usage table is not yet created in Supabase
const memoryUsage = new Map<string, number>();

async function checkAndIncrementDailyLimit(userId: string): Promise<{
  allowed: boolean;
  remaining: number;
}> {
  const dayUtc = new Date().toISOString().slice(0, 10);

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from('ai_usage')
      .select('count')
      .eq('user_id', userId)
      .eq('day', dayUtc)
      .maybeSingle();

    if (!error) {
      const current = typeof data?.count === 'number' ? data.count : 0;
      if (current >= DAILY_AI_LIMIT) {
        return { allowed: false, remaining: 0 };
      }
      const nextCount = current + 1;
      await supabase
        .from('ai_usage')
        .upsert({ user_id: userId, day: dayUtc, count: nextCount });
      return {
        allowed: true,
        remaining: Math.max(0, DAILY_AI_LIMIT - nextCount),
      };
    }
  } catch {
    // Fall back to per-instance memory counter below
  }

  const key = `${userId}:${dayUtc}`;
  const current = memoryUsage.get(key) ?? 0;
  if (current >= DAILY_AI_LIMIT) {
    return { allowed: false, remaining: 0 };
  }
  const nextCount = current + 1;
  memoryUsage.set(key, nextCount);
  return {
    allowed: true,
    remaining: Math.max(0, DAILY_AI_LIMIT - nextCount),
  };
}

export async function POST(request: Request) {
  let rawText = '';
  try {
    rawText = await request.text();
  } catch {
    return NextResponse.json(
      { error: 'Unable to read request body.' },
      { status: 400 }
    );
  }

  if (rawText.length > MAX_BODY_CHARS) {
    return NextResponse.json(
      { error: `Request too large (max ${MAX_BODY_CHARS} characters).` },
      { status: 413 }
    );
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: 'Sign in to use AI.' },
      { status: 401 }
    );
  }

  const validation = validateCopilotPayload(parsedRaw);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const { prompt, history, activeNote, targetScope, workspaceSummary } =
    validation.data;

  const quota = await checkAndIncrementDailyLimit(user.id);
  if (!quota.allowed) {
    return NextResponse.json(
      {
        error: `Quota reached for today (${DAILY_AI_LIMIT} requests). Resets at 00:00 UTC.`,
      },
      { status: 429 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error('[api/ai/copilot] GEMINI_API_KEY is not configured.');
    return NextResponse.json(
      { error: 'AI is not configured on this server.' },
      { status: 503 }
    );
  }

  let wasTruncated = false;
  let scopedBody = '';
  if (activeNote) {
    if (activeNote.body.length > MAX_NOTE_BODY_CHARS) {
      scopedBody = activeNote.body.slice(0, MAX_NOTE_BODY_CHARS);
      wasTruncated = true;
    } else {
      scopedBody = activeNote.body;
    }
  }

  const systemContext = [
    'You are the built-in AI assistant inside Knowted (a single-user local-first notes & code workspace).',
    'Be concise, practical, and accurate.',
    'If the user asks you to fix, edit, refactor, comment, or rewrite the provided target text, return the updated target text in `proposedBody` AND explain the change in `reply`.',
    'If the user is only asking a question or summary without wanting edits, omit `proposedBody` (or leave it empty).',
    workspaceSummary ? `Workspace summary: ${workspaceSummary}` : '',
    activeNote
      ? `Active Note Title: ${activeNote.title}\nTarget Scope: ${targetScope}\nDetected Language: ${activeNote.language}\nTarget Text:\n${scopedBody}`
      : 'No note is currently open.',
    history.length > 0
      ? `Recent conversation:\n${history
          .map((t) => `${t.role === 'user' ? 'User' : 'Assistant'}: ${t.text}`)
          .join('\n')}`
      : '',
    `User request: ${prompt}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const primaryModel = process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash';
  const fallbackModel =
    process.env.GEMINI_MODEL_FALLBACK?.trim() || 'gemini-3.5-flash-lite';
  const modelsToTry =
    fallbackModel && fallbackModel !== primaryModel
      ? [primaryModel, fallbackModel]
      : [primaryModel];

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: 'v1beta' },
    });

    let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null =
      null;
    let lastError: unknown = null;

    for (let i = 0; i < modelsToTry.length; i += 1) {
      const model = modelsToTry[i];
      try {
        response = await ai.models.generateContent({
          model,
          contents: systemContext,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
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
                    'Optional updated target text when the user requested an edit or fix.',
                },
              },
              required: ['reply'],
            },
          },
        });
        break;
      } catch (err) {
        lastError = err;
        if (i === modelsToTry.length - 1) {
          throw err;
        }
      }
    }

    if (!response) {
      throw lastError ?? new Error('No Gemini response received.');
    }

    const modelText = response.text ?? '';
    try {
      const parsed = JSON.parse(modelText) as Partial<CopilotJsonResponse>;
      const baseReply = (parsed.reply ?? '').trim() || 'Done.';
      const reply = wasTruncated
        ? `Note was truncated to ${MAX_NOTE_BODY_CHARS.toLocaleString()} characters.\n\n${baseReply}`
        : baseReply;

      return NextResponse.json({
        reply,
        proposedBody:
          typeof parsed.proposedBody === 'string' &&
          parsed.proposedBody.trim().length > 0
            ? parsed.proposedBody
            : undefined,
      });
    } catch (parseErr) {
      console.error(
        '[api/ai/copilot] Failed to parse structured JSON response:',
        parseErr instanceof Error ? parseErr.message : 'parse error'
      );
      return NextResponse.json({
        reply: modelText.trim().slice(0, MAX_PROMPT_CHARS) || 'Done.',
        proposedBody: undefined,
      });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'unknown error';
    const lowerMsg = msg.toLowerCase();
    const status =
      msg.includes('429') ||
      msg.includes('503') ||
      msg.includes('RESOURCE_EXHAUSTED') ||
      msg.includes('UNAVAILABLE') ||
      lowerMsg.includes('quota') ||
      lowerMsg.includes('high demand')
        ? 429
        : 502;
    console.error(`[api/ai/copilot] Provider error (status ${status}):`, msg);

    if (status === 429) {
      return NextResponse.json(
        { error: 'AI is busy. Try again in a minute.' },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { error: 'AI request failed.' },
      { status: 502 }
    );
  }
}
