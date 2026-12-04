import { useLocation, useNavigate } from "react-router-dom";

export default function Done() {
  const navigate = useNavigate();
  const location = useLocation();
  const review = location.state?.interview?.review || null;

  const handleStartNew = () => {
    localStorage.clear();
    navigate("/", { replace: true });
  };

  return (
    <main className="page-container">
      <section className="card done-card">
        <header className="card-header">
          <h1>Interview completed</h1>
          <p className="subtitle">Thank you for completing your voice mock interview.</p>
        </header>

        {review && (
          <div className="summary-box">
            <h2>Summary</h2>
            <p>
              <strong>Score:</strong> {review.totalScore} / {review.maxScore} ({review.percentage}%)
            </p>
            {review.overallFeedback && <p>{review.overallFeedback}</p>}
          </div>
        )}

        <div className="actions">
          <button type="button" className="btn btn-primary" onClick={handleStartNew}>
            Start new interview
          </button>
        </div>
      </section>
    </main>
  );
}
