// Loaded ONLY into the loopback studio-test child via NODE_OPTIONS, never application code.
// Provider HTTP is replaced by a synthetic local response; all other nonlocal fetches fail.
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(
    typeof input === "string" || input instanceof URL
      ? String(input)
      : input.url,
  );
  if (url.origin === "https://api.openai.com") {
    return originalFetch("http://127.0.0.1:3111/__fixture/ai-output", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: init?.body,
    });
  }
  if (url.hostname !== "127.0.0.1" && url.hostname !== "localhost")
    throw new Error("Nonlocal fetch blocked by the isolated studio fixture");
  return originalFetch(input, init);
};
