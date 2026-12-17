import { adapters } from "../adapters/index.js";
import { parseHeaders, sendWebhook } from "../services/webhookClient.js";
import {
  clearStoredHistory,
  ENV_WEBHOOK_URL,
  loadConfig,
  loadHistory,
  loadLatest,
  resolveWebhookUrl,
  saveConfig,
  saveHistory,
  saveLatest,
} from "../state/storage.js";
import { createMessageId, esc, formatDateTime, formatTime } from "../utils/format.js";

const $ = (id) => document.getElementById(id);

export function initApp() {
  let config = loadConfig();
  let history = loadHistory();
  let latest = loadLatest();
  let inspectPane = "request";
  let toastTimer;

  function showToast(message) {
    const el = $("toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function syncProfile() {
    const rawName = (config.name || "").trim();
    const displayName = rawName || "Sin nombre";
    const initial = rawName ? [...rawName][0].toUpperCase() : "?";
    $("profileName").textContent = displayName;
    $("headerName").textContent = displayName;
    $("avatar").textContent = initial;
    $("miniAvatar").textContent = initial;
    $("profileId").textContent = (config.contact || "").trim() || "Sin número";
    $("headerStatus").textContent =
      `Simulador · ${adapters[config.channel]?.label || config.channel}`;
    const hasOverride = config.envConfig && (config.webhookOverride || "").trim();
    $("connectionSummary").textContent = hasOverride
      ? "Usando URL personalizada de entorno."
      : ENV_WEBHOOK_URL
        ? "Conectado mediante variable de entorno."
        : "Configura VITE_N8N_WEBHOOK_URL en el archivo .env.";
  }

  function bubbleMarkup(msg) {
    const side = msg.direction === "out" ? "out" : "in";
    const status =
      msg.status === "error"
        ? "failed"
        : msg.status === "enviando"
          ? "pending"
          : "status";
    const label =
      msg.status === "error"
        ? "error"
        : msg.status === "enviando"
          ? "enviando"
          : msg.status === "entregado"
            ? "entregado"
            : "";
    const time = formatTime(msg.time);
    const text = esc(msg.text);
    const senderBlock =
      msg.direction === "in" && msg.sender
        ? `<div class="bubble-top"><span class="sender">${esc(msg.sender)}</span></div>`
        : "";
    const statusBlock = label
      ? `<span class="status ${status}">${esc(label)}</span>`
      : "";

    return `<article class="bubble ${side} ${msg.status === "error" ? "error" : ""}" data-id="${esc(msg.id)}"><div class="bubble-actions"><button class="tiny-btn" data-action="inspect" title="Inspeccionar payload">JSON</button><button class="tiny-btn" data-action="copy" title="Copiar payload">Copiar</button></div>${senderBlock}<div class="msg-text">${text}</div><div class="bubble-foot"><span>${esc(time)}</span>${statusBlock}</div></article>`;
  }

  function render() {
    const chat = $("chat");
    const body = history.length
      ? history.map(bubbleMarkup).join("")
      : '<div class="empty"><strong>Conversación de prueba</strong>Configura tu webhook de n8n y envía un mensaje para iniciar.</div>';
    chat.innerHTML = `<div class="day-label">HOY</div>${body}`;
    chat.scrollTop = chat.scrollHeight;
    syncProfile();
  }

  function setEnvSectionOpen(open) {
    const isOpen = !!open;
    $("toggleEnvConfig").checked = isOpen;
    $("envConfigSection").hidden = !isOpen;
  }

  function fillSettings() {
    $("profileNameInput").value = config.name;
    $("profileIdInput").value = config.contact;
    $("channelInput").value = config.channel;
    $("webhookOverride").value = config.webhookOverride || "";
    $("httpMethod").value = config.method;
    $("headersInput").value = config.headers;
    $("includeSimulation").checked = !!config.simulation;
    $("includeMetadata").checked = !!config.metadata;
    setEnvSectionOpen(config.envConfig);
  }

  function openSettings(showEnv = false) {
    fillSettings();
    if (showEnv) {
      setEnvSectionOpen(true);
    }
    $("settingsDialog").showModal();
  }

  function updateInspector() {
    document
      .querySelectorAll(".tab")
      .forEach((tab) =>
        tab.classList.toggle("active", tab.dataset.pane === inspectPane),
      );
    const data = latest?.[inspectPane];
    $("inspectMeta").textContent = latest
      ? `HTTP ${latest.status ?? "—"} · ${latest.duration ?? "—"} ms · ${formatDateTime(latest.time)}`
      : "Aún no se ha enviado ningún mensaje.";
    $("inspectJson").textContent =
      data == null
        ? "No hay datos todavía."
        : typeof data === "string"
          ? data
          : JSON.stringify(data, null, 2);
  }

  function openInspector(pane = "request") {
    inspectPane = pane;
    updateInspector();
    $("inspectorDialog").showModal();
  }

  async function sendMessage(text) {
    const adapter = adapters[config.channel];
    if (!adapter) {
      showToast("Este canal aún no tiene un adaptador.");
      return;
    }

    if (!(config.contact || "").trim()) {
      showToast("Añade un número o ID simulado en Configuración.");
      openSettings();
      return;
    }

    const webhookUrl = resolveWebhookUrl(config);
    if (!webhookUrl) {
      showToast("Configura VITE_N8N_WEBHOOK_URL en el archivo .env.");
      return;
    }

    let headers;
    try {
      headers = parseHeaders(config.headers);
    } catch {
      showToast("Los headers deben ser un objeto JSON válido.");
      openSettings(true);
      return;
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const id = createMessageId("wamid.sim.");
    const payload = adapter.build({
      text,
      config,
      messageId: id,
      timestamp,
    });

    const outgoing = {
      id,
      direction: "out",
      text,
      time: Date.now(),
      status: "enviando",
      payload,
    };

    history.push(outgoing);
    saveHistory(history);
    render();
    $("sendButton").disabled = true;

    latest = {
      request: payload,
      response: null,
      status: null,
      duration: null,
      time: Date.now(),
    };
    saveLatest(latest);

    const result = await sendWebhook({
      url: webhookUrl,
      method: config.method,
      headers,
      payload,
    });

    latest = {
      request: payload,
      response: result.data,
      status: result.status,
      duration: result.duration,
      time: Date.now(),
    };
    saveLatest(latest);

    if (!result.ok) {
      outgoing.status = "error";
      if (result.errorText) {
        history.push({
          id: createMessageId("err-"),
          direction: "in",
          sender: "Error de conexión",
          text: result.errorText,
          time: Date.now(),
          status: "error",
        });
      }
    } else {
      outgoing.status = "entregado";
      if (result.reply) {
        history.push({
          id: createMessageId("reply-"),
          direction: "in",
          sender: "n8n",
          text: result.reply,
          time: Date.now(),
          status: "entregado",
        });
      }
    }

    saveHistory(history);
    render();
    $("sendButton").disabled = false;
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      $("messageInput").focus();
    }
  }

  function exportChat() {
    if (!history.length) {
      showToast("No hay mensajes para exportar.");
      return;
    }
    const exportData = { messages: history };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    link.href = url;
    link.download = `chat-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast("Chat exportado como JSON.");
  }

  $("composer").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = $("messageInput");
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    input.style.height = "auto";
    sendMessage(text);
  });

  $("messageInput").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      $("composer").requestSubmit();
    }
  });

  $("messageInput").addEventListener("input", (event) => {
    event.target.style.height = "auto";
    event.target.style.height = Math.min(event.target.scrollHeight, 120) + "px";
  });

  $("settingsForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const channel = $("channelInput").value;
    if (!adapters[channel]) {
      showToast("El canal seleccionado no está disponible.");
      return;
    }
    const nextConfig = {
      name: $("profileNameInput").value.trim(),
      contact: $("profileIdInput").value.trim(),
      channel,
      webhookOverride: $("webhookOverride").value.trim(),
      method: $("httpMethod").value,
      headers: $("headersInput").value.trim() || "{}",
      simulation: $("includeSimulation").checked,
      metadata: $("includeMetadata").checked,
      envConfig: $("toggleEnvConfig").checked,
    };
    try {
      parseHeaders(nextConfig.headers);
    } catch {
      showToast("Revisa el JSON de headers antes de guardar.");
      return;
    }
    config = nextConfig;
    saveConfig(config);
    $("settingsDialog").close();
    render();
    showToast("Configuración guardada.");
  });

  $("toggleEnvConfig").addEventListener("change", (event) => {
    setEnvSectionOpen(event.target.checked);
  });

  function setSidebarOpen(open) {
    const isOpen = !!open;
    $("sidebar").classList.toggle("open", isOpen);
    $("sidebarBackdrop").hidden = !isOpen;
    $("menuToggle").setAttribute("aria-expanded", String(isOpen));
  }

  $("menuToggle").addEventListener("click", () => setSidebarOpen(true));
  $("closeSidebar").addEventListener("click", () => setSidebarOpen(false));
  $("sidebarBackdrop").addEventListener("click", () => setSidebarOpen(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && $("sidebar").classList.contains("open")) {
      setSidebarOpen(false);
    }
  });

  $("settingsTop").addEventListener("click", () => {
    setSidebarOpen(false);
    openSettings();
  });
  $("settingsHead").addEventListener("click", () => openSettings());
  $("inspectLatest").addEventListener("click", () => {
    setSidebarOpen(false);
    openInspector();
  });
  $("inspectHead").addEventListener("click", () => openInspector());
  $("exportChat").addEventListener("click", () => {
    setSidebarOpen(false);
    exportChat();
  });

  $("clearHistory").addEventListener("click", () => {
    setSidebarOpen(false);
    if (!history.length) {
      showToast("El historial ya está vacío.");
      return;
    }
    if (
      confirm(
        "¿Borrar todos los mensajes de esta conversación? Esta acción no se puede deshacer.",
      )
    ) {
      history = [];
      clearStoredHistory();
      render();
      showToast("Historial borrado.");
    }
  });

  document
    .querySelectorAll(".close-dialog")
    .forEach((btn) =>
      btn.addEventListener("click", () => btn.closest("dialog").close()),
    );

  document.querySelectorAll(".tab").forEach((btn) =>
    btn.addEventListener("click", () => {
      inspectPane = btn.dataset.pane;
      updateInspector();
    }),
  );

  $("copyInspect").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("inspectJson").textContent);
      showToast("Copiado al portapapeles.");
    } catch {
      showToast("El navegador no permitió copiar.");
    }
  });

  $("chat").addEventListener("click", async (event) => {
    const btn = event.target.closest("[data-action]");
    if (!btn) return;
    const msg = history.find(
      (item) => item.id === btn.closest(".bubble").dataset.id,
    );
    if (!msg) return;

    if (btn.dataset.action === "inspect") {
      latest = {
        ...(latest || {}),
        request: msg.payload || latest?.request || null,
      };
      openInspector("request");
    } else {
      const payload = msg.payload || latest?.request;
      if (!payload) {
        showToast("Este mensaje no tiene payload asociado.");
        return;
      }
      try {
        await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
        showToast("Payload copiado.");
      } catch {
        openInspector("request");
      }
    }
  });

  function syncViewport() {
    const root = document.documentElement;
    const isMobile = window.matchMedia("(max-width: 700px)").matches;
    const vv = window.visualViewport;
    if (!isMobile || !vv) {
      root.style.removeProperty("--vv-height");
      root.style.removeProperty("--vv-top");
      return;
    }
    const isEditing = document.activeElement === $("messageInput");
    const keyboardOpen = vv.height < window.innerHeight - 80;
    if (isEditing || keyboardOpen) {
      root.style.setProperty("--vv-height", `${vv.height}px`);
      root.style.setProperty("--vv-top", `${vv.offsetTop}px`);
    } else {
      root.style.setProperty("--vv-height", "100dvh");
      root.style.setProperty("--vv-top", "0px");
    }
    if (window.scrollY !== 0) {
      window.scrollTo(0, 0);
    }
    if (isEditing) {
      const chat = $("chat");
      chat.scrollTop = chat.scrollHeight;
    }
  }

  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", syncViewport);
    window.visualViewport.addEventListener("scroll", syncViewport);
  }
  window.addEventListener("resize", syncViewport);
  $("messageInput").addEventListener("focusin", () => {
    setTimeout(syncViewport, 120);
  });
  $("messageInput").addEventListener("focusout", () => {
    setTimeout(syncViewport, 120);
  });
  document.querySelectorAll(".chat-head, .composer").forEach((el) => {
    el.addEventListener(
      "touchmove",
      (event) => {
        if (window.matchMedia("(max-width: 700px)").matches) {
          event.preventDefault();
        }
      },
      { passive: false },
    );
  });

  syncViewport();
  render();
  if ((!config.name || !config.contact) && !history.length) {
    setTimeout(openSettings, 300);
  }
}
