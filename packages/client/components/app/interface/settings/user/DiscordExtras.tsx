import { For, Show, createSignal } from "solid-js";

import {
  CustomNotificationRule,
  SoundClip,
  loadNotificationRules,
  loadSoundboardClips,
  loadSoundboardSettings,
  playClipOrAudio,
  readFileAsDataUrl,
  saveNotificationRules,
  saveSoundboardSettings,
} from "./customMediaStore";

export const NAME_EFFECTS = [
  { id: "none", label: "Default", className: "" },
  { id: "aurora", label: "Aurora", className: "nitro-name-aurora" },
  { id: "ember", label: "Ember", className: "nitro-name-ember" },
  { id: "cyber", label: "Cyberpunk", className: "" },
  { id: "ocean", label: "Oceanic", className: "" },
  { id: "sakura", label: "Sakura", className: "" },
  { id: "matrix", label: "Matrix", className: "" },
  { id: "gold", label: "Gold", className: "" },
];

export function getCustomNameStyle(): Record<string, string> | undefined {
  const id = localStorage.getItem("stoat_nitro_name_effect") || "none";
  if (id === "none") return undefined;
  let gradient = "linear-gradient(90deg, #5865f2, #00d2ff, #f47fff)";
  if (id === "ember") {
    gradient = "linear-gradient(90deg, #f97316, #ef4444, #f59e0b)";
  } else if (id === "cyber") {
    gradient = "linear-gradient(90deg, #ff0080, #7928ca, #00d2ff)";
  } else if (id === "ocean") {
    gradient = "linear-gradient(90deg, #0077b6, #00b4d8, #90e0ef)";
  } else if (id === "sakura") {
    gradient = "linear-gradient(90deg, #ff758c, #ff7eb3, #fbcfe8)";
  } else if (id === "matrix") {
    gradient = "linear-gradient(90deg, #16a34a, #4ade80, #22c55e)";
  } else if (id === "gold") {
    gradient = "linear-gradient(90deg, #f59e0b, #fde68a, #f59e0b)";
  } else if (id === "custom") {
    const s = localStorage.getItem("hina_grad_start") || "#5865f2";
    const e = localStorage.getItem("hina_grad_end") || "#f47fff";
    gradient = `linear-gradient(90deg, ${s}, ${e})`;
  }
  return {
    background: gradient,
    "-webkit-background-clip": "text",
    "-webkit-text-fill-color": "transparent",
    color: "transparent",
  };
}

export function playSoundboardClip(clip: SoundClip) {
  playClipOrAudio(clip);
}

const NOTIF_EVENT_OPTIONS = [
  { value: "global:all", label: "All Notifications (Global)" },
  { value: "global:message", label: "Message Ping" },
  { value: "global:ringtoneIncoming", label: "Incoming Call Ringtone" },
  { value: "global:userJoinVoice", label: "Voice Join" },
  { value: "global:userLeaveVoice", label: "Voice Leave" },
  { value: "global:mute", label: "Mute / Unmute" },
  { value: "global:deafen", label: "Deafen / Undeafen" },
];

const NOTIF_PRESETS = [
  { id: "preset:chime", label: "Soft Chime", freq: 880, durationMs: 180 },
  { id: "preset:bell", label: "Crystal Bell", freq: 1046, durationMs: 240 },
  { id: "preset:ping", label: "Cyber Ping", freq: 660, durationMs: 140 },
  { id: "preset:pulse", label: "Deep Pulse", freq: 220, durationMs: 280 },
];

const pillBtnStyle = {
  padding: "6px 12px",
  "border-radius": "6px",
  border: "1px solid #26272b",
  background: "#18191c",
  color: "#f2f3f5",
  cursor: "pointer",
  "font-size": "12px",
};

const inputStyle = {
  padding: "6px 10px",
  "border-radius": "4px",
  border: "1px solid #222327",
  background: "#0a0a0c",
  color: "#f2f3f5",
  "font-size": "12px",
};

