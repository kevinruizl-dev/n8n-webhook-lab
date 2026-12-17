const HTML_ESCAPE_MAP = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => HTML_ESCAPE_MAP[char]);
}

export function formatTime(timestamp) {
  const date = new Date(timestamp);
  if (Number.isNaN(+date)) return "";
  return date.toLocaleTimeString("es-SV", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDateTime(timestamp) {
  return new Date(timestamp).toLocaleString("es-SV");
}

export function createMessageId(prefix = "wamid.sim.") {
  const suffix = crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
  return `${prefix}${suffix}`;
}
