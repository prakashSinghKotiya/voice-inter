import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createSession } from "../api/client";

const MAX_NAME_LENGTH = 50;

export default function Home() {
  const navigate = useNavigate();
  const [name, setName] = useState(() => localStorage.getItem("name") || "");
  const [validationError, setValidationError] = useState("");
  const [apiError, setApiError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const submitName = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setValidationError("Please enter your name.");
      return;
    }
    if (trimmed.length > MAX_NAME_LENGTH) {
      setValidationError(`Name must be ${MAX_NAME_LENGTH} characters or fewer.`);
      return;
    }

    setValidationError("");
    setApiError("");
    setIsLoading(true);

    try {
      const data = await createSession(trimmed);
      localStorage.setItem("sessionId", data.sessionId);
      localStorage.setItem("name", data.user?.name || trimmed);
      localStorage.removeItem("interview");
      localStorage.removeItem("interviewIndex");
      navigate("/setup");
    } catch (err) {
      setApiError(err.message || "Failed to create session. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isLoading) {
      submitName();
    }
  };

  return (
    <main className="page-container">
      <section className="card">
        <header className="card-header">
          <h1>Voice Mock Interview</h1>
          <p className="subtitle">
            Practice technical interviews with spoken questions and voice answers.
          </p>
        </header>

        <form onSubmit={handleSubmit} noValidate className="stack">
          <div className="field">
            <label htmlFor="candidate-name" className="label">
              Your Name
            </label>
            <input
              id="candidate-name"
              type="text"
              className="input"
              placeholder="e.g. Riya"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (validationError) setValidationError("");
              }}
              disabled={isLoading}
              autoComplete="name"
              aria-invalid={Boolean(validationError)}
              aria-describedby={validationError ? "name-error" : "name-hint"}
            />
            <p id="name-hint" className="hint">
              Up to {MAX_NAME_LENGTH} characters.
            </p>
            {validationError && (
              <p id="name-error" className="field-error" role="alert">
                {validationError}
              </p>
            )}
          </div>

          {apiError && (
            <div className="alert alert-error" role="alert">
              <span>{apiError}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={submitName}
                disabled={isLoading}
              >
                Retry
              </button>
            </div>
          )}

          <div className="actions">
            <button type="submit" className="btn btn-primary" disabled={isLoading}>
              {isLoading ? "Starting session..." : "Continue"}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
