import { For, createSignal } from "solid-js";
import { Server } from "@stoat/lib";

const BADGES = ["⚡", "🔥", "🛡️", "👑", "💎", "🚀", "🎮", "🌐", "⚔️", "✨"];
const PRESET_COLORS = [
  { bg: "#1e293b", fg: "#60a5fa" },
  { bg: "#31102f", fg: "#f472b6" },
  { bg: "#14291b", fg: "#4ade80" },
  { bg: "#2e1a0f", fg: "#fb923c" },
  { bg: "#1f1638", fg: "#a78bfa" },
  { bg: "#2b1215", fg: "#f87171" },
  { bg: "#18191c", fg: "#f2f3f5" },
];

export type ServerTagConfig = {
  name: string;
  badge: string;
  bg: string;
  fg: string;
};

export function loadServerTag(serverId: string): ServerTagConfig {
  try {
    const raw = localStorage.getItem(`hina_server_tag_${serverId}`);
    if (raw) return JSON.parse(raw) as ServerTagConfig;
  } catch {
    // ignore
  }
  return { name: "DYNA", badge: "⚡", bg: "#1f1638", fg: "#a78bfa" };
}

export function ServerTagSettings(props: { server: Server }) {
  const initial = loadServerTag(props.server.id);
  const [name, setName] = createSignal(initial.name);
  const [badge, setBadge] = createSignal(initial.badge);
  const [color, setColor] = createSignal({ bg: initial.bg, fg: initial.fg });
  const [saved, setSaved] = createSignal(false);

  function save() {
    const cfg: ServerTagConfig = {
      name: name().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) || "HINA",
      badge: badge(),
      bg: color().bg,
      fg: color().fg,
    };
    localStorage.setItem(`hina_server_tag_${props.server.id}`, JSON.stringify(cfg));
    setName(cfg.name);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  return (
    <div style={{ display: "grid", "grid-template-columns": "1fr 260px", gap: "20px", "align-items": "start" }}>
      <div style={{ display: "flex", "flex-direction": "column", gap: "16px" }}>
        <div>
          <div style={{ color: "#f2f3f5", "font-weight": 600, "font-size": "13px", "margin-bottom": "6px" }}>
            Choose name (max 4 characters)
          </div>
          <input
            type="text"
            maxLength={4}
            value={name()}
            onInput={(e) => setName(e.currentTarget.value.toUpperCase().slice(0, 4))}
            style={{
              width: "100%",
              padding: "8px 10px",
              "border-radius": "4px",
              border: "1px solid #222327",
              background: "#0a0a0c",
              color: "#f2f3f5",
              "font-size": "14px",
              "font-weight": 700,
              "letter-spacing": "0.08em",
            }}
          />
        </div>

        <div>
          <div style={{ color: "#f2f3f5", "font-weight": 600, "font-size": "13px", "margin-bottom": "6px" }}>
            Choose badge
          </div>
          <div style={{ display: "flex", gap: "6px", "flex-wrap": "wrap" }}>
            <For each={BADGES}>
              {(b) => (
                <button
                  type="button"
                  onClick={() => setBadge(b)}
                  style={{
                    width: "38px",
                    height: "38px",
                    "border-radius": "6px",
                    border: badge() === b ? "2px solid #5865f2" : "1px solid #26272b",
                    background: "#0a0a0c",
                    "font-size": "18px",
                    cursor: "pointer",
                  }}
                >
                  {b}
                </button>
              )}
            </For>
          </div>
        </div>

        <div>
          <div style={{ color: "#f2f3f5", "font-weight": 600, "font-size": "13px", "margin-bottom": "6px" }}>
            Choose color
          </div>
          <div style={{ display: "flex", gap: "8px", "flex-wrap": "wrap" }}>
            <For each={PRESET_COLORS}>
              {(c) => (
                <button
                  type="button"
                  onClick={() => setColor(c)}
                  style={{
                    width: "34px",
                    height: "34px",
                    "border-radius": "9999px",
                    border: color().fg === c.fg ? "2px solid #ffffff" : "1px solid #26272b",
                    background: `linear-gradient(135deg, ${c.bg} 50%, ${c.fg} 50%)`,
                    cursor: "pointer",
                  }}
                />
              )}
            </For>
          </div>
        </div>

        <div>
          <button
            type="button"
            onClick={save}
            style={{
              padding: "8px 16px",
              "border-radius": "6px",
              border: "none",
              background: "#5865f2",
              color: "#ffffff",
              "font-weight": 600,
              "font-size": "13px",
              cursor: "pointer",
            }}
          >
            {saved() ? "Saved Tag!" : "Save Server Tag"}
          </button>
        </div>
      </div>

      <div
        style={{
          padding: "14px",
          "border-radius": "8px",
          background: "#0a0a0c",
          border: "1px solid #18191c",
        }}
      >
        <div style={{ color: "#949ba4", "font-size": "11px", "font-weight": 700, "text-transform": "uppercase", "margin-bottom": "10px" }}>
          Preview
        </div>
        <div style={{ display: "flex", "align-items": "center", gap: "6px", "flex-wrap": "wrap" }}>
          <span style={{ color: "#f2f3f5", "font-weight": 600, "font-size": "14px" }}>DYNAMIC</span>
          <span
            style={{
              display: "inline-flex",
              "align-items": "center",
              gap: "4px",
              padding: "2px 6px",
              "border-radius": "4px",
              background: color().bg,
              color: color().fg,
              "font-size": "11px",
              "font-weight": 700,
            }}
          >
            <span>{badge()}</span>
            <span>{name() || "DYNA"}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
