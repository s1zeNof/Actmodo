// Read-only Brevo setup check. Never retrieves/creates contacts or prints secrets.
require("@next/env").loadEnvConfig(process.cwd());
(async () => {
  const key = process.env.BREVO_API_KEY?.trim();
  const listId = Number(process.env.BREVO_WAITLIST_LIST_ID);
  if (!key || !Number.isSafeInteger(listId) || listId <= 0) {
    console.error(
      "Brevo is not configured locally. Fill BREVO_API_KEY and BREVO_WAITLIST_LIST_ID in .env.local; existing values were not changed.",
    );
    process.exitCode = 1;
    return;
  }
  const get = async (path) => {
    const response = await fetch(`https://api.brevo.com/v3/${path}`, {
      headers: { "api-key": key },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok)
      throw new Error(
        `Brevo read-only check failed (HTTP ${response.status}). Check key permissions and list ID.`,
      );
    return response.json();
  };
  await get(`contacts/lists/${listId}`);
  const result = await get("contacts/attributes");
  const required = {
    ACTMODO_CONSENT: "boolean",
    ACTMODO_CONSENT_AT: "text",
    ACTMODO_CONSENT_VERSION: "text",
    ACTMODO_SOURCE: "text",
  };
  for (const [name, type] of Object.entries(required)) {
    if (
      !result.attributes?.some(
        (attribute) =>
          attribute.name === name &&
          attribute.type === type &&
          attribute.category === "normal",
      )
    )
      throw new Error(
        `Missing or mismatched Brevo attribute: ${name} (normal/${type}).`,
      );
  }
  console.log(
    "PASS: Brevo list is accessible and all four attributes have expected types. No contacts retrieved, created or changed. Write access is not proven by a read-only check.",
  );
})().catch((error) => {
  console.error(
    error.message.startsWith("Brevo") || error.message.startsWith("Missing")
      ? error.message
      : "Read-only Brevo check unavailable; check connectivity and try again.",
  );
  process.exitCode = 1;
});
