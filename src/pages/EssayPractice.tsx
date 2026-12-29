import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {UpgradeChoice} from '@/growth/UpgradeChoice';
import {
  FileText,
  Send,
  Sparkles,
  Clock,
  ArrowLeft,
  Loader2,
  Filter,
  Search,
  History,
  CheckCircle,
} from 'lucide-react';
import { Card, Button, Badge } from '@/components/common';
import { EssayEditor, EssayQuestion, EssayFeedback, ModelAnswer } from '@/components/essay';
import { offlineEssayQuestions, useEssayStore } from '@/stores/essayStore';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { richTextToPlainText } from '@/utils/richText';
import type { EssayQuestion as EssayQuestionType } from '@/types';


type ViewMode = 'browse' | 'write' | 'results' | 'history';

interface EssayAttempt {
  id: string;
  questionId: string;
  questionText: string;
  subject: string;
  submittedAt: string;
  score: number | null;
  maxScore: number;
  status: 'pending' | 'graded' | 'saved' | 'failed';
}

export function EssayPracticePage() {
  const owner = useAuthStore(state => state.user?.id ?? '');
  return <EssaySession key={owner} owner={owner} />;
}

function EssaySession({owner}: {owner: string}) {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const reconnect = () => setOnline(true);
    const disconnect = () => setOnline(false);
    window.addEventListener('online', reconnect);
    window.addEventListener('offline', disconnect);
    return () => {
      window.removeEventListener('online', reconnect);
      window.removeEventListener('offline', disconnect);
    };
  }, []);
  const [searchParams, setSearchParams] = useSearchParams();
  const [questions, setQuestions] = useState<EssayQuestionType[]>([]);
  const [catalogueStatus,setCatalogueStatus] = useState('Loading essay questions…');
  useEffect(() => {
    let active = true;
    api.get<EssayQuestionType[]>('/essays/catalogue').then(({success,data}) => {
      if (!active) return;
      if (!success || !Array.isArray(data)) throw new Error();
      setQuestions(data);
      setCatalogueStatus('');
    }).catch(() => {
      if (!active) return;
      const saved = offlineEssayQuestions(owner);
      setQuestions(saved);
      setCatalogueStatus(saved.length ? 'Catalogue unavailable. Showing drafts on this device.' : 'Unable to load essays. Please reload.');
    });
    return () => { active = false; };
  }, [owner]);
  const [viewMode, setViewMode] = useState<ViewMode>('browse');
  const [selectedQuestion, setSelectedQuestion] = useState<EssayQuestionType | null>(null);
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // History state
  const [essayHistory, setEssayHistory] = useState<EssayAttempt[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyFailed, setHistoryFailed] = useState(false);

  const {
    currentDraft,
    draftStatus,
    setCurrentQuestion,
    wordCount,
    isSubmitting,
    isGrading,
    gradingResult,
    updateDraft,
    submitEssay,
    requestAIGrading,
    gradingLocked,
    clearCurrentSession,
    error,
  } = useEssayStore();

  // Fetch essay history when viewing history
  const fetchEssayHistory = async () => {
    setHistoryLoading(true);
    setHistoryFailed(false);
    try {
      const res = await api.get<Array<{
        id: string;
        question_id: string;
        question_text: string | null;
        subject_name: string | null;
        marks: number | null;
        ai_score: number | null;
        grading_status: string;
        grading_type: string;
        created_at: string;
      }>>('/essays/history?limit=20');
      const response = res.success ? res.data : null;

      if (response && Array.isArray(response)) {
        const history: EssayAttempt[] = response.map(attempt => ({
          id: attempt.id,
          questionId: attempt.question_id,
          questionText: attempt.question_text ? attempt.question_text.slice(0, 100) + '...' : 'Essay Question',
          subject: attempt.subject_name || 'General',
          submittedAt: attempt.created_at,
          score: attempt.ai_score,
          maxScore: attempt.marks || 20,
          // essay_attempts.grading_status stores 'completed' for finished AI
          // grading (prod CHECK); accept 'graded' too for forward compatibility.
          status: attempt.grading_type === 'self' ? 'saved' : attempt.grading_status === 'failed' ? 'failed' :
            ['graded','completed'].includes(attempt.grading_status) ? 'graded' : 'pending',
        }));
        setEssayHistory(history);
      } else {
        setHistoryFailed(true);
      }
    } catch {
      setHistoryFailed(true);
    } finally {
      setHistoryLoading(false);
    }
  };

  // Handle question selection from URL
  useEffect(() => {
    const questionId = searchParams.get('question');
    if (questionId) {
      const question = questions.find((q) => q.id === questionId);
      if (question) {
        setCurrentQuestion(question);
        setSelectedQuestion(question);
        setViewMode('write');
        return;
      }
    }
    setSelectedQuestion(null);
    setViewMode('browse');
    clearCurrentSession();
  }, [searchParams, questions, setCurrentQuestion, clearCurrentSession]);

  const handleSelectQuestion = (question: EssayQuestionType) => {
    setSearchParams({ question: question.id });
  };

  const handleBack = () => {
    setViewMode('browse');
    setSelectedQuestion(null);
    setSearchParams({});
    clearCurrentSession();
  };

  const handleSubmit = async (grading: 'self' | 'ai') => {
    if (!online || !selectedQuestion || !wordCount) return;

    // Count the same plain text that the store sends to the grader.
    const plainText = richTextToPlainText(currentDraft);
    const words = plainText.trim().split(/\s+/).filter((w) => w.length > 0).length;

    if (selectedQuestion.wordLimitMin && words < selectedQuestion.wordLimitMin) {
      alert(`Please write at least ${selectedQuestion.wordLimitMin} words.`);
      return;
    }

    const attempt = await submitEssay(selectedQuestion.questionId, currentDraft, grading);
    if (attempt) {
      setViewMode('results');
      if (attempt.gradingType === 'ai') await requestAIGrading(attempt.id);
    }
  };

  // Filter questions
  const filteredQuestions = questions.filter((q) => {
    const matchesSubject = subjectFilter === 'all' || q.subject === subjectFilter;
    const matchesSearch =
      searchQuery === '' ||
      (q.questionText || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      q.subject?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSubject && matchesSearch;
  });

  const subjects = [...new Set(questions.map((q) => q.subject))];
  if (catalogueStatus && !questions.length) return <p role="status">{catalogueStatus}</p>;

  // Browse View
  if (viewMode === 'browse') {
    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold text-slate-900">Essay Practice</h1>
            <p className="text-slate-500">
              Practice writing essays and get AI-powered feedback
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => {
              setViewMode('history');
              fetchEssayHistory();
            }}
          >
            <History className="w-4 h-4 mr-2" />
            View History
          </Button>
        </div>

        {/* Filters */}
        <Card className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="text"
                placeholder="Search essays..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="w-5 h-5 text-slate-400" />
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
              >
                <option value="all">All Subjects</option>
                {subjects.map((subject) => (
                  <option key={subject} value={subject}>
                    {subject}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </Card>

        {/* Essay Questions List */}
        {catalogueStatus && <p role="status">{catalogueStatus}</p>}
        <div className="grid gap-4">
          {filteredQuestions.map((question) => (
            <Card
              key={question.id}
              hoverable
              className="p-6 cursor-pointer"
              onClick={() => handleSelectQuestion(question)}
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center flex-shrink-0">
                  <FileText className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="secondary">{question.subject}</Badge>
                    <Badge variant="neutral">{question.marks} marks</Badge>
                    {question.aiGradingEnabled && (
                      <Badge variant="accent">
                        <Sparkles className="w-3 h-3 mr-1" />
                        AI Grading
                      </Badge>
                    )}
                  </div>
                  <p className="text-slate-800 line-clamp-2">{question.questionText}</p>
                  <div className="flex items-center gap-4 mt-3 text-sm text-slate-500">
                    <span className="flex items-center gap-1">
                      <FileText className="w-4 h-4" />
                      {question.wordLimitMin}-{question.wordLimitMax} words
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      ~{Math.ceil((question.wordLimitMax || 500) / 15)} mins
                    </span>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {filteredQuestions.length === 0 && (
          <Card className="p-12 text-center">
            <FileText className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-slate-900 mb-2">No essays found</h3>
            <p className="text-slate-500">Try adjusting your search or filter criteria.</p>
          </Card>
        )}
      </div>
    );
  }

  // Write View
  if (viewMode === 'write' && selectedQuestion) {
    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={handleBack}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <div className="flex-1">
            <h1 className="text-xl font-display font-bold text-slate-900">Write Essay</h1>
          </div>
        </div>

        {/* Question */}
        <EssayQuestion question={selectedQuestion} />

        {/* Editor */}
        <Card className="p-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Your Answer</h3>
          <EssayEditor
            value={currentDraft}
            onChange={updateDraft}
            wordCount={wordCount}
            minWords={selectedQuestion.wordLimitMin}
            maxWords={selectedQuestion.wordLimitMax}
            disabled={isSubmitting}
            placeholder="Start writing your essay here. Use the toolbar above for formatting."
          />

          <div className="mt-3 text-sm text-slate-700" role="status">
            {draftStatus === 'saved' && 'Draft saved on this device.'}
            {draftStatus === 'restored' && 'Draft restored from this device.'}
            {draftStatus === 'unavailable' && 'Draft not saved. Copy your answer before leaving.'}
            {!online && <p>Offline. Keep writing and reconnect to submit.</p>}
          </div>
          {online && gradingLocked && !isSubmitting && <UpgradeChoice reason="essay" onFree={()=>void handleSubmit('self')}/>}
          <div className="mt-6 flex flex-wrap gap-3 items-center justify-between">
            <div className="text-sm text-slate-500">
              {error && <span className="text-red-600">{error}</span>}
            </div>
            {!gradingLocked && <Button onClick={() => handleSubmit('self')} disabled={!online || isSubmitting || !wordCount}>
              Save for self-review
            </Button>}
            {selectedQuestion.aiGradingEnabled && <Button
              variant="primary"
              size="lg"
              onClick={() => handleSubmit('ai')}
              disabled={!online || isSubmitting || !wordCount}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <Send className="w-5 h-5 mr-2" />
                  Submit for AI Grading
                </>
              )}
            </Button>}
          </div>
        </Card>
      </div>
    );
  }

  // Results View
  if (viewMode === 'results' && selectedQuestion) {
    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={handleBack}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Essays
          </Button>
          <div className="flex-1">
            <h1 className="text-xl font-display font-bold text-slate-900">Essay Results</h1>
          </div>
        </div>

        {/* Loading State */}
        {isGrading && (
          <Card className="p-12 text-center">
            <Loader2 className="w-12 h-12 text-primary mx-auto mb-4 animate-spin" />
            <h3 className="text-lg font-semibold text-slate-900 mb-2">Grading Your Essay</h3>
            <p className="text-slate-500">Our AI is analyzing your response...</p>
          </Card>
        )}

        {/* Waiting for Results */}
        {!isGrading && !gradingResult && (
          <Card className="p-12 text-center">
            <Clock className="w-12 h-12 text-amber-500 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-slate-900 mb-2">Essay saved</h3>
            {error && <p role="alert">{error}</p>}
          </Card>
        )}

        {/* Results */}
        {!isGrading && gradingResult && (
          <EssayFeedback
            feedback={gradingResult}
            totalMarks={selectedQuestion.marks}
          />
        )}

        {/* Model Answer - Always show */}
        {selectedQuestion.modelAnswer && (
          <ModelAnswer modelAnswer={selectedQuestion.modelAnswer} />
        )}

        {/* Actions */}
        <div className="flex items-center justify-center gap-4">
          <Button variant="outline" onClick={handleBack}>
            Try Another Essay
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setViewMode('write');
              setCurrentQuestion(selectedQuestion);
            }}
          >
            Retry This Essay
          </Button>
        </div>
      </div>
    );
  }

  // History View
  if (viewMode === 'history') {
    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => setViewMode('browse')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Essays
          </Button>
          <div className="flex-1">
            <h1 className="text-xl font-display font-bold text-slate-900">Essay History</h1>
            <p className="text-slate-500">View your past essay submissions and scores</p>
          </div>
        </div>

        {/* History List */}
        {historyLoading ? (
          <Card className="p-12 text-center">
            <Loader2 className="w-12 h-12 text-primary mx-auto mb-4 animate-spin" />
            <p className="text-slate-500">Loading your essay history...</p>
          </Card>
        ) : historyFailed ? (
          <Card className="p-12 text-center">
            <p role="alert">Unable to load your essay history.</p>
            <Button variant="outline" onClick={fetchEssayHistory}>Retry</Button>
          </Card>
        ) : essayHistory.length === 0 ? (
          <Card className="p-12 text-center">
            <FileText className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-slate-900 mb-2">No essays yet</h3>
            <p className="text-slate-500 mb-4">
              You haven't submitted any essays yet. Start practicing to build your history!
            </p>
            <Button variant="primary" onClick={() => setViewMode('browse')}>
              Browse Essays
            </Button>
          </Card>
        ) : (
          <div className="space-y-4">
            {essayHistory.map((attempt) => {
              const date = new Date(attempt.submittedAt);
              const formattedDate = date.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              });

              return (
                <Card key={attempt.id} className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Badge variant="secondary" className="capitalize">
                          {attempt.subject}
                        </Badge>
                        <Badge
                          variant={attempt.status === 'graded' ? 'success' : 'warning'}
                        >
                          {attempt.status === 'graded' ? (
                            <>
                              <CheckCircle className="w-3 h-3 mr-1" />
                              Graded
                            </>
                          ) : (
                            <>
                              <Clock className="w-3 h-3 mr-1" />
                              {attempt.status === 'saved' ? 'Self-review' : attempt.status === 'failed' ? 'Grading failed' : 'Pending'}
                            </>
                          )}
                        </Badge>
                      </div>
                      <p className="text-slate-800 line-clamp-2 mb-2">
                        {attempt.questionText}
                      </p>
                      <p className="text-sm text-slate-500">
                        Submitted on {formattedDate}
                      </p>
                    </div>
                    <div className="text-right ml-4">
                      {attempt.status === 'graded' && attempt.score !== null ? (
                        <div>
                          <p className="text-2xl font-bold text-slate-900">
                            {attempt.score}/{attempt.maxScore}
                          </p>
                          <p className="text-sm text-slate-500">
                            {Math.round((attempt.score / attempt.maxScore) * 100)}%
                          </p>
                        </div>
                      ) : (
                        <p className="text-slate-400">-</p>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return null;
}
