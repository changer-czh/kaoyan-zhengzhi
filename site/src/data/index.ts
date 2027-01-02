import { CHECKPOINT_SETS } from './checkpoints';
import { LECTURE_NOTES } from './lectures';
import { QUIZ_SETS } from './quizzes';
import type { Question, QuestionSet, SubjectMeta } from './types';

export const SUBJECTS: SubjectMeta[] = [
  { id: 'mayuan', shortName: '马原', name: '马克思主义基本原理', available: true },
  { id: 'shigang', shortName: '史纲', name: '中国近现代史纲要', available: false },
  { id: 'sifa', shortName: '思法', name: '思想道德与法治', available: false },
  { id: 'maozhongte', shortName: '毛中特', name: '毛泽东思想和中国特色社会主义理论体系概论', available: false },
  { id: 'xisixiang', shortName: '习思想', name: '习近平新时代中国特色社会主义思想概论', available: false },
];

export const ALL_SETS: QuestionSet[] = [...CHECKPOINT_SETS, ...QUIZ_SETS];

export const ALL_QUESTIONS: Question[] = ALL_SETS.flatMap((set) => set.questions);

export const QUESTION_MAP: Record<string, Question> = Object.fromEntries(
  ALL_QUESTIONS.map((q) => [q.id, q])
);

export const LECTURE_MAP = Object.fromEntries(LECTURE_NOTES.map((l) => [l.id, l]));

export const SET_MAP = Object.fromEntries(ALL_SETS.map((s) => [s.id, s]));

export { CHECKPOINT_SETS, LECTURE_NOTES, QUIZ_SETS };
export * from './palettes';
export * from './pk';
export * from './types';
export * from './version';