/**
 * Voice & Video -> Soundboard section (matches Discord: Incoming Volume + Entrance Sound only)
 */
export function VoiceSoundboardSettings() {
  const [clips] = createSignal<SoundClip[]>(loadSoundboardClips());
  const [sbSettings, setSbSettings] = createSignal(loadSoundboardSettings());

  function updateSbSettings(
    patch: Partial<{ volume: number; pitch: number; entranceSoundId: string }>,
  ) {
    const next = { ...sbSettings(), ...patch };
    setSbSettings(next);
    saveSoundboardSettings(next);
  }

  return (
    <div
      style={{
        display: "flex",
        "flex-direction": "column",
        gap: "10px",
        padding: "12px 14px",
        "border-radius": "8px",
        background: "#0a0a0c",
        border: "1px solid #18191c",
      }}
    >
      <h4 style={{ margin: 0, color: "#f2f3f5", "font-size": "14px" }}>
        Soundboard
      </h4>
      <div
        style={{
          display: "flex",
          gap: "14px",
          "flex-wrap": "wrap",
          "align-items": "center",
        }}
      >
        <label
          style={{
            display: "flex",
            "align-items": "center",
            gap: "8px",
            "font-size": "12px",
            color: "#b5bac1",
          }}
        >
          <span>
            Incoming Soundboard Volume ({Math.round(sbSettings().volume * 100)}%)
          </span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={sbSettings().volume}
            onInput={(e) =>
              updateSbSettings({ volume: parseFloat(e.currentTarget.value) })
            }
          />
        </label>
        <label
          style={{
            display: "flex",
            "align-items": "center",
            gap: "8px",
            "font-size": "12px",
            color: "#b5bac1",
          }}
        >
          <span>Entrance Sound</span>
          <select
            value={sbSettings().entranceSoundId ?? ""}
            onChange={(e) =>
              updateSbSettings({ entranceSoundId: e.currentTarget.value })
            }
            style={inputStyle}
          >
            <option value="">None (Default Join)</option>
            <For each={clips()}>
              {(c) => <option value={c.id}>{c.label}</option>}
            </For>
          </select>
        </label>
        <button
          type="button"
          onClick={() => updateSbSettings({ volume: 0.8, pitch: 1.0, entranceSoundId: "" })}
          style={{ ...pillBtnStyle, color: "#f23f42", "margin-left": "auto" }}
        >
          Reset Soundboard Settings
        </button>
      </div>
    </div>
  );
}

/**
 * Notifications -> Custom Notification Sounds (Global & Per-Person)
 */
