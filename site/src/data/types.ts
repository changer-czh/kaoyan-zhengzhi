export type SubjectId = 'mayuan' | 'shigang' | 'sifa' | 'maozhongte' | 'xisixiang';

export interface SubjectMeta {
  id: SubjectId;
  shortName: string;
  name: string;
  available: boolean;
}

export interface LecturePrompt {
  id: string;
  important?: boolean;
  question: string;
  answer: string;
}

export interface LectureSection {
  heading: string;
  paragraphs: string[];
}

export interface LectureNote {
  id: string;
  subject: SubjectId;
  code: string;
  chapter: string;
  title: string;
  summary: string;
  checkpointId: string;
  images: { src: string; caption: string }[];
  sections: LectureSection[];
  prompts: LecturePrompt[];
}

export interface QuestionOption {
  key: 'A' | 'B' | 'C' | 'D';
  text: string;
}

export interface Question {
  id: string;
  sourceNo?: string;
  type: 'single' | 'multiple';
  isRealExam: boolean;
  examTag?: string;
  subject: SubjectId;
  lectureId: string;
  stem: string;
  options: QuestionOption[];
  answer: ('A' | 'B' | 'C' | 'D')[];
  analysis: string;
  optionNotes?: Partial<Record<'A' | 'B' | 'C' | 'D', string>>;
}

export interface QuestionSet {
  id: string;
  kind: 'checkpoint' | 'quiz';
  subject: SubjectId;
  code: string;
  chapter?: string;
  stage?: string;
  title: string;
  subtitle: string;
  date?: string;
  lectureId?: string;
  rangeLabel?: string;
  questions: Question[];
}

export type MasteryLevel = 'unfamiliar' | 'vague' | 'mastered';
export type StudyMode = 'memorize' | 'practice' | 'exam';
export type FontScale = 'sm' | 'md' | 'lg';
export type ThemeMode = 'light' | 'dark';
export type PaletteId =
  | 'yanhong'
  | 'luozi'
  | 'xingtian'
  | 'juanfen'
  | 'jiaocheng'
  | 'wuzi'
  | 'suzhi';
