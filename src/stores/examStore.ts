import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ExamType, ExamTypeSlug, Subject, SubjectCategory, PaperType } from '@/types';
import { api } from '@/lib/api';
import {
  examTypes as localExamTypes,
  getSubjectsByExamType,
  getCategoriesByExamType,
  getPaperTypesByExamType,
} from '@/data';

export interface ApiSubject {
  id: string;
  name: string;
  slug: string;
  icon: string;
  color: string;
  description?: string | null;
  exam_type_id?: string | null;
  category_id?: string | null;
  category_name?: string | null;
  category_slug?: string | null;
  is_core?: number | boolean;
  waec_code?: string | null;
  is_active?: number | boolean;
  display_order?: number | string;
  topicCount?: number | string;
  questionCount?: number | string;
  availabilityStatus?: string;
  availabilityReason?: string;
  contentReviewStatus?: string;
}

interface ExamState {
  currentExamType: ExamTypeSlug;
  // True once the user picks an exam mode themselves; the profile-primary
  // sync only applies while this is false, so a deliberate choice sticks
  // across sessions instead of being reset on every app load.
  hasChosenExamType: boolean;
  examTypes: ExamType[];
  subjects: Subject[];
  categories: SubjectCategory[];
  paperTypes: PaperType[];
  isLoading: boolean;
  isLoadingSubjects: boolean;
  error: string | null;
  setExamType: (examType: ExamTypeSlug) => void;
  chooseExamType: (examType: ExamTypeSlug) => void;
  applyProfileExamType: (examType: ExamTypeSlug) => void;
  initializeExamData: () => void;
  fetchSubjects: (examType?: ExamTypeSlug) => Promise<void>;
  fetchCategories: (examType: ExamTypeSlug) => void;
  fetchPaperTypes: (examType: ExamTypeSlug) => void;
  getSubjectsByCategory: (categorySlug: string) => Subject[];
  getCategorySubjects: (categoryId: string) => Subject[];
  clearError: () => void;
}

let subjectRequestVersion = 0;

function nonNegativeInteger(value: number | string | undefined): number {
  const numeric = Number(value ?? 0);
  return Number.isFinite(numeric) && numeric > 0 ? Math.floor(numeric) : 0;
}

function isAvailabilityStatus(value: string | undefined): value is Subject['availabilityStatus'] {
  return value === 'available' || value === 'limited' || value === 'unavailable';
}

export function mapApiSubject(subject: ApiSubject): Subject {
  return {
    id: subject.id,
    name: subject.name,
    slug: subject.slug,
    icon: subject.icon,
    color: subject.color,
    description: subject.description ?? undefined,
    examTypeId: subject.exam_type_id ?? undefined,
    categoryId: subject.category_id ?? undefined,
    waecCode: subject.waec_code ?? undefined,
    isActive: subject.is_active === undefined
      ? true
      : subject.is_active === true || Number(subject.is_active) === 1,
    displayOrder: nonNegativeInteger(subject.display_order),
    topicCount: nonNegativeInteger(subject.topicCount),
    questionCount: nonNegativeInteger(subject.questionCount),
    availabilityStatus: isAvailabilityStatus(subject.availabilityStatus)
      ? subject.availabilityStatus
      : 'unknown',
    availabilityReason: subject.availabilityReason,
    contentReviewStatus: subject.contentReviewStatus === 'legacy_unreviewed' || subject.contentReviewStatus === 'automated_beta'
      ? subject.contentReviewStatus
      : undefined,
  };
}

function getSubjectPlaceholders(examType: ExamTypeSlug): Subject[] {
  return getSubjectsByExamType(examType).map(({ topicCount: _topicCount, questionCount: _questionCount, ...subject }) => ({
    ...subject,
    availabilityStatus: 'unknown' as const,
    availabilityReason: undefined,
    contentReviewStatus: undefined,
  }));
}

