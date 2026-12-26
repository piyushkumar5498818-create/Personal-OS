export const MAX_BODY_CHARS = 60_000;
export const MAX_PROMPT_CHARS = 2_000;
export const MAX_REPLY_CHARS = 2_000;
export const MAX_NOTE_BODY_CHARS = 12_000;
export const MAX_HISTORY_TURNS = 6;
export const DAILY_AI_LIMIT = 50;

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface ActiveNotePayload {
  id: string;
  title: string;
  body: string;
  language: string;
}

export interface ValidatedCopilotRequest {
  prompt: string;
  history: ChatTurn[];
  activeNote: ActiveNotePayload | null;
  targetScope: 'selection' | 'code-block' | 'whole-note';
  workspaceSummary: string;
}

export type ValidationResult =
  | { ok: true; data: ValidatedCopilotRequest }
  | { ok: false; error: string };

export function validateCopilotPayload(raw: unknown): ValidationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const obj = raw as Record<string, unknown>;

  if (typeof obj.prompt !== 'string') {
    return { ok: false, error: 'Prompt must be a string.' };
  }
  const prompt = obj.prompt.trim();
  if (!prompt) {
    return { ok: false, error: 'Prompt cannot be empty.' };
  }
  if (prompt.length > MAX_PROMPT_CHARS) {
    return {
      ok: false,
      error: `Prompt exceeds maximum length of ${MAX_PROMPT_CHARS} characters.`,
    };
  }

  let history: ChatTurn[] = [];
  if (obj.history !== undefined) {
    if (!Array.isArray(obj.history)) {
      return { ok: false, error: 'History must be an array.' };
    }
    if (obj.history.length > MAX_HISTORY_TURNS) {
      return {
        ok: false,
        error: `History cannot exceed ${MAX_HISTORY_TURNS} turns.`,
      };
    }
    const parsedHistory: ChatTurn[] = [];
    for (const entry of obj.history) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        return { ok: false, error: 'Each history turn must be an object.' };
      }
      const turn = entry as Record<string, unknown>;
      if (turn.role !== 'user' && turn.role !== 'assistant') {
        return {
          ok: false,
          error: 'History turn role must be "user" or "assistant".',
        };
      }
      if (typeof turn.text !== 'string') {
        return { ok: false, error: 'History turn text must be a string.' };
      }
      parsedHistory.push({
        role: turn.role,
        text: turn.text.slice(0, MAX_PROMPT_CHARS),
      });
    }
    history = parsedHistory;
  }

  let activeNote: ActiveNotePayload | null = null;
  if (obj.activeNote !== undefined && obj.activeNote !== null) {
    if (typeof obj.activeNote !== 'object' || Array.isArray(obj.activeNote)) {
      return { ok: false, error: 'activeNote must be an object or null.' };
    }
    const note = obj.activeNote as Record<string, unknown>;
    if (
      typeof note.id !== 'string' ||
      typeof note.title !== 'string' ||
      typeof note.body !== 'string' ||
      typeof note.language !== 'string'
    ) {
      return {
        ok: false,
        error: 'activeNote fields (id, title, body, language) must be strings.',
      };
    }
    activeNote = {
      id: note.id,
      title: note.title.slice(0, 200),
      body: note.body,
      language: note.language.slice(0, 40),
    };
  }

  const rawScope = obj.targetScope;
  const targetScope =
    rawScope === 'selection' ||
    rawScope === 'code-block' ||
    rawScope === 'whole-note'
      ? rawScope
      : 'whole-note';

  const workspaceSummary =
    typeof obj.workspaceSummary === 'string'
      ? obj.workspaceSummary.slice(0, 200)
      : '';

  return {
    ok: true,
    data: {
      prompt,
      history,
      activeNote,
      targetScope,
      workspaceSummary,
    },
  };
}
