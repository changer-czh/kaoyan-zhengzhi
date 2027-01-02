export type PkSeat = 'A' | 'B';

export interface PkConfig {
  roomCode: string;
  seat: PkSeat;
  nickname: string;
  badge: string;
}

export interface PkDailyStatRemote {
  seat: PkSeat;
  study_date: string;
  questions: number;
  correct: number;
  lectures: number;
  quizzes: number;
  xp: number;
}

export interface PkMemberRemote {
  seat: PkSeat;
  nickname: string;
  badge: string;
  streak: number;
  total_answered: number;
  total_correct: number;
  quiz_scores: Record<string, number>;
  updated_at: string;
}

export interface PkNudgeRemote {
  id: string;
  from_seat: PkSeat;
  to_seat: PkSeat;
  from_nickname: string;
  study_date: string;
  message: string;
  created_at: string;
}

export interface PkRoomState {
  members: PkMemberRemote[];
  daily_stats: PkDailyStatRemote[];
  unread_nudges: PkNudgeRemote[];
  server_time?: string;
}

export interface PkDayPayload {
  study_date: string;
  questions: number;
  correct: number;
  lectures: number;
  quizzes: number;
  xp: number;
}

export function getPartnerSeat(seat: PkSeat): PkSeat {
  return seat === 'A' ? 'B' : 'A';
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMondayDateKey(date = new Date()): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const jsDay = d.getDay(); // 0=Sun..6=Sat
  const mondayOffset = (jsDay + 6) % 7;
  d.setDate(d.getDate() - mondayOffset);
  return formatLocalDateKey(d);
}

export function shiftDateKey(key: string, deltaDays: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + deltaDays);
  return formatLocalDateKey(d);
}

export function getWeekDateKeys(mondayKey: string): string[] {
  return Array.from({ length: 7 }, (_, i) => shiftDateKey(mondayKey, i));
}

export function formatShortMD(key: string): string {
  const [, m, d] = key.split('-').map(Number);
  return `${m}/${d}`;
}

export function formatChineseMD(key: string): string {
  const [, m, d] = key.split('-').map(Number);
  return `${m}月${d}日`;
}

export function formatWeekRange(mondayKey: string): string {
  const sundayKey = shiftDateKey(mondayKey, 6);
  return `${formatShortMD(mondayKey)}–${formatShortMD(sundayKey)}`;
}