export function CustomNotificationSoundsPanel() {
  const [notifRules, setNotifRules] = createSignal<CustomNotificationRule[]>(
    loadNotificationRules(),
  );
  const [notifMode, setNotifMode] = createSignal<"global" | "person">("global");
  const [notifEvent, setNotifEvent] = createSignal("global:message");
  const [notifPerson, setNotifPerson] = createSignal("");
  const [notifVol, setNotifVol] = createSignal(
    Number(localStorage.getItem("hina_notif_volume") || 0.8),
  );

  function previewAudio(audioUrl: string) {
    if (audioUrl.startsWith("preset:")) {
      const p = NOTIF_PRESETS.find((x) => x.id === audioUrl);
      if (p) playClipOrAudio({ id: p.id, label: p.label, freq: p.freq, durationMs: p.durationMs });
      return;
    }
    const a = new Audio(audioUrl);
    a.volume = notifVol();
    a.play().catch(() => void 0);
  }

  function applyPreset(presetId: string) {
    const target =
      notifMode() === "person"
        ? `user:${notifPerson().trim() || "Unknown"}`
        : notifEvent();
    const label =
      notifMode() === "person"
        ? `Person: ${notifPerson().trim() || "Unknown"}`
        : (NOTIF_EVENT_OPTIONS.find((o) => o.value === notifEvent())?.label ??
          notifEvent());
    const next = [
      ...notifRules().filter((r) => r.target !== target),
      { id: `notif-${Date.now()}`, target, label, audioUrl: presetId },
    ];
    setNotifRules(next);
    saveNotificationRules(next);
    previewAudio(presetId);
  }

  async function handleAddNotifFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const audioUrl = await readFileAsDataUrl(file);
    const target =
      notifMode() === "person"
        ? `user:${notifPerson().trim() || "Unknown"}`
        : notifEvent();
    const label =
      notifMode() === "person"
        ? `Person: ${notifPerson().trim() || "Unknown"}`
        : (NOTIF_EVENT_OPTIONS.find((o) => o.value === notifEvent())?.label ??
          notifEvent());
    const next = [
      ...notifRules().filter((r) => r.target !== target),
      { id: `notif-${Date.now()}`, target, label, audioUrl },
    ];
    setNotifRules(next);
    saveNotificationRules(next);
    setNotifPerson("");
    input.value = "";
  }

  function removeNotifRule(id: string) {
    const next = notifRules().filter((r) => r.id !== id);
    setNotifRules(next);
    saveNotificationRules(next);
  }

  return (
    <div
      style={{
        padding: "12px 14px",
        "border-radius": "8px",
        background: "#0a0a0c",
        border: "1px solid #18191c",
      }}
    >
      <h4 style={{ margin: "0 0 8px 0", color: "#f2f3f5", "font-size": "14px" }}>
        Custom Notification Sounds (Global &amp; Per-Person)
      </h4>
      <div style={{ display: "flex", "align-items": "center", "justify-content": "space-between", gap: "10px", "margin-bottom": "10px", "flex-wrap": "wrap" }}>
        <div style={{ display: "flex", "align-items": "center", gap: "10px", "font-size": "12px", color: "#b5bac1" }}>
          <span>Notification Volume ({Math.round(notifVol() * 100)}%)</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={notifVol()}
            onInput={(e) => {
              const v = parseFloat(e.currentTarget.value);
              setNotifVol(v);
              localStorage.setItem("hina_notif_volume", String(v));
            }}
          />
        </div>
        <button
          type="button"
          style={{ ...pillBtnStyle, background: "#5865f2", border: "none", "font-weight": 600 }}
          onClick={() => {
            const toast = document.createElement("div");
            toast.style.cssText =
              "position:fixed;right:18px;bottom:18px;width:320px;max-width:calc(100vw - 32px);background:#0b0c0e;border:1px solid #26272b;border-left:4px solid #5865f2;border-radius:8px;padding:10px 12px;color:#f2f3f5;box-shadow:0 12px 32px rgba(0,0,0,0.85);z-index:10060;";
            toast.innerHTML = `<div style="font-size:13px;font-weight:700;color:#ffffff;">Hina Test Notification</div><div style="font-size:12px;color:#b5bac1;margin-top:2px;">Pop-up alerts and custom notification audio are working!</div>`;
            toast.addEventListener("click", () => toast.remove());
            document.body.appendChild(toast);
            setTimeout(() => toast.remove(), 4000);
            const firstRule = notifRules()[0];
            previewAudio(firstRule ? firstRule.audioUrl : "preset:chime");
          }}
        >
          Test Pop-Up Alert
        </button>
      </div>
      <div
        style={{
          display: "flex",
          gap: "8px",
          "flex-wrap": "wrap",
          "align-items": "center",
          "margin-bottom": "8px",
        }}
      >
        <button
          type="button"
          onClick={() => setNotifMode("global")}
          style={{
            ...pillBtnStyle,
            "border-color": notifMode() === "global" ? "#5865f2" : "#26272b",
          }}
        >
          Global Event
        </button>
        <button
          type="button"
          onClick={() => setNotifMode("person")}
          style={{
            ...pillBtnStyle,
            "border-color": notifMode() === "person" ? "#5865f2" : "#26272b",
          }}
        >
          Per Person
        </button>

        <Show
          when={notifMode() === "person"}
          fallback={
            <select
              value={notifEvent()}
              onChange={(e) => setNotifEvent(e.currentTarget.value)}
              style={inputStyle}
            >
              <For each={NOTIF_EVENT_OPTIONS}>
                {(opt) => <option value={opt.value}>{opt.label}</option>}
              </For>
            </select>
          }
        >
          <input
            type="text"
            placeholder="Username or User ID"
            value={notifPerson()}
            onInput={(e) => setNotifPerson(e.currentTarget.value)}
            style={inputStyle}
          />
        </Show>

        <label style={{ ...pillBtnStyle, display: "inline-block" }}>
          + Upload Audio (.mp3/.wav/.ogg)
          <input
            type="file"
            accept="audio/*"
            onChange={handleAddNotifFile}
            style={{ display: "none" }}
          />
        </label>
      </div>

      <div style={{ display: "flex", gap: "6px", "flex-wrap": "wrap", "margin-bottom": "10px" }}>
        <For each={NOTIF_PRESETS}>
          {(p) => (
            <button
              type="button"
              style={pillBtnStyle}
              onClick={() => applyPreset(p.id)}
            >
              ♪ {p.label}
            </button>
          )}
        </For>
      </div>

      <Show when={notifRules().length > 0}>
        <div style={{ display: "flex", "flex-direction": "column", gap: "6px" }}>
          <For each={notifRules()}>
            {(rule) => (
              <div
                style={{
                  display: "flex",
                  "align-items": "center",
                  "justify-content": "space-between",
                  padding: "6px 10px",
                  "border-radius": "6px",
                  background: "#111214",
                  border: "1px solid #222327",
                  "font-size": "12px",
                }}
              >
                <span>{rule.label}</span>
                <div style={{ display: "flex", gap: "6px" }}>
                  <button
                    type="button"
                    style={pillBtnStyle}
                    onClick={() => new Audio(rule.audioUrl).play().catch(() => void 0)}
                  >
                    Test
                  </button>
                  <button
                    type="button"
                    style={{ ...pillBtnStyle, color: "#f23f42" }}
                    onClick={() => removeNotifRule(rule.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}

/**
 * Profiles -> Display Name Style & Animated Avatar Ring
 */
export function NitroProfileStylePanel() {
  const [effect, setEffect] = createSignal(
    localStorage.getItem("stoat_nitro_name_effect") || "aurora",
  );
  const [ringOn, setRingOn] = createSignal(
    localStorage.getItem("stoat_nitro_ring") !== "0",
  );

  return (
    <div
      style={{
        padding: "12px 14px",
        "border-radius": "8px",
        background: "#0a0a0c",
        border: "1px solid #18191c",
      }}
    >
      <h4 style={{ margin: "0 0 8px 0", color: "#f2f3f5", "font-size": "14px" }}>
        Display Name Style &amp; Avatar Ring
      </h4>
      <div
        style={{
          display: "flex",
          gap: "8px",
          "flex-wrap": "wrap",
          "align-items": "center",
        }}
      >
        <For each={NAME_EFFECTS}>
          {(item) => (
            <button
              type="button"
              onClick={() => {
                setEffect(item.id);
                localStorage.setItem("stoat_nitro_name_effect", item.id);
              }}
              style={{
                ...pillBtnStyle,
                "border-color": effect() === item.id ? "#5865f2" : "#26272b",
              }}
            >
              {item.label}
            </button>
          )}
        </For>
        <label
          style={{
            display: "inline-flex",
            "align-items": "center",
            gap: "6px",
            "font-size": "13px",
            color: "#b5bac1",
          }}
        >
          <input
            type="checkbox"
            checked={ringOn()}
            onChange={(e) => {
              setRingOn(e.currentTarget.checked);
              localStorage.setItem(
                "stoat_nitro_ring",
                e.currentTarget.checked ? "1" : "0",
              );
            }}
          />
          Animated Avatar Ring
        </label>
      </div>
    </div>
  );
}
