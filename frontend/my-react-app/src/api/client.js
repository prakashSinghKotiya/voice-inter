const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:3000").replace(/\/+$/, "");

async function request(path, options = {}) {
  const { body, headers, ...rest } = options;

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      credentials: "include", // Send and receive the signed session cookie (`sid`)
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      ...rest,
    });
  } catch {
    const networkError = new Error("Unable to reach the server. Please check your connection and try again.");
    networkError.status = 0;
    throw networkError;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const firstIssue = Array.isArray(data?.errors) && data.errors[0]?.message;
    const message = firstIssue || data?.message || `Request failed (${response.status})`;
    const apiError = new Error(message);
    apiError.status = response.status;
    apiError.data = data;
    throw apiError;
  }

  return data;
}

export function createSession(name) {
  return request("/api/users/session", {
    method: "POST",
    body: { name },
  });
}

export function startInterview({ topics, level, questionsNo }) {
  return request("/api/interviews/start", {
    method: "POST",
    body: { topics, level, questionsNo },
  });
}

export function getInterview(interviewId) {
  return request(`/api/interviews/${encodeURIComponent(interviewId)}`);
}

export function submitAnswer(interviewId, { questionNumber, answer }) {
  return request(`/api/interviews/${encodeURIComponent(interviewId)}/answer`, {
    method: "POST",
    body: { questionNumber, answer },
  });
}

export function completeInterview(interviewId) {
  return request(`/api/interviews/${encodeURIComponent(interviewId)}/complete`, {
    method: "POST",
  });
}
