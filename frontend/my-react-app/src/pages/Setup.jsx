import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { startInterview } from "../api/client";

const TOPICS = ["React", "Node.js", "DSA", "System Design", "SQL", "JavaScript"];
const DIFFICULTIES = ["Easy", "Medium", "Hard"];
const QUESTION_COUNTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export default function Setup() {
  const navigate = useNavigate();
  const sessionId = localStorage.getItem("sessionId");
  const name = localStorage.getItem("name") || "Candidate";

  const [selectedTopics, setSelectedTopics] = useState(["React"]);
  const [difficulty, setDifficulty] = useState("Medium");
  const [questionCount, setQuestionCount] = useState(5);
  const [validationError, setValidationError] = useState("");
  const [apiError, setApiError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  if (!sessionId) {
    return <Navigate to="/" replace />;
  }

  const toggleTopic = (topic) => {
    setValidationError("");
    setSelectedTopics((prev) =>
      prev.includes(topic) ? prev.filter((item) => item !== topic) : [...prev, topic]
    );
  };

  const launchInterview = async () => {
    if (selectedTopics.length === 0) {
      setValidationError("Please select at least one topic.");
      return;
    }

    setValidationError("");
    setApiError(null);
    setIsLoading(true);

    try {
      const data = await startInterview({
        topics: selectedTopics,
        level: difficulty.toLowerCase(),
        questionsNo: Number(questionCount),
      });

      const interview = data.interview;
      if (!interview || !Array.isArray(interview.questions) || interview.questions.length === 0) {
        throw new Error("No interview questions were returned by the server.");
      }

      localStorage.setItem("interview", JSON.stringify(interview));
      localStorage.setItem("interviewIndex", "0");
      navigate("/interview", { state: { interview } });
    } catch (err) {
      setApiError({
        message: err.message || "Failed to start interview.",
        status: err.status,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isLoading) {
      launchInterview();
    }
  };

  return (
    <main className="page-container">
      <section className="card">
        <header className="card-header">
          <p className="eyebrow">Interview Setup</p>
          <h1>Hi, {name}</h1>
          <p className="subtitle">Choose your topics, difficulty, and number of questions.</p>
        </header>

        <form onSubmit={handleSubmit} className="stack">
          <fieldset className="fieldset" disabled={isLoading}>
            <legend className="label">Topics (select at least one)</legend>
            <div className="chip-group">
              {TOPICS.map((topic) => {
                const checked = selectedTopics.includes(topic);
                return (
                  <label key={topic} className={`chip ${checked ? "chip-selected" : ""}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleTopic(topic)}
                      className="sr-only-input"
                    />
                    <span>{topic}</span>
                  </label>
                );
              })}
            </div>
            {validationError && (
              <p className="field-error" role="alert">
                {validationError}
              </p>
            )}
          </fieldset>

          <fieldset className="fieldset" disabled={isLoading}>
            <legend className="label">Difficulty</legend>
            <div className="radio-group">
              {DIFFICULTIES.map((level) => (
                <label key={level} className={`radio-pill ${difficulty === level ? "radio-selected" : ""}`}>
                  <input
                    type="radio"
                    name="difficulty"
                    value={level}
                    checked={difficulty === level}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="sr-only-input"
                  />
                  <span>{level}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="question-count" className="label">
              Number of Questions
            </label>
            <select
              id="question-count"
              className="select"
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              disabled={isLoading}
            >
              {QUESTION_COUNTS.map((count) => (
                <option key={count} value={count}>
                  {count} {count === 1 ? "question" : "questions"}
                </option>
              ))}
            </select>
          </div>

          <div className="summary-box" aria-label="Selection summary">
            <h2>Summary</h2>
            <p>
              <strong>Topics:</strong>{" "}
              {selectedTopics.length > 0 ? selectedTopics.join(", ") : "None selected"}
            </p>
            <p>
              <strong>Difficulty:</strong> {difficulty}
            </p>
            <p>
              <strong>Questions:</strong> {questionCount}
            </p>
          </div>

          {apiError && (
            <div className="alert alert-error" role="alert">
              <div className="alert-content">
                <p>{apiError.message}</p>
                {apiError.status === 401 && (
                  <Link to="/" className="inline-link">
                    Go back and start a new session
                  </Link>
                )}
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={launchInterview}
                disabled={isLoading}
              >
                Retry
              </button>
            </div>
          )}

          <div className="actions">
            <button type="submit" className="btn btn-primary" disabled={isLoading}>
              {isLoading ? "Generating questions..." : "Start Interview"}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
