export type QuestionType = 'text' | 'multipleChoice' | 'number' | 'estimate';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type QuestionStatus = 'draft' | 'verified' | 'disabled';
export type SourceType = 'original-verified' | 'user-import' | 'ai-draft';

export interface AnswerOption {
  id: string;
  text: string;
}

export interface Question {
  id: string;
  type: QuestionType;
  category: string;
  difficulty: Difficulty;
  prompt: string;
  correctAnswer: string | number;
  acceptedVariants: (string | number)[];
  options?: AnswerOption[];
  acceptedOptionIds?: string[];
  unit?: string;
  toleranceAbsolute?: number;
  explanation?: string;
  sourceTitle?: string;
  sourceUrl?: string;
  verifiedAt?: string;
  sourceType: SourceType;
  status: QuestionStatus;
  normalizedFingerprint: string;
  createdAt: string;
  updatedAt: string;
}

export const TYPE_LABEL: Record<QuestionType, string> = {
  text: 'Freitext', multipleChoice: 'Auswahl', number: 'Zahl', estimate: 'Schätzfrage',
};
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: 'leicht', medium: 'mittel', hard: 'schwer' };
export const STATUS_LABEL: Record<QuestionStatus, string> = { draft: 'Entwurf', verified: 'geprüft', disabled: 'deaktiviert' };
export const SOURCE_LABEL: Record<SourceType, string> = {
  'original-verified': 'Grundpool', 'user-import': 'eigene Frage', 'ai-draft': 'KI-Entwurf',
};
