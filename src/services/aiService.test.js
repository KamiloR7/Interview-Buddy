import { aiService } from "./aiService";
import { auth } from "../config/firebase";

jest.mock("../config/firebase", () => ({
  auth: { currentUser: { getIdToken: jest.fn() } },
}));

const valid = {
  score: 82,
  feedback: "Correct approach; explain the time complexity.",
  strengths: ["Correct approach"],
  weaknesses: ["Missing complexity"],
  suggestions: ["Explain runtime"],
  criterionResults: [
    { name: "Correctness", awardedPoints: 8, maxPoints: 10, feedback: "Mostly correct" },
  ],
};
const originalFetch = global.fetch;
const evaluate = () =>
  aiService.evaluateAnswer({ questionId: "q1", userAnswer: "  My answer  ", sessionId: "s1" });

beforeEach(() => {
  auth.currentUser.getIdToken.mockResolvedValue("test-token");
  global.fetch = jest.fn();
});
afterEach(() => {
  global.fetch = originalFetch;
});

test("returns the supported feedback contract unchanged and sends the trimmed response", async () => {
  global.fetch.mockResolvedValue({ ok: true, json: async () => ({ evaluation: valid }) });
  await expect(evaluate()).resolves.toEqual(valid);
  const options = global.fetch.mock.calls[0][1];
  expect(options.headers.Authorization).toBe("Bearer test-token");
  expect(JSON.parse(options.body)).toMatchObject({
    candidateResponse: "My answer",
    metadata: { sessionId: "s1" },
  });
});

test("accepts a genuine zero score and omitted optional lists", async () => {
  global.fetch.mockResolvedValue({
    ok: true,
    json: async () => ({ evaluation: { score: 0, feedback: "Incorrect answer." } }),
  });
  await expect(evaluate()).resolves.toEqual({ score: 0, feedback: "Incorrect answer." });
});

test.each([
  undefined,
  null,
  {},
  [],
  { ...valid, score: "82" },
  { ...valid, score: -1 },
  { ...valid, score: 101 },
  { ...valid, score: NaN },
  { ...valid, feedback: {} },
  { ...valid, feedback: " " },
  { ...valid, strengths: [{}] },
  { ...valid, weaknesses: null },
  { ...valid, suggestions: "Explain runtime" },
  { ...valid, criterionResults: [null] },
  {
    ...valid,
    criterionResults: [{ name: "Bad", awardedPoints: 11, maxPoints: 10, feedback: "Invalid" }],
  },
])(
  "rejects malformed evaluation %# without false success or an automatic retry",
  async (evaluation) => {
    global.fetch.mockResolvedValue({ ok: true, json: async () => ({ evaluation }) });
    await expect(evaluate()).rejects.toMatchObject({ code: "EVALUATION_RESPONSE_INVALID" });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  },
);

test("treats invalid successful JSON as an uncertain evaluation", async () => {
  global.fetch.mockResolvedValue({
    ok: true,
    json: async () => {
      throw new Error("Invalid JSON");
    },
  });
  await expect(evaluate()).rejects.toMatchObject({ code: "EVALUATION_RESPONSE_INVALID" });
});

test.each([
  "DAILY_EVALUATION_LIMIT_EXCEEDED",
  "EVALUATION_ATTEMPT_LIMIT",
  "AI_TEMPORARILY_UNAVAILABLE",
  "EVALUATION_REVIEW_REQUIRED",
])("preserves the backend %s error contract", async (code) => {
  const quota = { limit: 20, used: 20, remaining: 0 };
  global.fetch.mockResolvedValue({
    ok: false,
    status: 429,
    json: async () => ({ code, error: "Controlled failure", quota, retryAfterSeconds: 5 }),
  });
  await expect(evaluate()).rejects.toMatchObject({
    code,
    status: 429,
    quota,
    retryAfterSeconds: 5,
  });
  expect(global.fetch).toHaveBeenCalledTimes(1);
});
