export const STORE = {
  config: "n8n-wa-simulator.config.v1",
  history: "n8n-wa-simulator.history.v1",
  latest: "n8n-wa-simulator.latest.v1",
};

export const ENV_WEBHOOK_URL = (
  import.meta.env.VITE_N8N_WEBHOOK_URL || ""
).trim();

export const defaults = {
  name: "",
  contact: "+503 7000 1234",
  channel: "whatsapp",
  webhookOverride: "",
  method: "POST",
  headers: "{}",
  simulation: true,
  metadata: false,
  envConfig: false,
};

export function resolveWebhookUrl(config) {
  const override = (config.webhookOverride || "").trim();
  if (config.envConfig && override) {
    return override;
  }
  return ENV_WEBHOOK_URL;
}

function read(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

export function loadConfig() {
  return { ...defaults, ...read(STORE.config, {}) };
}

export function saveConfig(config) {
  localStorage.setItem(STORE.config, JSON.stringify(config));
}

export function loadHistory() {
  const history = read(STORE.history, []);
  return Array.isArray(history) ? history : [];
}

export function saveHistory(history) {
  localStorage.setItem(STORE.history, JSON.stringify(history));
}

export function clearStoredHistory() {
  localStorage.removeItem(STORE.history);
}

export function loadLatest() {
  return read(STORE.latest, null);
}

export function saveLatest(latest) {
  localStorage.setItem(STORE.latest, JSON.stringify(latest));
}
