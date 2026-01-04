'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import api, { getCached } from '../../../utils/api';
import { useAuth } from '../../../context/AuthContext';
import type { AxiosError } from 'axios';
import Cookies from 'js-cookie';

interface Question {
  _id: string;
  text: string;
  options: string[];
  type: string;
  layer: number;
}

interface AssessmentData {
  skillId: string;
  layer: number;
  questions: Question[];
}

interface Resource {
  title: string;
  url: string;
  type?: string;
}

// Helper for shuffling array
const shuffleArray = <T,>(array: T[]) => {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};

export default function AssessmentPage() {
  const params = useParams();
  const skillId = params.skillId as string;
  const router = useRouter();
  const { refreshUser } = useAuth();

  const [assessment, setAssessment] = useState<AssessmentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [answers, setAnswers] = useState<{ [key: string]: number | string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ passed: boolean; score: number; msg: string; feedback?: string; fairnessScore?: number; nextLayer: number | null; resources?: Resource[]; banned?: boolean } | null>(null);
  const [notAvailable, setNotAvailable] = useState(false);
  const [resources, setResources] = useState<Resource[]>([]);

  // Anti-Cheat State
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [violations, setViolations] = useState(0);
  const [timeLeft, setTimeLeft] = useState(600); // 10 minutes
  const [started, setStarted] = useState(false);
  const [displayQuestions, setDisplayQuestions] = useState<{ q: Question, shuffledOptions: { text: string, originalIndex: number }[] }[]>([]);

  // Timer Ref
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const devtoolsRef = useRef<NodeJS.Timeout | null>(null);
  const [banTriggered, setBanTriggered] = useState(false);
  const [optionChanges, setOptionChanges] = useState(0);
  const [focusLossSeconds, setFocusLossSeconds] = useState(0);
  const [startTs, setStartTs] = useState<number | null>(null);
  const [idleSeconds, setIdleSeconds] = useState(0);
  const lastMouseMoveRef = useRef<number>(Date.now());
  const focusLossRef = useRef<NodeJS.Timeout | null>(null);
  const [questionTimes, setQuestionTimes] = useState<{ [id: string]: number[] }>({});
  const isSubmittedRef = useRef(false);

  // Load Assessment
  useEffect(() => {
    // Check for reload violation
    const checkReloadViolation = async () => {
      if (typeof window !== 'undefined' && sessionStorage.getItem('violated_reload') === 'true') {
        sessionStorage.removeItem('violated_reload');
        alert('Assessment terminated: Illegal reload detected.');
        try {
          const res = await api.post(`/assessment/${skillId}/submit`, {
             answers: {},
             behaviourSummary: {},
             instantBan: true,
             violationReason: 'Page Reload'
          });
          if (res.data.banned) {
            Cookies.remove('token');
            localStorage.removeItem('token');
            window.location.href = '/login';
          }
        } catch (e) {
          console.error('Reload ban failed', e);
        }
        return true;
      }
      return false;
    };

    const fetchAssessment = async () => {
      if (await checkReloadViolation()) return;

      try {
        const res = await getCached<AssessmentData>(`/assessment/${skillId}`);
        // Randomize Questions
        const questions = shuffleArray(res.data.questions);
        
        // Prepare Display Data (Shuffle Options)
        const displayData = questions.map(q => {
          if (q.type === 'mcq') {
            const optionsWithIndex = q.options.map((opt, idx) => ({ text: opt, originalIndex: idx }));
            return {
              q,
              shuffledOptions: shuffleArray(optionsWithIndex)
            };
          }
          return { q, shuffledOptions: [] };
        });

        setAssessment({ ...res.data, questions });
        setDisplayQuestions(displayData);
      } catch (err) {
        console.error('Error fetching assessment', err);
        const axiosErr = err as AxiosError<unknown>;
        const status = axiosErr.response?.status;
        const serverMsg = (axiosErr.response?.data as { msg?: string } | undefined)?.msg;
        if (status === 404 && serverMsg === 'Skill not found in user profile') {
          router.push('/dashboard');
          return;
        }
        if (status === 404 && serverMsg === 'No assessment available for this level yet') {
          setNotAvailable(true);
          try {
            const skillsRes = await api.get('/skills');
            const skill = (skillsRes.data as Array<{ _id: string; resources?: Resource[] }>).find(s => s._id === skillId);
            setResources(skill?.resources || []);
          } catch {
            setResources([]);
          }
          setError('');
        } else {
          setError(serverMsg || 'Failed to load assessment');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchAssessment();
  }, [skillId, router]);

  const handleSubmit = useCallback(async (auto = false, extra: { instantBan?: boolean; violationReason?: string } = {}) => {
    if (!assessment || isSubmittedRef.current) return;
    
    // If not auto-submit, check answers
    if (!auto && Object.keys(answers).length !== assessment.questions.length) {
      alert('Please answer all questions before submitting.');
      return;
    }

    // Stop monitoring immediately
    isSubmittedRef.current = true;

    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch (e) { console.error(e); }
    }

    setSubmitting(true);
    try {
      const times: number[] = Object.values(questionTimes).map(arr => (arr.length ? arr[arr.length - 1] : 0));
      const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;
      const mean = avg;
      const variance = times.length ? times.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / times.length : 0;
      const duration = startTs ? Math.max(1, Math.round((Date.now() - startTs) / 1000)) : 1;
      const mouseIdlePercent = Math.min(100, Math.round((idleSeconds / duration) * 100));
      const behaviourSummary = {
        avgTimePerQuestion: Number(avg.toFixed(2)),
        timeVariance: Number(variance.toFixed(2)),
        mouseIdlePercent,
        optionChanges,
        focusLossSeconds,
        previousRiskScore: 0
      };
      const payload = { answers, behaviourSummary, instantBan: !!extra.instantBan, violationReason: extra.violationReason || '' };
      const res = await api.post(`/assessment/${skillId}/submit`, payload);
      setResult(res.data);
      if (res.data.banned) {
        Cookies.remove('token');
        localStorage.removeItem('token'); // Clear both just in case
        window.location.href = '/login';
        return;
      }
      await refreshUser();
    } catch (err) {
      console.error('Error submitting assessment', err);
      const axiosErr = err as AxiosError<unknown>;
      
      // If 401/403, interceptor handles logout. Don't block with alert.
      if (axiosErr.response?.status === 401 || axiosErr.response?.status === 403) {
        return;
      }

      const serverMsg = (axiosErr.response?.data as { msg?: string } | undefined)?.msg;
      alert(serverMsg || 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  }, [answers, assessment, refreshUser, skillId, questionTimes, startTs, idleSeconds, optionChanges, focusLossSeconds]);



  // Anti-Cheat: Event Listeners
  useEffect(() => {
    if (!started || result) return;

    const handleVisibilityChange = () => {
      if (isSubmittedRef.current) return;
      if (document.hidden) {
        if (!banTriggered) {
          setBanTriggered(true);
          handleSubmit(true, { instantBan: true, violationReason: 'Tab/window switch' });
        }
      }
    };

    const handleBlur = () => {
      if (isSubmittedRef.current) return;
      if (!focusLossRef.current) {
        focusLossRef.current = setInterval(() => {
          setFocusLossSeconds(s => s + 1);
        }, 1000);
      }
    };

    const handleFocus = () => {
      if (isSubmittedRef.current) return;
      if (focusLossRef.current) {
        clearInterval(focusLossRef.current);
        focusLossRef.current = null;
      }
    };

    const handleFullscreenChange = () => {
      if (isSubmittedRef.current) return;
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
        if (!banTriggered) {
          setBanTriggered(true);
          handleSubmit(true, { instantBan: true, violationReason: 'Exit fullscreen' });
        }
      } else {
        setIsFullscreen(true);
      }
    };

    const preventCopyPaste = (e: Event) => {
      if (isSubmittedRef.current) return;
      e.preventDefault();
      if (!banTriggered) {
        setBanTriggered(true);
        handleSubmit(true, { instantBan: true, violationReason: 'Copy/Paste/Right-click' });
      }
      return false;
    };

    const handleBeforeUnload = () => {
      if (isSubmittedRef.current) return;
      if (started && !result) {
        try {
          sessionStorage.setItem('violated_reload', 'true');
        } catch {}
      }
    };

    const handleMouseMove = () => {
      lastMouseMoveRef.current = Date.now();
    };

    window.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('contextmenu', preventCopyPaste);
    document.addEventListener('copy', preventCopyPaste);
    document.addEventListener('cut', preventCopyPaste);
    document.addEventListener('paste', preventCopyPaste);
    window.addEventListener('beforeunload', handleBeforeUnload);

    // Timer
    timerRef.current = setInterval(() => {
      if (isSubmittedRef.current) {
        if (timerRef.current) clearInterval(timerRef.current);
        return;
      }
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          handleSubmit(true, {});
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    // Idle tracker
    const idleRef = setInterval(() => {
      if (isSubmittedRef.current) return;
      if (Date.now() - lastMouseMoveRef.current > 3000) {
        setIdleSeconds(s => s + 1);
      }
    }, 1000);

    // DevTools detection (basic)
    devtoolsRef.current = setInterval(() => {
      if (isSubmittedRef.current) return;
      const threshold = 160;
      const opened = Math.abs(window.outerWidth - window.innerWidth) > threshold || Math.abs(window.outerHeight - window.innerHeight) > threshold;
      if (opened && !banTriggered) {
        setBanTriggered(true);
        handleSubmit(true, { instantBan: true, violationReason: 'DevTools open' });
      }
    }, 1000);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('contextmenu', preventCopyPaste);
      document.removeEventListener('copy', preventCopyPaste);
      document.removeEventListener('cut', preventCopyPaste);
      document.removeEventListener('paste', preventCopyPaste);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (timerRef.current) clearInterval(timerRef.current);
      if (devtoolsRef.current) clearInterval(devtoolsRef.current);
      if (focusLossRef.current) clearInterval(focusLossRef.current);
      clearInterval(idleRef);
    };
  }, [started, result, submitting, handleSubmit, banTriggered]);

  useEffect(() => {
    try {
      if (sessionStorage.getItem('violated_reload') === 'true' && !result && !banTriggered) {
        setBanTriggered(true);
        alert('Assessment terminated: Page reload detected.');
        handleSubmit(true, { instantBan: true, violationReason: 'Page reload/refresh' });
        sessionStorage.removeItem('violated_reload');
      }
    } catch {}
  }, [result, banTriggered]);

  const enterFullscreen = async () => {
    try {
      await document.documentElement.requestFullscreen();
      setIsFullscreen(true);
      setStarted(true);
      setStartTs(Date.now());
      try { sessionStorage.setItem('violated_reload', 'false'); } catch {}
    } catch (err) {
      console.error('Error entering fullscreen', err);
      alert('Fullscreen is required for this assessment.');
    }
  };

  const handleOptionSelect = (questionId: string, originalIndex: number) => {
    setAnswers(prev => {
      const prevValue = prev[questionId];
      if (prevValue !== undefined && prevValue !== originalIndex) {
        setOptionChanges(c => c + 1);
      }
      const now = Date.now();
      setQuestionTimes(qt => {
        const arr = qt[questionId] || [];
        const start = startTs || now;
        const delta = Math.max(0, Math.round((now - start) / 1000));
        return { ...qt, [questionId]: [...arr, delta] };
      });
      return {
        ...prev,
        [questionId]: originalIndex
      };
    });
  };



  if (loading) return <div className="min-h-screen flex items-center justify-center">Loading assessment...</div>;

  if (notAvailable) {
    // ... (Existing Not Available UI)
    return (
      <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto bg-white rounded-lg shadow p-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Assessment Coming Soon</h1>
          <p className="text-gray-600 mb-6">
            This layer does not have questions available yet. In the meantime, explore curated learning resources:
          </p>
          {resources.length > 0 ? (
            <ul className="space-y-3">
              {resources.map((r, idx) => (
                <li key={idx} className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{r.title}</p>
                    <p className="text-xs text-gray-500">{r.type || 'resource'}</p>
                  </div>
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-600 hover:text-indigo-800 text-sm font-medium"
                  >
                    Open
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-gray-500">No resources found for this skill.</p>
          )}
          <div className="mt-6 flex gap-3">
            <button
              onClick={() => router.push('/dashboard')}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700"
            >
              Return to Dashboard
            </button>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md bg-white text-gray-700 hover:bg-gray-50"
            >
              Retry Later
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <div className="bg-red-50 text-red-700 p-4 rounded-lg mb-4">
          {error}
        </div>
        <button 
          onClick={() => router.push('/dashboard')}
          className="text-indigo-600 hover:text-indigo-800 font-medium"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  // Lobby / Start Screen
  if (!started && !result) {
    return (
      <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-xl shadow-2xl p-8 text-center">
          <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-indigo-100 mb-6">
            <svg className="h-8 w-8 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <h2 className="text-3xl font-extrabold text-gray-900 mb-2">Proctored Assessment</h2>
          <p className="text-gray-500 mb-6">
            This is a high-stakes verification environment. Strict anti-cheat rules are in effect.
          </p>
          
          <div className="bg-red-50 rounded-lg p-4 text-left mb-8">
            <h3 className="text-sm font-bold text-red-800 uppercase tracking-wide mb-2">Rules of Conduct</h3>
            <ul className="list-disc list-inside text-sm text-red-700 space-y-1">
              <li>Full screen is mandatory.</li>
              <li>Do not switch tabs or minimize.</li>
              <li>No copy, paste, or right-click allowed.</li>
              <li>Time limit: 10 minutes.</li>
              <li>3 Violations = Automatic Failure.</li>
            </ul>
          </div>

          <button
            onClick={enterFullscreen}
            className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-base font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all transform hover:scale-105"
          >
            Start Assessment
          </button>
        </div>
      </div>
    );
  }

  if (result) {
    return (
      <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md mx-auto bg-white rounded-lg shadow-lg overflow-hidden">
          <div className={`p-6 ${result.passed ? 'bg-green-50' : 'bg-red-50'} text-center`}>
            <div className={`mx-auto flex items-center justify-center h-12 w-12 rounded-full ${result.passed ? 'bg-green-100' : 'bg-red-100'} mb-4`}>
              {result.passed ? (
                <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              )}
            </div>
            <h2 className="text-2xl font-bold mb-2">{result.passed ? 'Assessment Passed!' : 'Assessment Failed'}</h2>
            <p className="text-gray-600 mb-4">You scored {result.score.toFixed(0)}%</p>
            <p className="text-sm text-gray-500 mb-6">{result.msg}</p>
            
            {result.fairnessScore !== undefined && (
              <div className="mb-4">
                 <div className="inline-block px-4 py-2 bg-purple-50 rounded-lg border border-purple-100">
                   <span className="text-purple-900 font-bold text-lg">AI Fairness Score: {result.fairnessScore} / 100</span>
                 </div>
              </div>
            )}

            {result.feedback && (
              <div className="mb-6 p-3 bg-blue-50 text-blue-800 text-sm rounded-md">
                <strong>Analysis:</strong> {result.feedback}
              </div>
            )}
            
            {!result.passed && result.resources && result.resources.length > 0 && (
              <div className="text-left mb-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Recommended Learning</h3>
                <ul className="space-y-2">
                  {result.resources.map((r, idx) => (
                    <li key={idx} className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{r.title}</p>
                        <p className="text-xs text-gray-500">{r.type || 'resource'}</p>
                      </div>
                      <a
                        href={r.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-600 hover:text-indigo-800 text-sm font-medium"
                      >
                        Open
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-3">
              <button
                onClick={() => router.push('/dashboard')}
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
              >
                Return to Dashboard
              </button>
              {!result.passed && (
                <button
                  onClick={() => window.location.reload()}
                  className="w-full flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                >
                  Retry Assessment
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8 select-none">
      <div className="max-w-4xl mx-auto">
        {/* Header with Timer and Status */}
        <div className="bg-white rounded-xl shadow-md p-4 mb-6 flex justify-between items-center sticky top-4 z-10 border border-gray-200">
          <div>
            <h1 className="text-lg font-bold text-gray-900">Layer {assessment?.layer} Assessment</h1>
            <div className="text-xs text-gray-500">
              Violations: <span className={`font-bold ${violations > 0 ? 'text-red-600' : 'text-green-600'}`}>{violations}/3</span>
            </div>
          </div>
          <div className="flex items-center space-x-4">
             <div className={`text-2xl font-mono font-bold ${timeLeft < 60 ? 'text-red-600 animate-pulse' : 'text-gray-900'}`}>
               {formatTime(timeLeft)}
             </div>
          </div>
        </div>

        <div className="space-y-6">
          {displayQuestions.map((item, index) => {
            const { q, shuffledOptions } = item;
            return (
              <div key={q._id} className="bg-white shadow overflow-hidden sm:rounded-lg p-6">
                <div className="mb-4">
                  <span className="text-xs font-semibold text-indigo-600 tracking-wide uppercase mb-1 block">Question {index + 1}</span>
                  <h3 className="text-lg font-medium text-gray-900 whitespace-pre-wrap font-mono text-sm bg-gray-50 p-3 rounded border border-gray-100">
                    {q.text}
                  </h3>
                </div>
                
                {q.type === 'coding' ? (
                  <div className="mt-1">
                    <textarea
                      rows={6}
                      name={`question-${q._id}`}
                      className="shadow-sm focus:ring-indigo-500 focus:border-indigo-500 block w-full sm:text-sm border-gray-300 rounded-md p-2 font-mono"
                      placeholder="Type your code here..."
                      value={(answers[q._id] as string) || ''}
                      onChange={(e) => setAnswers({ ...answers, [q._id]: e.target.value })}
                      onPaste={(e) => e.preventDefault()}
                    />
                    <p className="mt-2 text-xs text-gray-500">
                      Copy/Paste is disabled. Type your solution manually.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {shuffledOptions.map((opt, optIndex) => (
                      <div
                        key={optIndex}
                        onClick={() => handleOptionSelect(q._id, opt.originalIndex)}
                        className={`
                        relative block rounded-lg border px-6 py-4 cursor-pointer hover:border-indigo-300 transition-colors
                        ${answers[q._id] === opt.originalIndex ? 'border-indigo-500 ring-1 ring-indigo-500 bg-indigo-50' : 'border-gray-300'}
                      `}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center">
                            <input
                              type="radio"
                              name={`question-${q._id}`}
                              checked={answers[q._id] === opt.originalIndex}
                              onChange={() => { }}
                              className="h-4 w-4 text-indigo-600 border-gray-300 focus:ring-indigo-500"
                            />
                            <span className="ml-3 text-sm font-medium text-gray-900 font-mono">
                              {opt.text}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-8 flex justify-end pb-10">
          <button
            onClick={() => handleSubmit(false)}
            disabled={submitting}
            className={`
              inline-flex justify-center py-3 px-8 border border-transparent shadow-lg text-lg font-medium rounded-md text-white 
              ${submitting ? 'bg-indigo-400' : 'bg-indigo-600 hover:bg-indigo-700'}
              focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all
            `}
          >
            {submitting ? 'Submitting...' : 'Submit Assessment'}
          </button>
        </div>
      </div>
    </div>
  );
}
