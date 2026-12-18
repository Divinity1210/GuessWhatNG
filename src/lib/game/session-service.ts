import {
  createSupabaseBrowserClient,
  getAuthHeaders,
} from "@/lib/supabase/client";
import { VIRAL_DEMO_QUESTIONS } from "@/lib/game/viral-engine";
import { safeLocalGet, safeLocalRemove, safeLocalSet } from "@/lib/storage";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Types

export type SessionQuestion = {
  position: number;
  question_id: string;
  questions: {
    id: string;
    title: string;
    category: string;
    type: string;
    notes?: string | null;
    question_options: {
      id: string;
      label: string;
      media_url: string | null;
      position: number;
    }[];
  };
};

export type DailyPlaysInfo = {
  used: number;
  limit: number;
  remaining: number;
  resetsAt: string;
};

export type JoinSessionResult = {
  entryId: string;
  dailyPlays?: DailyPlaysInfo;
};

export class DailyPlayLimitError extends Error {
  dailyPlays?: DailyPlaysInfo;
  constructor(message: string, dailyPlays?: DailyPlaysInfo) {
    super(message);
    this.name = "DailyPlayLimitError";
    this.dailyPlays = dailyPlays;
  }
}

function shuffleLocalOptions<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export type GameState = {
  entryId: string;
  sessionId: string;
  sessionName: string;
  endsAt: string;
  questions: SessionQuestion[];
  currentIndex: number;
  answers: Record<string, { optionId: string; responseMs: number }>;
  completed: boolean;
};

function getFallbackUserId(): string {
  if (typeof window === "undefined") return "demo-naija-player";
  try {
    const raw = safeLocalGet("gw_demo_user");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.id) return parsed.id;
    }
  } catch {
    // ignore
  }
  return "demo-naija-player";
}

// Join Session (Free to Play + Supports Replay)

export async function joinSessionWithMeta(
  sessionId: string,
  replay = false,
  knownUserId?: string,
): Promise<JoinSessionResult> {
  try {
    let userId = knownUserId;
    if (!userId) {
      const supabase = createSupabaseBrowserClient();
      const authResult = await Promise.race([
        supabase.auth.getUser(),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
      ]);
      userId = authResult?.data?.user?.id;
    }
    if (userId && UUID_RE.test(userId)) {
      const headers = await getAuthHeaders({
        "Content-Type": "application/json",
      });
      const res = await fetch("/api/game/session", {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "join",
          sessionId,
          userId,
          replay,
        }),
      });
      const json = await res.json();
      if (res.status === 429 || json?.dailyLimitReached) {
        throw new DailyPlayLimitError(
          json?.error ||
            "Daily play limit reached. Your allowance resets at 12:00 AM WAT.",
          json?.dailyPlays as DailyPlaysInfo | undefined,
        );
      }
      if (res.status === 403 || json?.sessionEnded) {
        throw new Error(
          json?.error || "This session has ended and is closed for play.",
        );
      }
      if (!res.ok && json?.error) {
        throw new Error(json.error);
      }
      if (res.ok && json.entryId) {
        safeLocalRemove(`gw_answers_${json.entryId}`);
        return {
          entryId: json.entryId as string,
          dailyPlays: json.dailyPlays as DailyPlaysInfo | undefined,
        };
      }
    }
  } catch (err) {
    if (err instanceof Error) {
      throw err;
    }
  }

  const userId = knownUserId || getFallbackUserId();
  const localEntryKey = `gw_entry_${userId}_${sessionId}`;
  if (typeof window !== "undefined") {
    const newEntryId = `local-entry-${sessionId}-${Date.now()}`;
    safeLocalSet(localEntryKey, newEntryId);
    return { entryId: newEntryId };
  }

  return { entryId: `local-entry-${sessionId}` };
}

export async function joinSession(
  sessionId: string,
  replay = false,
  knownUserId?: string,
): Promise<string> {
  const res = await joinSessionWithMeta(sessionId, replay, knownUserId);
  return res.entryId;
}

// Fetch Session Questions

