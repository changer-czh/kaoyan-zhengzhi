import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_PALETTE, PALETTE_MAP } from '../data/palettes';
import type { PkConfig, PkDayPayload } from '../data/pk';
import type { FontScale, MasteryLevel, PaletteId, StudyMode, ThemeMode } from '../data/types';

export type OptionKey = 'A' | 'B' | 'C' | 'D';

export interface QuestionAttempt {
  selected: OptionKey[];
  isCorrect: boolean;
  submittedAt: number;
}

export interface DailyActivityEntry {
  questions: number;
  correct: number;
  lectures: number;
  quizzes: number;
  xp: number;
  questionResults?: Record<string, boolean>;
  quizBonuses?: Record<string, number>;
}

export interface LastSession {
  kind: 'lecture' | 'set';
  id: string;
  label: string;
  sublabel: string;
  mode?: StudyMode;
}

export interface StudyState {
  version: number;
  theme: ThemeMode;
  palette: PaletteId;
  fontScale: FontScale;
  examDate: string;
  examLabel: string;
  attempts: Record<string, QuestionAttempt>;
  wrongIds: string[];
  bookmarks: string[];
  mastery: Record<string, MasteryLevel>;
  notes: Record<string, string>;
  setPositions: Record<string, number>;
  quizBestScores: Record<string, number>;
  readLectures: string[];
  dailyActivity: Record<string, DailyActivityEntry>;
  lectureReadDays: Record<string, string[]>;
  pkConfig: PkConfig | null;
  lastSession: LastSession | null;
}

const STORAGE_KEY = 'kaoyan-zhengzhi-study-v1';

export const DEFAULT_EXAM_DATE = '2027-12-18';
export const DEFAULT_EXAM_LABEL = '2028 考研初试';

const DEFAULT_STATE: StudyState = {
  version: 4,
  theme: 'light',
  palette: DEFAULT_PALETTE,
  fontScale: 'md',
  examDate: DEFAULT_EXAM_DATE,
  examLabel: DEFAULT_EXAM_LABEL,
  attempts: {},
  wrongIds: [],
  bookmarks: [],
  mastery: {},
  notes: {},
  setPositions: {},
  quizBestScores: {},
  readLectures: [],
  dailyActivity: {},
  lectureReadDays: {},
  pkConfig: null,
  lastSession: null,
};

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeDailyXp(entry: Partial<DailyActivityEntry>): number {
  let qXp = 0;
  if (entry.questionResults && Object.keys(entry.questionResults).length > 0) {
    for (const ok of Object.values(entry.questionResults)) {
      qXp += ok ? 3 : 1;
    }
  } else {
    const questions = entry.questions ?? 0;
    const correct = entry.correct ?? 0;
    if (entry.correct !== undefined) {
      qXp += correct * 3 + Math.max(0, questions - correct) * 1;
    } else {
      qXp += questions * 2;
    }
  }

  const lXp = (entry.lectures ?? 0) * 5;

  let zXp = 0;
  if (entry.quizBonuses && Object.keys(entry.quizBonuses).length > 0) {
    for (const pts of Object.values(entry.quizBonuses)) {
      zXp += pts;
    }
  } else {
    zXp += (entry.quizzes ?? 0) * 15;
  }

  return qXp + lXp + zXp;
}

function emptyDailyEntry(): DailyActivityEntry {
  return {
    questions: 0,
    correct: 0,
    lectures: 0,
    quizzes: 0,
    xp: 0,
    questionResults: {},
    quizBonuses: {},
  };
}

function normalizeDailyActivity(
  raw: Record<string, Partial<DailyActivityEntry>> | undefined,
  attempts: Record<string, QuestionAttempt>
): Record<string, DailyActivityEntry> {
  const result: Record<string, DailyActivityEntry> = {};

  if (raw && Object.keys(raw).length > 0) {
    for (const [dateKey, entry] of Object.entries(raw)) {
      if (!entry || typeof entry !== 'object') continue;
      const questionResults = entry.questionResults ?? undefined;
      const quizBonuses = entry.quizBonuses ?? undefined;
      const questions =
        questionResults && Object.keys(questionResults).length > 0
          ? Object.keys(questionResults).length
          : entry.questions ?? 0;
      const correct =
        questionResults && Object.keys(questionResults).length > 0
          ? Object.values(questionResults).filter(Boolean).length
          : entry.correct ?? 0;
      const lectures = entry.lectures ?? 0;
      const quizzes =
        quizBonuses && Object.keys(quizBonuses).length > 0
          ? Object.keys(quizBonuses).length
          : entry.quizzes ?? 0;
      const normalized: DailyActivityEntry = {
        questions,
        correct,
        lectures,
        quizzes,
        xp: 0,
        questionResults,
        quizBonuses,
      };
      normalized.xp = computeDailyXp(normalized);
      result[dateKey] = normalized;
    }
    return result;
  }

  // Backfill from historical attempts when migrating older saves
  for (const [qId, att] of Object.entries(attempts)) {
    if (!att || typeof att.submittedAt !== 'number') continue;
    const key = getLocalDateKey(new Date(att.submittedAt));
    const entry = result[key] ?? emptyDailyEntry();
    const prevResults = { ...(entry.questionResults ?? {}) };
    prevResults[qId] = prevResults[qId] === true ? true : Boolean(att.isCorrect);
    const updated: DailyActivityEntry = {
      ...entry,
      questionResults: prevResults,
      questions: Object.keys(prevResults).length,
      correct: Object.values(prevResults).filter(Boolean).length,
    };
    updated.xp = computeDailyXp(updated);
    result[key] = updated;
  }

  return result;
}