export const useExamStore = create<ExamState>()(
  persist(
    (set, get) => ({
      currentExamType: 'nsmq',
      hasChosenExamType: false,
      examTypes: localExamTypes,
      subjects: [],
      categories: [],
      paperTypes: [],
      isLoading: false,
      isLoadingSubjects: false,
      error: null,

      setExamType: (examType) => {
        subjectRequestVersion += 1;
        set({
          currentExamType: examType,
          subjects: getSubjectPlaceholders(examType),
          categories: getCategoriesByExamType(examType),
          paperTypes: getPaperTypesByExamType(examType),
          isLoading: false,
          isLoadingSubjects: true,
          error: null,
        });
        void get().fetchSubjects(examType);
      },

      chooseExamType: (examType) => {
        set({ hasChosenExamType: true });
        get().setExamType(examType);
      },

      // Used when the profile primary is deliberately changed (e.g. Settings):
      // clears the sticky manual choice so profile sync owns exam mode again,
      // and applies the new primary to the current session immediately.
      applyProfileExamType: (examType) => {
        set({ hasChosenExamType: false });
        get().setExamType(examType);
      },

      initializeExamData: () => {
        const { currentExamType, subjects } = get();
        set({
          subjects: subjects.length > 0 ? subjects : getSubjectPlaceholders(currentExamType),
          categories: getCategoriesByExamType(currentExamType),
          paperTypes: getPaperTypesByExamType(currentExamType),
          examTypes: localExamTypes,
        });
      },

      fetchSubjects: async (examType) => {
        const exam = examType || get().currentExamType;
        const requestVersion = ++subjectRequestVersion;
        set({
          subjects: getSubjectPlaceholders(exam),
          isLoadingSubjects: true,
          error: null,
        });

        try {
          const response = await api.get<ApiSubject[]>(
            `/subjects?exam_type=${encodeURIComponent(exam)}`,
          );

          if (requestVersion !== subjectRequestVersion || get().currentExamType !== exam) {
            return;
          }

          if (!response?.success || !Array.isArray(response.data)) {
            set({
              isLoadingSubjects: false,
              error: response?.error || 'Live subject availability is temporarily unavailable.',
            });
            return;
          }

          const categories = getCategoriesByExamType(exam);
          const defaults = new Map(getSubjectsByExamType(exam).map(s => [s.id, s]));
          const subjects = response.data.map(row => {
            const subject = mapApiSubject(row);
            const fallback = defaults.get(subject.id);
            if (!subject.categoryId && fallback && fallback.examTypeId === subject.examTypeId) {
              subject.categoryId = fallback.categoryId;
            }
            if (row.category_id && row.category_name && row.category_slug && row.exam_type_id
              && !categories.some(category => category.id === row.category_id)) {
              categories.push({
                id: row.category_id,
                examTypeId: row.exam_type_id,
                name: row.category_name,
                slug: row.category_slug,
                isCore: Number(row.is_core) === 1,
                displayOrder: categories.length + 1,
              });
            }
            return subject;
          });
          set({
            subjects,
            categories,
            isLoadingSubjects: false,
            error: null,
          });
        } catch (error) {
          if (requestVersion !== subjectRequestVersion || get().currentExamType !== exam) {
            return;
          }

          set({
            isLoadingSubjects: false,
            error: error instanceof Error && error.message
              ? error.message
              : 'Live subject availability is temporarily unavailable.',
          });
        }
      },

      fetchCategories: (examType) => {
        set({ categories: getCategoriesByExamType(examType) });
      },

      fetchPaperTypes: (examType) => {
        set({ paperTypes: getPaperTypesByExamType(examType) });
      },

      getSubjectsByCategory: (categorySlug) => {
        const { subjects, categories } = get();
        const category = categories.find((candidate) => candidate.slug === categorySlug);
        return category ? subjects.filter((subject) => subject.categoryId === category.id) : [];
      },

      getCategorySubjects: (categoryId) => (
        get().subjects.filter((subject) => subject.categoryId === categoryId)
      ),

      clearError: () => set({ error: null }),
    }),
    {
      name: 'brilla-exam',
      partialize: (state) => ({
        currentExamType: state.currentExamType,
        hasChosenExamType: state.hasChosenExamType,
      }),
    },
  ),
);

const initializeOnLoad = () => {
  const state = useExamStore.getState();
  state.initializeExamData();
  void state.fetchSubjects(state.currentExamType);
};

if (typeof window !== 'undefined') {
  setTimeout(initializeOnLoad, 0);
}
