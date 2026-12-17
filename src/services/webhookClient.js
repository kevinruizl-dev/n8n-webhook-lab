export function parseHeaders(rawHeaders) {
  const parsed = JSON.parse(rawHeaders || "{}");
  if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") {
    throw new Error("Headers must be a JSON object");
  }
  return parsed;
}

export function getReply(data) {
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return data.trim();
    }
  }
  if (data == null) return "";
  if (typeof data === "string") return data.trim();

  for (const key of ["reply", "response", "message", "output"]) {
    const val = data[key];
    if (typeof val === "string" && val.trim()) return val.trim();
    if (val && typeof val === "object") {
      const nested = getReply(val);
      if (nested) return nested;
    }
  }

  if (Array.isArray(data)) {
    for (const item of data) {
      const nested = getReply(item);
      if (nested) return nested;
    }
  }

  if (data.text && typeof data.text.body === "string") {
    return data.text.body;
  }

  if (data.body && typeof data.body === "string") {
    return data.body;
  }

  return "";
}

export async function sendWebhook({ url, method, headers, payload }) {
  const start = performance.now();
  try {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(payload),
    });
    const status = response.status;
    const rawBody = await response.text();
    const duration = Math.round(performance.now() - start);

    let data = null;
    try {
      data = rawBody ? JSON.parse(rawBody) : null;
    } catch {
      data = rawBody;
    }

    if (!response.ok) {
      const errorText = `HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ""}${rawBody ? `\n${rawBody.slice(0, 700)}` : ""}`;
      return {
        ok: false,
        status,
        duration,
        data,
        reply: "",
        errorText,
      };
    }

    return {
      ok: true,
      status,
      duration,
      data,
      reply: getReply(data),
      errorText: "",
    };
  } catch (error) {
    const duration = Math.round(performance.now() - start);
    const errorText = `No se pudo conectar con el webhook. ${error?.message || "Error de red o CORS."}`;
    return {
      ok: false,
      status: "Error de red/CORS",
      duration,
      data: { error: errorText },
      reply: "",
      errorText,
    };
  }
}
