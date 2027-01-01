import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_PALETTE, PALETTE_MAP } from '../data/palettes';
import type { FontScale, MasteryLevel, PaletteId, StudyMode, ThemeMode } from '../data/types';

export type OptionKey = 'A' | 'B' | 'C' | 'D';

export interface QuestionAttempt {
  selected: OptionKey[];
  isCorrect: boolean;
  submittedAt: number;
}

export interface DailyActivityEntry {
  questions: number;
  lectures: number;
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
  lastSession: LastSession | null;
}

const STORAGE_KEY = 'kaoyan-zhengzhi-study-v1';

export const DEFAULT_EXAM_DATE = '2027-12-18';
export const DEFAULT_EXAM_LABEL = '2028 考研初试';

const DEFAULT_STATE: StudyState = {
  version: 3,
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
  lastSession: null,
};

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function backfillDailyActivity(
  attempts: Record<string, QuestionAttempt>
): Record<string, DailyActivityEntry> {
  const map: Record<string, DailyActivityEntry> = {};
  for (const att of Object.values(attempts)) {
    if (!att || typeof att.submittedAt !== 'number') continue;
    const key = getLocalDateKey(new Date(att.submittedAt));
    const prev = map[key] ?? { questions: 0, lectures: 0 };
    map[key] = { ...prev, questions: prev.questions + 1 };
  }
  return map;
}

function loadState(): StudyState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<StudyState>;
    const attempts = parsed.attempts ?? {};
    const existingDaily = parsed.dailyActivity;
    const dailyActivity =
      existingDaily && Object.keys(existingDaily).length > 0
        ? existingDaily
        : Object.keys(attempts).length > 0
        ? backfillDailyActivity(attempts)
        : {};

    return {
      ...DEFAULT_STATE,
      ...parsed,
      version: 3,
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

  const recordAttempt = useCallback(
    (questionId: string, selected: OptionKey[], isCorrect: boolean) => {
      setState((prev) => {
        const nextWrong = new Set(prev.wrongIds);
        if (!isCorrect) {
          nextWrong.add(questionId);
        }
        const today = getLocalDateKey();
        const todayEntry = prev.dailyActivity[today] ?? { questions: 0, lectures: 0 };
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
            [today]: {
              ...todayEntry,
              questions: todayEntry.questions + 1,
            },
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
    setState((prev) => ({
      ...prev,
      quizBestScores: {
        ...prev.quizBestScores,
        [setId]: Math.max(prev.quizBestScores[setId] ?? 0, scorePct),
      },
    }));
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

      const todayEntry = prev.dailyActivity[today] ?? { questions: 0, lectures: 0 };
      return {
        ...prev,
        readLectures: readList,
        lectureReadDays: {
          ...prev.lectureReadDays,
          [today]: [...todayReadIds, lectureId],
        },
        dailyActivity: {
          ...prev.dailyActivity,
          [today]: {
            ...todayEntry,
            lectures: todayEntry.lectures + 1,
          },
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
    const existingDaily = parsed.dailyActivity;
    const dailyActivity =
      existingDaily && Object.keys(existingDaily).length > 0
        ? existingDaily
        : Object.keys(attempts).length > 0
        ? backfillDailyActivity(attempts)
        : {};

    setState({
      ...DEFAULT_STATE,
      ...parsed,
      version: 3,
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
    }));
  }, []);

  return {
    state,
    setTheme,
    setPalette,
    setFontScale,
    setExamGoal,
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
