const { writeAiConfig } = require("./aiConfigWriter");

describe("writeAiConfig", () => {
  const makeDb = () => {
    const set = jest.fn().mockResolvedValue(undefined);
    const doc = jest.fn().mockReturnValue({ set });
    const collection = jest.fn().mockReturnValue({ doc });
    return { db: { collection }, collection, doc, set };
  };

  it("writes the key only to the explicitly matched project document", async () => {
    const { db, collection, doc, set } = makeDb();

    await writeAiConfig({
      db,
      projectId: "demo-project",
      expectedProjectId: "demo-project",
      apiKey: "  key-from-local-env  ",
    });

    expect(collection).toHaveBeenCalledWith("serverConfig");
    expect(doc).toHaveBeenCalledWith("ai");
    expect(set).toHaveBeenCalledWith({ anthropicApiKey: "key-from-local-env" }, { merge: true });
  });

  it("rejects a target that differs from the active Firebase project", async () => {
    const { db, set } = makeDb();

    await expect(
      writeAiConfig({
        db,
        projectId: "production-project",
        expectedProjectId: "demo-project",
        apiKey: "key",
      }),
    ).rejects.toThrow("does not match configured Firebase project");

    expect(set).not.toHaveBeenCalled();
  });

  it("requires an explicit target and a non-empty environment key", async () => {
    const { db, set } = makeDb();

    await expect(
      writeAiConfig({ db, expectedProjectId: "demo-project", apiKey: "key" }),
    ).rejects.toThrow("--project <project-id>");
    await expect(
      writeAiConfig({
        db,
        projectId: "demo-project",
        expectedProjectId: "demo-project",
        apiKey: "  ",
      }),
    ).rejects.toThrow("ANTHROPIC_API_KEY is required");

    expect(set).not.toHaveBeenCalled();
  });
});