export function computeStreak(dailyActivity: Record<string, DailyActivityEntry>): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const getTotal = (d: Date) => {
    const e = dailyActivity[getLocalDateKey(d)];
    return (e?.questions ?? 0) + (e?.lectures ?? 0) + (e?.quizzes ?? 0);
  };
  let s = 0;
  const cursor = new Date(today);
  if (getTotal(cursor) === 0) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (getTotal(cursor) > 0) {
    s += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return s;
}

export function buildSyncDays(
  dailyActivity: Record<string, DailyActivityEntry>,
  daysCount = 35
): PkDayPayload[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const out: PkDayPayload[] = [];
  for (let i = daysCount - 1; i >= 0; i--) {
    const cur = new Date(today);
    cur.setDate(today.getDate() - i);
    const key = getLocalDateKey(cur);
    const e = dailyActivity[key];
    if (!e) continue;
    const total = (e.questions ?? 0) + (e.lectures ?? 0) + (e.quizzes ?? 0);
    if (total <= 0 && (e.xp ?? 0) <= 0) continue;
    out.push({
      study_date: key,
      questions: e.questions ?? 0,
      correct: e.correct ?? 0,
      lectures: e.lectures ?? 0,
      quizzes: e.quizzes ?? 0,
      xp: e.xp ?? computeDailyXp(e),
    });
  }
  return out;
}

export function buildSyncPayload(state: StudyState) {
  const allAttempts = Object.values(state.attempts);
  const totalAnswered = allAttempts.length;
  const totalCorrect = allAttempts.filter((a) => a.isCorrect).length;
  return {
    streak: computeStreak(state.dailyActivity),
    totalAnswered,
    totalCorrect,
    quizScores: state.quizBestScores,
    recentDays: buildSyncDays(state.dailyActivity, 35),
  };
}

