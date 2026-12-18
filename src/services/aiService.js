import { auth } from "../config/firebase";

/**
 * React-facing AI evaluation service.
 *
 * The browser sends only a question id and the candidate's response. The
 * backend reloads the private reference answer and weighted grading rubric
 * from Firestore before calling the AI provider.
 */

const API_BASE_URL = (process.env.REACT_APP_API_BASE_URL || "http://localhost:5001/api").replace(
  /\/$/,
  "",
);

async function getIdToken() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Authenticated Firebase user is required.");
  }

  return user.getIdToken();
}

async function readJsonResponse(response) {
  let payload = null;

  try {
    payload = await response.json();
  } catch (error) {
    // The HTTP status still gives the caller a useful error below.
  }

  if (!response.ok) {
    const message =
      payload?.error || payload?.message || `AI evaluation request failed (${response.status}).`;
    const serviceError = new Error(message);
    serviceError.code = payload?.code || "ai-evaluation-error";
    serviceError.status = response.status;
    serviceError.quota = payload?.quota || null;
    serviceError.retryAfterSeconds = payload?.retryAfterSeconds || null;
    throw serviceError;
  }

  return payload;
}

function validateEvaluation(evaluation) {
  const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const optionalList = (key, predicate) =>
    evaluation[key] === undefined ||
    (Array.isArray(evaluation[key]) && evaluation[key].every(predicate));
  const isText = (value) => typeof value === "string";
  const isCriterion = (value) =>
    isObject(value) &&
    isText(value.name) &&
    isText(value.feedback) &&
    Number.isFinite(value.awardedPoints) &&
    Number.isFinite(value.maxPoints) &&
    value.maxPoints >= 0 &&
    value.awardedPoints >= 0 &&
    value.awardedPoints <= value.maxPoints;

  if (
    !isObject(evaluation) ||
    !Number.isFinite(evaluation.score) ||
    evaluation.score < 0 ||
    evaluation.score > 100 ||
    !isText(evaluation.feedback) ||
    !evaluation.feedback.trim() ||
    !["strengths", "weaknesses", "suggestions"].every((key) => optionalList(key, isText)) ||
    !optionalList("criterionResults", isCriterion)
  ) {
    // A successful HTTP response may already have consumed an evaluation.
    // Do not present a fabricated score or invite an unsafe duplicate retry.
    const error = new Error("The AI evaluation response could not be displayed safely.");
    error.code = "EVALUATION_RESPONSE_INVALID";
    throw error;
  }

  return evaluation;
}

export const aiService = {
  async evaluateAnswer({
    questionId,
    userAnswer,
    sessionId = null,
    jobRole = "",
    experienceLevel = "",
  } = {}) {
    if (!questionId) {
      throw new Error("Question ID is required.");
    }

    if (!userAnswer || !String(userAnswer).trim()) {
      throw new Error("User answer is required.");
    }

    const idToken = await getIdToken();

    const response = await fetch(`${API_BASE_URL}/evaluate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        requestId: `evaluation-${Date.now()}`,
        questionId,
        candidateResponse: String(userAnswer).trim(),
        metadata: {
          sessionId,
          jobRole,
          experienceLevel,
        },
      }),
    });

    const payload = await readJsonResponse(response);

    return validateEvaluation(payload?.evaluation);
  },
};
