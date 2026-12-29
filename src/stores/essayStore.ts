import { create } from 'zustand';
import type { EssayQuestion, EssayAttempt, AIEssayFeedback } from '@/types';
import { getAuthHeaders, fetchWithAuth, getApiUrl } from '@/lib/api';
import { useAuthStore } from './authStore';
import { richTextToPlainText, sanitizeRichTextHtml } from '@/utils/richText';

type DraftStatus = 'empty' | 'saved' | 'restored' | 'unavailable';

function draftKey(owner: string, entry: string) {
  return 'brilla:essay:v1:' + JSON.stringify([owner, entry]);
}

// Keep the prompt available after a reload without caching solutions or rubrics.
function draftQuestion(q: EssayQuestion): EssayQuestion {
  const { id, questionId, questionText, subject, marks, wordLimitMin, wordLimitMax, aiGradingEnabled } = q;
  return { id, questionId, questionText, subject, marks, wordLimitMin, wordLimitMax, aiGradingEnabled };
}

function readDraft(owner: string, entry: string) {
  const raw = localStorage.getItem(draftKey(owner, entry));
  if (!raw) return null;
  const {question, text} = JSON.parse(raw);
  if (question?.id !== entry || typeof question.questionId !== 'string' ||
      typeof question.questionText !== 'string' || typeof question.subject !== 'string' ||
      typeof question.aiGradingEnabled !== 'boolean' || typeof text !== 'string' ||
      [question.marks, question.wordLimitMin, question.wordLimitMax].some(n => n != null && !Number.isFinite(n))) return null;
  return { question: draftQuestion(question), text: sanitizeRichTextHtml(text) };
}

export function offlineEssayQuestions(owner: string): EssayQuestion[] {
  const questions: EssayQuestion[] = [];
  if (!owner) return questions;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith('brilla:essay:v1:')) continue;
      try {
        const [account, entry] = JSON.parse(key.slice('brilla:essay:v1:'.length));
        if (account !== owner || typeof entry !== 'string') continue;
        const saved = readDraft(owner, entry);
        if (saved) questions.push(saved.question);
      } catch { /* Skip damaged entries independently. */ }
    }
  } catch { /* Browser storage unavailable. */ }
  return questions;
}

interface EssayState {
  // Current essay session
  currentQuestion: EssayQuestion | null;
  currentDraft: string;
  draftOwner: string;
  draftStatus: DraftStatus;
  wordCount: number;
  isSubmitting: boolean;
  isGrading: boolean;

  // Grading results
  currentAttempt: EssayAttempt | null;
  gradingResult: AIEssayFeedback | null;

  // History
  history: EssayAttempt[];
  isLoadingHistory: boolean;

  // Error handling
  error: string | null;
  gradingLocked: boolean;

  // Actions
  setCurrentQuestion: (question: EssayQuestion | null) => void;
  updateDraft: (text: string) => void;
  clearDraft: () => void;
  submitEssay: (questionId: string, answerText: string, gradingType: 'self' | 'ai') => Promise<EssayAttempt | null>;
  requestAIGrading: (attemptId: string) => Promise<AIEssayFeedback | null>;
  fetchHistory: () => Promise<void>;
  clearCurrentSession: () => void;
  setError: (error: string | null) => void;
}

// Word count helper
function countWords(text: string): number {
  return richTextToPlainText(text)
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0).length;
}

// API base URL
const API_BASE = getApiUrl();