function loadState(): StudyState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<StudyState>;
    const attempts = parsed.attempts ?? {};
    const dailyActivity = normalizeDailyActivity(
      parsed.dailyActivity as Record<string, Partial<DailyActivityEntry>> | undefined,
      attempts
    );

    const pkRaw = parsed.pkConfig;
    const pkConfig: PkConfig | null =
      pkRaw &&
      typeof pkRaw === 'object' &&
      typeof pkRaw.roomCode === 'string' &&
      (pkRaw.seat === 'A' || pkRaw.seat === 'B') &&
      typeof pkRaw.nickname === 'string'
        ? {
            roomCode: pkRaw.roomCode.trim(),
            seat: pkRaw.seat,
            nickname: pkRaw.nickname.trim(),
            badge: (pkRaw.badge || pkRaw.nickname.slice(0, 1) || '研').trim().slice(0, 2),
          }
        : null;

    return {
      ...DEFAULT_STATE,
      ...parsed,
      version: 4,
      palette:
        typeof parsed.palette === 'string' && parsed.palette in PALETTE_MAP
          ? (parsed.palette as PaletteId)
          : DEFAULT_PALETTE,
      examDate:
        typeof parsed.examDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.examDate)
          ? parsed.examDate
          : DEFAULT_EXAM_DATE,
      examLabel:
        typeof parsed.examLabel === 'string' && parsed.examLabel.trim()
          ? parsed.examLabel.trim()
          : DEFAULT_EXAM_LABEL,
      attempts,
      wrongIds: Array.isArray(parsed.wrongIds) ? parsed.wrongIds : [],
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      mastery: parsed.mastery ?? {},
      notes: parsed.notes ?? {},
      setPositions: parsed.setPositions ?? {},
      quizBestScores: parsed.quizBestScores ?? {},
      readLectures: Array.isArray(parsed.readLectures) ? parsed.readLectures : [],
      dailyActivity,
      lectureReadDays: parsed.lectureReadDays ?? {},
      pkConfig,
      lastSession: parsed.lastSession ?? null,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function useStudyStore() {
  const [state, setState] = useState<StudyState>(() => loadState());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors in private mode
    }
  }, [state]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
    document.documentElement.setAttribute('data-palette', state.palette);
    document.documentElement.setAttribute('data-font-scale', state.fontScale);

    const meta = PALETTE_MAP[state.palette] ?? PALETTE_MAP[DEFAULT_PALETTE];
    const barColor = state.theme === 'dark' ? meta.darkThemeColor : meta.lightThemeColor;
    const themeMetas = document.querySelectorAll('meta[name="theme-color"]');
    if (themeMetas.length > 0) {
      themeMetas.forEach((el) => el.setAttribute('content', barColor));
    } else {
      const m = document.createElement('meta');
      m.name = 'theme-color';
      m.content = barColor;
      document.head.appendChild(m);
    }
  }, [state.theme, state.palette, state.fontScale]);

  const setTheme = useCallback((theme: ThemeMode) => {
    setState((prev) => ({ ...prev, theme }));
  }, []);

  const setPalette = useCallback((palette: PaletteId) => {
    setState((prev) => ({ ...prev, palette }));
  }, []);

  const setFontScale = useCallback((fontScale: FontScale) => {
    setState((prev) => ({ ...prev, fontScale }));
  }, []);

  const setExamGoal = useCallback((examDate: string, examLabel: string) => {
    setState((prev) => ({
      ...prev,
      examDate: /^\d{4}-\d{2}-\d{2}$/.test(examDate) ? examDate : prev.examDate,
      examLabel: examLabel.trim() || DEFAULT_EXAM_LABEL,
    }));
  }, []);

  const setPkConfig = useCallback((pkConfig: PkConfig) => {
    setState((prev) => ({
      ...prev,
      pkConfig: {
        roomCode: pkConfig.roomCode.trim(),
        seat: pkConfig.seat,
        nickname: pkConfig.nickname.trim(),
        badge: (pkConfig.badge || pkConfig.nickname.slice(0, 1) || '研').trim().slice(0, 2),
      },
    }));
  }, []);

  const clearPkConfig = useCallback(() => {
    setState((prev) => ({ ...prev, pkConfig: null }));
  }, []);

  const recordAttempt = useCallback(
    (questionId: string, selected: OptionKey[], isCorrect: boolean) => {
      setState((prev) => {
        const nextWrong = new Set(prev.wrongIds);
        if (!isCorrect) {
          nextWrong.add(questionId);
        }
        const today = getLocalDateKey();
        const prevEntry = prev.dailyActivity[today] ?? emptyDailyEntry();
        const prevResults = { ...(prevEntry.questionResults ?? {}) };
        // Anti-farming: same question counts once per day; upgrading wrong -> right earns +3 total
        prevResults[questionId] = prevResults[questionId] === true ? true : isCorrect;

        const nextEntry: DailyActivityEntry = {
          ...prevEntry,
          questionResults: prevResults,
          questions: Object.keys(prevResults).length,
          correct: Object.values(prevResults).filter(Boolean).length,
        };
        nextEntry.xp = computeDailyXp(nextEntry);

        return {
          ...prev,
          attempts: {
            ...prev.attempts,
            [questionId]: {
              selected: [...selected].sort(),
              isCorrect,
              submittedAt: Date.now(),
            },
          },
          wrongIds: Array.from(nextWrong),
          dailyActivity: {
            ...prev.dailyActivity,
            [today]: nextEntry,
          },
        };
      });
    },
    []
  );

  const removeWrongId = useCallback((questionId: string) => {
    setState((prev) => ({
      ...prev,
      wrongIds: prev.wrongIds.filter((id) => id !== questionId),
    }));
  }, []);

  const toggleBookmark = useCallback((questionId: string) => {
    let added = false;
    setState((prev) => {
      const exists = prev.bookmarks.includes(questionId);
      added = !exists;
      return {
        ...prev,
        bookmarks: exists
          ? prev.bookmarks.filter((id) => id !== questionId)
          : [questionId, ...prev.bookmarks],
      };
    });
    return added;
  }, []);

  const setMastery = useCallback((questionId: string, level: MasteryLevel) => {
    setState((prev) => ({
      ...prev,
      mastery: {
        ...prev.mastery,
        [questionId]: level,
      },
    }));
  }, []);

  const setNote = useCallback((questionId: string, text: string) => {
    setState((prev) => ({
      ...prev,
      notes: {
        ...prev.notes,
        [questionId]: text,
      },
    }));
  }, []);

  const setSetPosition = useCallback((setId: string, index: number) => {
    setState((prev) => ({
      ...prev,
      setPositions: {
        ...prev.setPositions,
        [setId]: index,
      },
    }));
  }, []);

  const recordQuizBest = useCallback((setId: string, scorePct: number) => {
    setState((prev) => {
      const today = getLocalDateKey();
      const prevEntry = prev.dailyActivity[today] ?? emptyDailyEntry();
      const prevBonuses = { ...(prevEntry.quizBonuses ?? {}) };
      const bonus = scorePct >= 80 ? 20 : 15;
      prevBonuses[setId] = Math.max(prevBonuses[setId] ?? 0, bonus);

      const nextEntry: DailyActivityEntry = {
        ...prevEntry,
        quizBonuses: prevBonuses,
        quizzes: Object.keys(prevBonuses).length,
      };
      nextEntry.xp = computeDailyXp(nextEntry);

      return {
        ...prev,
        quizBestScores: {
          ...prev.quizBestScores,
          [setId]: Math.max(prev.quizBestScores[setId] ?? 0, scorePct),
        },
        dailyActivity: {
          ...prev.dailyActivity,
          [today]: nextEntry,
        },
      };
    });
  }, []);

  const markLectureRead = useCallback((lectureId: string) => {
    setState((prev) => {
      const today = getLocalDateKey();
      const readList = prev.readLectures.includes(lectureId)
        ? prev.readLectures
        : [...prev.readLectures, lectureId];

      const todayReadIds = prev.lectureReadDays[today] ?? [];
      if (todayReadIds.includes(lectureId)) {
        if (readList === prev.readLectures) return prev;
        return { ...prev, readLectures: readList };
      }

      const prevEntry = prev.dailyActivity[today] ?? emptyDailyEntry();
      const nextEntry: DailyActivityEntry = {
        ...prevEntry,
        lectures: (prevEntry.lectures ?? 0) + 1,
      };
      nextEntry.xp = computeDailyXp(nextEntry);

      return {
        ...prev,
        readLectures: readList,
        lectureReadDays: {
          ...prev.lectureReadDays,
          [today]: [...todayReadIds, lectureId],
        },
        dailyActivity: {
          ...prev.dailyActivity,
          [today]: nextEntry,
        },
      };
    });
  }, []);

  const setLastSession = useCallback((session: LastSession) => {
    setState((prev) => ({ ...prev, lastSession: session }));
  }, []);

  const exportData = useCallback(() => {
    return JSON.stringify(state, null, 2);
  }, [state]);

  const importData = useCallback((jsonText: string) => {
    const parsed = JSON.parse(jsonText) as Partial<StudyState>;
    if (typeof parsed !== 'object' || parsed === null) {
      throw new Error('无效的备份文件');
    }
    const attempts = parsed.attempts ?? {};
    const dailyActivity = normalizeDailyActivity(
      parsed.dailyActivity as Record<string, Partial<DailyActivityEntry>> | undefined,
      attempts
    );

    setState({
      ...DEFAULT_STATE,
      ...parsed,
      version: 4,
      palette:
        typeof parsed.palette === 'string' && parsed.palette in PALETTE_MAP
          ? (parsed.palette as PaletteId)
          : DEFAULT_PALETTE,
      examDate:
        typeof parsed.examDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.examDate)
          ? parsed.examDate
          : DEFAULT_EXAM_DATE,
      examLabel:
        typeof parsed.examLabel === 'string' && parsed.examLabel.trim()
          ? parsed.examLabel.trim()
          : DEFAULT_EXAM_LABEL,
      attempts,
      wrongIds: Array.isArray(parsed.wrongIds) ? parsed.wrongIds : [],
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      mastery: parsed.mastery ?? {},
      notes: parsed.notes ?? {},
      setPositions: parsed.setPositions ?? {},
      quizBestScores: parsed.quizBestScores ?? {},
      readLectures: Array.isArray(parsed.readLectures) ? parsed.readLectures : [],
      dailyActivity,
      lectureReadDays: parsed.lectureReadDays ?? {},
      pkConfig: parsed.pkConfig ?? null,
    });
  }, []);

  const resetProgress = useCallback(() => {
    setState((prev) => ({
      ...DEFAULT_STATE,
      theme: prev.theme,
      palette: prev.palette,
      fontScale: prev.fontScale,
      examDate: prev.examDate,
      examLabel: prev.examLabel,
      pkConfig: prev.pkConfig,
    }));
  }, []);

  return {
    state,
    setTheme,
    setPalette,
    setFontScale,
    setExamGoal,
    setPkConfig,
    clearPkConfig,
    recordAttempt,
    removeWrongId,
    toggleBookmark,
    setMastery,
    setNote,
    setSetPosition,
    recordQuizBest,
    markLectureRead,
    setLastSession,
    exportData,
    importData,
    resetProgress,
  };
}
