import { useCallback, useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { completeInterview, submitAnswer } from "../api/client";
import { useSpeechRecognition } from "../hooks/useSpeechRecognition";
import { useSpeechSynthesis } from "../hooks/useSpeechSynthesis";

function appendText(base, addition) {
  const cleanAdd = addition.trim();
  if (!cleanAdd) return base;
  if (!base.trim()) return cleanAdd;
  return `${base.replace(/\s+$/, "")} ${cleanAdd}`;
}

function readStoredInterview() {
  try {
    const raw = localStorage.getItem("interview");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function readStoredIndex(maxLength) {
  const parsed = Number.parseInt(localStorage.getItem("interviewIndex") || "0", 10);
  if (Number.isNaN(parsed) || parsed < 0) return 0;
  return maxLength > 0 ? Math.min(parsed, maxLength - 1) : 0;
}

export default function Interview() {
  const navigate = useNavigate();
  const location = useLocation();

  const sessionId = localStorage.getItem("sessionId");
  const [interview] = useState(() => location.state?.interview || readStoredInterview());
  const questions = interview?.questions || [];

  const [currentIndex, setCurrentIndex] = useState(() => readStoredIndex(questions.length));
  const [answerText, setAnswerText] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [apiError, setApiError] = useState("");
  const [failedAction, setFailedAction] = useState(null);

  const { isSpeaking, speak, cancel } = useSpeechSynthesis();
  const handleCommitSpeech = useCallback((chunk) => {
    setAnswerText((prev) => appendText(prev, chunk));
  }, []);
  const {
    isSupported: isSttSupported,
    isListening,
    liveTranscript,
    error: sttError,
    start: startListening,
    stop: stopListening,
    abort: abortListening,
    clearError: clearSttError,
  } = useSpeechRecognition({ onCommit: handleCommitSpeech });

  const currentQuestion = questions[currentIndex] || null;
  const currentQuestionText = currentQuestion?.question || "";

  // Read each new question aloud and cancel speech when changing questions or unmounting.
  useEffect(() => {
    if (!currentQuestionText) return undefined;
    speak(currentQuestionText);
    return () => {
      cancel();
    };
  }, [currentIndex, currentQuestionText, speak, cancel]);

  useEffect(() => {
    localStorage.setItem("interviewIndex", String(currentIndex));
  }, [currentIndex]);

  if (!sessionId) {
    return <Navigate to="/" replace />;
  }

  if (!interview?._id || questions.length === 0) {
    return <Navigate to="/setup" replace />;
  }

  const status = isProcessing
    ? "Processing"
    : isListening
      ? "Listening"
      : isSpeaking
        ? "Speaking"
        : "Ready";

  const displayAnswer = liveTranscript ? appendText(answerText, liveTranscript) : answerText;

  const finishInterview = async () => {
    setIsProcessing(true);
    setApiError("");
    setFailedAction(null);

    try {
      const data = await completeInterview(interview._id);
      navigate("/done", { replace: true, state: { interview: data?.interview || null } });
    } catch (err) {
      setApiError(err.message || "Failed to finish interview. Please try again.");
      setFailedAction("complete");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSubmit = async () => {
    const trimmedAnswer = displayAnswer.trim();
    if (!trimmedAnswer || isProcessing || isSpeaking || isListening) return;

    const isLastQuestion = currentIndex + 1 >= questions.length;
    setIsProcessing(true);
    setApiError("");
    setFailedAction(null);

    try {
      await submitAnswer(interview._id, {
        questionNumber: currentQuestion.questionNumber,
        answer: trimmedAnswer,
      });

      if (isLastQuestion) {
        try {
          const data = await completeInterview(interview._id);
          navigate("/done", { replace: true, state: { interview: data?.interview || null } });
        } catch (completeErr) {
          setApiError(completeErr.message || "Answer saved, but failed to finalize interview.");
          setFailedAction("complete");
        }
      } else {
        setAnswerText("");
        clearSttError();
        setCurrentIndex((prev) => prev + 1);
      }
    } catch (err) {
      setApiError(err.message || "Failed to submit answer. Your transcript is preserved.");
      setFailedAction("submit");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSkip = () => {
    if (isProcessing) return;
    cancel();
    abortListening();
    clearSttError();
    setApiError("");
    setFailedAction(null);
    setAnswerText("");

    if (currentIndex + 1 >= questions.length) {
      finishInterview();
    } else {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const handleEndInterview = () => {
    if (isProcessing) return;
    cancel();
    abortListening();
    clearSttError();
    finishInterview();
  };

  const handleRepeatQuestion = () => {
    if (isProcessing || isListening) return;
    speak(currentQuestionText);
  };

  const handleStartAnswering = () => {
    if (!isSttSupported || isSpeaking || isListening || isProcessing) return;
    setApiError("");
    clearSttError();
    startListening();
  };

  const handleStopAnswering = () => {
    if (!isListening || isProcessing) return;
    stopListening();
  };

  const handleRetryStt = () => {
    clearSttError();
    if (!isSpeaking && !isProcessing) {
      startListening();
    }
  };

  const handleRetryApi = () => {
    if (failedAction === "complete") {
      finishInterview();
    } else if (failedAction === "submit") {
      handleSubmit();
    }
  };

  const handleAnswerChange = (e) => {
    if (isListening) {
      abortListening();
    }
    setAnswerText(e.target.value);
  };

  return (
    <main className="page-container">
      <section className="card">
        <div className="interview-topbar">
          <div>
            <p className="eyebrow">
              Question {currentIndex + 1} of {questions.length}
            </p>
            {currentQuestion?.topic && <span className="topic-badge">{currentQuestion.topic}</span>}
          </div>

          <div
            className={`status-pill status-${status.toLowerCase()}`}
            aria-live="polite"
            aria-atomic="true"
          >
            <span className="status-dot" aria-hidden="true" />
            <span>{status}</span>
          </div>
        </div>

        {!isSttSupported && (
          <div className="alert alert-warning" role="status">
            <span>
              Speech recognition is unavailable in this browser. Please use Chrome or Edge for voice
              input, or type your answers below.
            </span>
          </div>
        )}

        <div className="question-box">
          <h1 className="question-text">{currentQuestionText}</h1>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleRepeatQuestion}
            disabled={isProcessing || isListening}
          >
            Repeat Question
          </button>
        </div>

        {sttError && (
          <div className="alert alert-error" role="alert">
            <span>{sttError.message}</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleRetryStt}
              disabled={isSpeaking || isProcessing}
            >
              Retry
            </button>
          </div>
        )}

        {apiError && (
          <div className="alert alert-error" role="alert">
            <span>{apiError}</span>
            {failedAction && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleRetryApi}
                disabled={isProcessing}
              >
                Retry
              </button>
            )}
          </div>
        )}

        <div className="field">
          <label htmlFor="answer-transcript" className="label">
            Your Answer
          </label>
          <textarea
            id="answer-transcript"
            className="textarea"
            rows={6}
            placeholder={
              isSttSupported
                ? 'Click "Start Answering" to speak, or type your answer here...'
                : "Type your answer here..."
            }
            value={displayAnswer}
            onChange={handleAnswerChange}
            disabled={isProcessing}
          />
          <p className="hint">
            {isSpeaking
              ? "Please wait while the question is being read aloud."
              : isListening
                ? "Listening... Speak clearly, then click Stop when finished to review and submit."
                : "Review or edit your answer before submitting."}
          </p>
        </div>

        <div className="controls-grid">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleStartAnswering}
            disabled={!isSttSupported || isSpeaking || isListening || isProcessing}
          >
            Start Answering
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleStopAnswering}
            disabled={!isListening || isProcessing}
          >
            Stop
          </button>

          <button
            type="button"
            className="btn btn-success"
            onClick={handleSubmit}
            disabled={isProcessing || isSpeaking || isListening || !displayAnswer.trim()}
          >
            {isProcessing ? "Submitting..." : "Submit Answer"}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleSkip}
            disabled={isProcessing}
          >
            Skip
          </button>

          <button
            type="button"
            className="btn btn-danger"
            onClick={handleEndInterview}
            disabled={isProcessing}
          >
            End Interview
          </button>
        </div>
      </section>
    </main>
  );
}