export const useEssayStore = create<EssayState>((set, get) => ({
  // Initial state
  currentQuestion: null,
  currentDraft: '',
  draftOwner: '',
  draftStatus: 'empty',
  wordCount: 0,
  isSubmitting: false,
  isGrading: false,
  currentAttempt: null,
  gradingResult: null,
  history: [],
  isLoadingHistory: false,
  error: null,
  gradingLocked: false,

  // Set current question
  setCurrentQuestion: (question) => {
    const draftOwner = useAuthStore.getState().user?.id ?? '';
    let currentDraft = '';
    let draftStatus: DraftStatus = 'empty';
    if (draftOwner && question) {
      try {
        const saved = readDraft(draftOwner, question.id);
        if (saved && saved.question.questionId === question.questionId) {
          currentDraft = saved.text;
          draftStatus = 'restored';
        }
      } catch { draftStatus = 'unavailable'; }
    }
    set({
      currentQuestion: question,
      draftOwner, currentDraft, draftStatus,
      wordCount: countWords(currentDraft),
      gradingLocked: false,
      isSubmitting: false,
      isGrading: false,
      currentAttempt: null,
      gradingResult: null,
      error: null,
    });
  },

  // Update draft with word count
  updateDraft: (text) => {
    const { currentQuestion, draftOwner } = get();
    if (currentQuestion && draftOwner !== (useAuthStore.getState().user?.id ?? '')) return;
    const wordCount = countWords(text);
    let draftStatus: DraftStatus = 'unavailable';
    if (draftOwner && currentQuestion) {
      try {
        const key = draftKey(draftOwner, currentQuestion.id);
        if (wordCount) localStorage.setItem(key, JSON.stringify({ question: draftQuestion(currentQuestion), text }));
        else localStorage.removeItem(key);
        draftStatus = wordCount ? 'saved' : 'empty';
      } catch { /* Keep the editor usable when storage is full or blocked. */ }
    }
    set({ currentDraft: text, wordCount, draftStatus });
  },

  // Clear draft
  clearDraft: () => {
    get().updateDraft('');
  },

  // Submit essay for grading
  submitEssay: async (questionId, answerText, gradingType) => {
    const { currentQuestion, draftOwner } = get();
    const active = () => get().currentQuestion === currentQuestion &&
      (useAuthStore.getState().user?.id ?? '') === draftOwner && get().draftOwner === draftOwner;
    if (!active() || (currentQuestion && currentQuestion.questionId !== questionId) ||
        !navigator.onLine || get().isSubmitting) return null;
    set({ isSubmitting: true, error: null, gradingLocked: false });

    try {
      const response = await fetchWithAuth(`${API_BASE}/essays/submit`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          questionId,
          gradingType,
          answerText: richTextToPlainText(answerText),
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        if (!active()) return null;
        if (gradingType === 'ai' && response.status === 403 && errorData.upgradeRequired === true) {
          set({ gradingLocked:true, isSubmitting:false });
          return null;
        }
        throw new Error(errorData.error || 'Failed to submit essay');
      }

      const { data } = await response.json();
      if (!data?.attemptId || data.gradingType !== gradingType) throw new Error('Invalid essay receipt');
      if (!active()) return null;
      try {
        if (draftOwner && currentQuestion && readDraft(draftOwner, currentQuestion.id)?.text === answerText) {
          localStorage.removeItem(draftKey(draftOwner, currentQuestion.id));
        }
      } catch { /* The server receipt remains valid even if local cleanup fails. */ }
      const attempt: EssayAttempt = {
        id: data.attemptId, userId: useAuthStore.getState().user?.id ?? '',
        questionId, answerText: richTextToPlainText(answerText), wordCount: data.wordCount,
        gradingType, gradingStatus: gradingType === 'ai' ? 'pending' : 'reviewed',
        createdAt: new Date().toISOString(),
      };
      set({
        currentAttempt: attempt,
        isSubmitting: false,
      });

      return attempt;
    } catch (error) {
      if (!active()) return null;
      const message = error instanceof Error ? error.message : 'Failed to submit essay';
      set({ error: message, isSubmitting: false });
      return null;
    }
  },

  // Request AI grading
  requestAIGrading: async (attemptId) => {
    set({ isGrading: true, error: null });

    try {
      const response = await fetchWithAuth(`${API_BASE}/essays/${attemptId}/grade`, {
        method: 'POST',
        headers: getAuthHeaders(),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to grade essay');
      }

      const { data: result } = await response.json();
      if (get().currentAttempt?.id !== attemptId) return null;
      if (result?.attemptId !== attemptId || !result.feedback) throw new Error('Invalid grading receipt');
      const feedback: AIEssayFeedback = result.feedback;

      set({
        gradingResult: feedback,
        currentAttempt: {
          ...get().currentAttempt!,
          gradingStatus: 'graded',
          aiScore: result.score,
          aiFeedback: feedback,
        },
        isGrading: false,
      });

      return feedback;
    } catch (error) {
      if (get().currentAttempt?.id !== attemptId) return null;
      const message = error instanceof Error ? error.message : 'Failed to grade essay';
      set({ error: message, isGrading: false });
      return null;
    }
  },

  // Fetch essay history
  fetchHistory: async () => {
    set({ isLoadingHistory: true, error: null });

    try {
      const response = await fetchWithAuth(`${API_BASE}/essays/history`, {
        headers: getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error('Failed to fetch essay history');
      }

      const data = await response.json();
      set({
        history: data.attempts || [],
        isLoadingHistory: false,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch history';
      set({ error: message, isLoadingHistory: false });
    }
  },

  // Clear current session
  clearCurrentSession: () => {
    get().setCurrentQuestion(null);
  },

  // Set error
  setError: (error) => {
    set({ error });
  },
}));
