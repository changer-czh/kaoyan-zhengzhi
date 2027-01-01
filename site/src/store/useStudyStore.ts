import { useCallback, useEffect, useState } from 'react';
import type { FontScale, MasteryLevel, StudyMode, ThemeMode } from '../data/types';

export type OptionKey = 'A' | 'B' | 'C' | 'D';

export interface QuestionAttempt {
  selected: OptionKey[];
  isCorrect: boolean;
  submittedAt: number;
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
  fontScale: FontScale;
  attempts: Record<string, QuestionAttempt>;
  wrongIds: string[];
  bookmarks: string[];
  mastery: Record<string, MasteryLevel>;
  notes: Record<string, string>;
  setPositions: Record<string, number>;
  quizBestScores: Record<string, number>;
  readLectures: string[];
  lastSession: LastSession | null;
}

const STORAGE_KEY = 'kaoyan-zhengzhi-study-v1';

const DEFAULT_STATE: StudyState = {
  version: 1,
  theme: 'light',
  fontScale: 'md',
  attempts: {},
  wrongIds: [],
  bookmarks: [],
  mastery: {},
  notes: {},
  setPositions: {},
  quizBestScores: {},
  readLectures: [],
  lastSession: null,
};

function loadState(): StudyState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<StudyState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      attempts: parsed.attempts ?? {},
      wrongIds: Array.isArray(parsed.wrongIds) ? parsed.wrongIds : [],
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      mastery: parsed.mastery ?? {},
      notes: parsed.notes ?? {},
      setPositions: parsed.setPositions ?? {},
      quizBestScores: parsed.quizBestScores ?? {},
      readLectures: Array.isArray(parsed.readLectures) ? parsed.readLectures : [],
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
    document.documentElement.setAttribute('data-font-scale', state.fontScale);
  }, [state.theme, state.fontScale]);

  const setTheme = useCallback((theme: ThemeMode) => {
    setState((prev) => ({ ...prev, theme }));
  }, []);

  const setFontScale = useCallback((fontScale: FontScale) => {
    setState((prev) => ({ ...prev, fontScale }));
  }, []);

  const recordAttempt = useCallback(
    (questionId: string, selected: OptionKey[], isCorrect: boolean) => {
      setState((prev) => {
        const nextWrong = new Set(prev.wrongIds);
        if (!isCorrect) {
          nextWrong.add(questionId);
        }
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
    setState((prev) =>
      prev.readLectures.includes(lectureId)
        ? prev
        : { ...prev, readLectures: [...prev.readLectures, lectureId] }
    );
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
    setState({
      ...DEFAULT_STATE,
      ...parsed,
      attempts: parsed.attempts ?? {},
      wrongIds: Array.isArray(parsed.wrongIds) ? parsed.wrongIds : [],
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      mastery: parsed.mastery ?? {},
      notes: parsed.notes ?? {},
      setPositions: parsed.setPositions ?? {},
      quizBestScores: parsed.quizBestScores ?? {},
      readLectures: Array.isArray(parsed.readLectures) ? parsed.readLectures : [],
    });
  }, []);

  const resetProgress = useCallback(() => {
    setState((prev) => ({
      ...DEFAULT_STATE,
      theme: prev.theme,
      fontScale: prev.fontScale,
    }));
  }, []);

  return {
    state,
    setTheme,
    setFontScale,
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
