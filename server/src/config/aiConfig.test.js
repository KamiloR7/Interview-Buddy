jest.mock("../firebaseAdmin", () => ({
  db: {
    collection: jest.fn(),
  },
}));

describe("getAiConfig", () => {
  let db;
  let getAiConfig;
  let CONFIG_CACHE_TTL_MS;
  let getSnapshot;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-10T12:00:00Z"));
    jest.resetModules();
    jest.clearAllMocks();

    db = require("../firebaseAdmin").db;
    ({ getAiConfig, CONFIG_CACHE_TTL_MS } = require("./aiConfig"));
    getSnapshot = jest.fn();
    db.collection.mockReturnValue({
      doc: jest.fn().mockReturnValue({ get: getSnapshot }),
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("loads the Firestore AI config and caches it for a short interval", async () => {
    const config = { anthropicApiKey: "test-key" };
    getSnapshot.mockResolvedValue({ exists: true, data: () => config });

    await expect(getAiConfig()).resolves.toEqual(config);
    await expect(getAiConfig()).resolves.toEqual(config);

    expect(db.collection).toHaveBeenCalledWith("serverConfig");
    expect(getSnapshot).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(CONFIG_CACHE_TTL_MS + 1);
    getSnapshot.mockResolvedValue({
      exists: true,
      data: () => ({ anthropicApiKey: "rotated-key" }),
    });

    await expect(getAiConfig()).resolves.toEqual({
      anthropicApiKey: "rotated-key",
    });
    expect(getSnapshot).toHaveBeenCalledTimes(2);
  });

  it("does not cache a missing Firestore document", async () => {
    getSnapshot.mockResolvedValueOnce({ exists: false });
    getSnapshot.mockResolvedValueOnce({
      exists: true,
      data: () => ({ anthropicApiKey: "configured-key" }),
    });

    await expect(getAiConfig()).rejects.toMatchObject({ statusCode: 503 });
    await expect(getAiConfig()).resolves.toEqual({
      anthropicApiKey: "configured-key",
    });
    expect(getSnapshot).toHaveBeenCalledTimes(2);
  });

  it("does not cache a config without an Anthropic key", async () => {
    getSnapshot.mockResolvedValueOnce({
      exists: true,
      data: () => ({ anthropicApiKey: "" }),
    });
    getSnapshot.mockResolvedValueOnce({
      exists: true,
      data: () => ({ anthropicApiKey: "configured-key" }),
    });

    await expect(getAiConfig()).rejects.toMatchObject({ statusCode: 503 });
    await expect(getAiConfig()).resolves.toEqual({
      anthropicApiKey: "configured-key",
    });
    expect(getSnapshot).toHaveBeenCalledTimes(2);
  });
});
