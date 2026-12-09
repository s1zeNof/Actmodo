export const plannedModules = [
  { key: "campaigns", name: "Campaigns", group: "Create" },
  { key: "testnet", name: "Testnet Lab", group: "Activate" },
  { key: "learning", name: "Learning flows", group: "Activate" },
  { key: "analytics", name: "Growth intelligence", group: "Transform" },
  { key: "agents", name: "AI agents", group: "Transform" },
  { key: "integrations", name: "Integrations", group: "Transform" },
] as const;
// Flags alone never enable unfinished routes. Release a module only with backend authorization.
export const releasedModules = new Set([
  "overview",
  "projects",
  "knowledge",
  "team",
  "settings",
]);
