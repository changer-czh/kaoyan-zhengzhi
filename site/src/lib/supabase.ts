import type { PkDayPayload, PkRoomState, PkSeat } from '../data/pk';

// Public client configuration (safe publishable key only — never embed secret/service_role keys)
export const SUPABASE_URL = 'https://zinqajgagnuuyeatmwss.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_sTuasP6nPLsyRzG3NqPcsg_jp9AmuUG';

export function isSupabaseConfigured(): boolean {
  return (
    SUPABASE_URL.startsWith('https://') &&
    !SUPABASE_URL.includes('__SUPABASE_URL__') &&
    SUPABASE_PUBLISHABLE_KEY.length > 10 &&
    !SUPABASE_PUBLISHABLE_KEY.includes('__SUPABASE_PUBLISHABLE_KEY__')
  );
}

async function callRpc<T>(fnName: string, body: Record<string, unknown>): Promise<T> {
  if (!isSupabaseConfigured()) {
    throw new Error('云同步服务尚未配置完成');
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      let msg = `同步失败 (${res.status})`;
      try {
        const errJson = (await res.json()) as { message?: string };
        if (errJson?.message) msg = errJson.message;
      } catch {
        // Ignore parse failure
      }
      throw new Error(msg);
    }
    const text = await res.text();
    if (!text) return undefined as T;
    return JSON.parse(text) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export interface SyncMemberInput {
  roomCode: string;
  seat: PkSeat;
  nickname: string;
  badge: string;
  streak: number;
  totalAnswered: number;
  totalCorrect: number;
  quizScores: Record<string, number>;
  recentDays: PkDayPayload[];
}

export async function syncMemberToRoom(input: SyncMemberInput): Promise<PkRoomState> {
  return callRpc<PkRoomState>('pk_sync_member', {
    p_room_code: input.roomCode,
    p_seat: input.seat,
    p_nickname: input.nickname,
    p_badge: input.badge,
    p_streak: input.streak,
    p_total_answered: input.totalAnswered,
    p_total_correct: input.totalCorrect,
    p_quiz_scores: input.quizScores,
    p_recent_days: input.recentDays,
  });
}

export async function fetchRoomState(roomCode: string, seat: PkSeat): Promise<PkRoomState> {
  return callRpc<PkRoomState>('pk_fetch_room', {
    p_room_code: roomCode,
    p_seat: seat,
  });
}

export async function sendNudge(
  roomCode: string,
  fromSeat: PkSeat,
  fromNickname: string,
  studyDate: string,
  message: string
): Promise<PkRoomState> {
  return callRpc<PkRoomState>('pk_send_nudge', {
    p_room_code: roomCode,
    p_from_seat: fromSeat,
    p_from_nickname: fromNickname,
    p_study_date: studyDate,
    p_message: message,
  });
}

export async function ackNudges(roomCode: string, toSeat: PkSeat): Promise<void> {
  await callRpc<void>('pk_ack_nudges', {
    p_room_code: roomCode,
    p_to_seat: toSeat,
  });
}
