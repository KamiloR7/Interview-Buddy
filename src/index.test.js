const originalEnv = process.env;

beforeEach(() => {
  document.body.innerHTML = '<div id="root"></div>';
  process.env = { ...originalEnv, REACT_APP_FIREBASE_API_KEY: "invalid" };
});

afterEach(() => {
  process.env = originalEnv;
  jest.resetModules();
});

test("missing configuration displays a safe error before Firebase loads", () => {
  const loadAuthStyles = jest.fn(() => ({}));
  jest.doMock("./styles/auth.css", loadAuthStyles);
  const bootstrap = jest.fn();
  jest.doMock("./bootstrap", bootstrap);
  require("./index");
  expect(loadAuthStyles).toHaveBeenCalled();
  expect(bootstrap).not.toHaveBeenCalled();
  const message = document.querySelector('[role="alert"]').textContent;
  expect(message).toContain("REACT_APP_FIREBASE_API_KEY");
  expect(message).toContain(".env.local");
});

test("Firebase initialization failures do not disclose SDK error details", () => {
  jest.doMock("./config/webConfig", () => ({ invalidWebSettings: () => [] }));
  jest.doMock("./bootstrap", () => {
    throw Object.assign(new Error("sensitive details"), { code: "auth/invalid-api-key" });
  });
  require("./index");
  const message = document.querySelector('[role="alert"]').textContent;
  expect(message).toContain("Firebase initialization failed");
  expect(message).not.toContain("sensitive details");
});