export async function getSessionQuestions(
  sessionId: string,
): Promise<SessionQuestion[]> {
  try {
    const apiRes = await fetch(
      `/api/game/session?sessionId=${encodeURIComponent(sessionId)}&includeQuestions=1`,
      { cache: "no-store" },
    );
    if (apiRes.ok) {
      const apiJson = await apiRes.json();
      if (Array.isArray(apiJson.questions) && apiJson.questions.length > 0) {
        const valid = (apiJson.questions as SessionQuestion[]).filter(
          (sq) => sq.questions && Array.isArray(sq.questions.question_options),
        );
        if (valid.length > 0) {
          return valid;
        }
      }
    }
  } catch {
    // Fall through to direct Supabase query
  }

  try {
    const supabase = createSupabaseBrowserClient();

    const { data, error } = await supabase
      .from("session_questions")
      .select(`
        position,
        question_id,
        questions (
          id,
          title,
          category,
          type,
          notes,
          question_options (
            id,
            label,
            media_url,
            position
          )
        )
      `)
      .eq("session_id", sessionId)
      .order("position", { ascending: true });

    if (!error && data && data.length > 0) {
      return data.map((sq) => {
        const q = (
          Array.isArray(sq.questions) ? sq.questions[0] : sq.questions
        ) as unknown as SessionQuestion["questions"];
        return {
          ...sq,
          questions: {
            ...q,
            question_options: shuffleLocalOptions(q?.question_options ?? []),
          },
        };
      }) as unknown as SessionQuestion[];
    }
  } catch {
    // Fall through to demo questions
  }

  return VIRAL_DEMO_QUESTIONS.map((dq, idx) => ({
    position: idx + 1,
    question_id: dq.id,
    questions: {
      id: dq.id,
      title: dq.title,
      category: dq.category,
      type: "text",
      question_options: dq.options.map((o, oIdx) => ({
        id: o.id,
        label: o.label,
        media_url: null,
        position: oIdx + 1,
      })),
    },
  }));
}

// Submit Answer & Recalculate Live Leaderboard

export async function submitAnswer(
  entryId: string,
  questionId: string,
  optionId: string,
  responseMs: number,
  isLocked2x = false,
  sessionId?: string,
): Promise<{
  completed?: boolean;
  sessionEnded?: boolean;
  error?: string;
  myStats?: { rank: number; points: number; responseMs: number; prize: number } | null;
  dailyPlays?: DailyPlaysInfo;
}> {
  if (typeof window !== "undefined") {
    try {
      const raw = safeLocalGet(`gw_answers_${entryId}`);
      const map = raw ? JSON.parse(raw) : {};
      map[questionId] = { optionId, responseMs, isLocked2x };
      safeLocalSet(`gw_answers_${entryId}`, JSON.stringify(map));
    } catch {
      // Ignore corrupt local answer cache
    }
  }

  if (entryId.startsWith("local-entry-")) {
    return {};
  }

  try {
    let targetSessionId = sessionId;
    if (!targetSessionId) {
      const supabase = createSupabaseBrowserClient();
      const { data: ent } = await supabase
        .from("session_entries")
        .select("session_id")
        .eq("id", entryId)
        .maybeSingle();
      targetSessionId = ent?.session_id;
    }

    if (targetSessionId) {
      const headers = await getAuthHeaders({
        "Content-Type": "application/json",
      });
      const res = await fetch("/api/game/session", {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "answer",
          entryId,
          sessionId: targetSessionId,
          questionId,
          optionId,
          responseMs,
        }),
      });
      const json = await res.json();
      if (res.status === 403 || json?.sessionEnded) {
        return {
          sessionEnded: true,
          error: json?.error || "This session has ended and is closed for play.",
        };
      }
      if (res.ok) {
        return json;
      }
    }
  } catch {
    // Ignore
  }

  return {};
}

// Check Existing Entry

export async function getExistingEntry(sessionId: string) {
  try {
    const supabase = createSupabaseBrowserClient();
    const { data: user } = await supabase.auth.getUser();
    if (user?.user) {
      const { data } = await supabase
        .from("session_entries")
        .select("id, completed_at, total_score, total_response_ms, final_rank")
        .eq("session_id", sessionId)
        .eq("user_id", user.user.id)
        .maybeSingle();

      if (data) return data;
    }
  } catch {
    // Fall through
  }

  return null;
}

// Get Submitted Answers for an Entry

export async function getMyAnswers(entryId: string) {
  if (!entryId.startsWith("local-entry-")) {
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("answers")
        .select("question_id, option_id, response_ms")
        .eq("entry_id", entryId);

      if (!error && data && data.length > 0) {
        const map: Record<string, { optionId: string; responseMs: number; isLocked2x?: boolean }> =
          {};
        for (const a of data) {
          map[a.question_id] = { optionId: a.option_id, responseMs: a.response_ms };
        }
        return map;
      }
    } catch {
      // Fall through
    }
  }

  if (typeof window !== "undefined") {
    const raw = safeLocalGet(`gw_answers_${entryId}`);
    if (raw) {
      try {
        return JSON.parse(raw) as Record<
          string,
          { optionId: string; responseMs: number; isLocked2x?: boolean }
        >;
      } catch {
        return {};
      }
    }
  }
  return {};
}
