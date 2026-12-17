import { For, Show, createSignal } from "solid-js";
import { Server } from "@stoat/lib";

export type AuditEntry = {
  id: string;
  actor: string;
  action: string;
  category: "Channel" | "Role" | "Member" | "Soundboard" | "Settings";
  target: string;
  timestamp: string;
};

const ACTION_FILTERS = ["All Actions", "Channel", "Role", "Member", "Soundboard", "Settings"] as const;

export function loadAuditEntries(serverId: string): AuditEntry[] {
  try {
    const raw = localStorage.getItem(`hina_audit_log_${serverId}`);
    if (raw) return JSON.parse(raw) as AuditEntry[];
  } catch {
    // ignore
  }
  return [
    {
      id: "aud-1",
      actor: "DYNAMIC",
      action: "Updated Server Tag & Soundboard configuration",
      category: "Settings",
      target: serverId,
      timestamp: new Date().toLocaleString(),
    },
  ];
}

export function ServerAuditLog(props: { server: Server }) {
  const [filter, setFilter] = createSignal<(typeof ACTION_FILTERS)[number]>("All Actions");
  const [userFilter, setUserFilter] = createSignal("");
  const entries = loadAuditEntries(props.server.id);

  const filtered = () =>
    entries.filter((e) => {
      if (filter() !== "All Actions" && e.category !== filter()) return false;
      const q = userFilter().trim().toLowerCase();
      if (q && !e.actor.toLowerCase().includes(q) && !e.action.toLowerCase().includes(q)) return false;
      return true;
    });

  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "14px" }}>
      <div style={{ display: "flex", gap: "10px", "flex-wrap": "wrap" }}>
        <input
          type="text"
          placeholder="Filter by user or action..."
          value={userFilter()}
          onInput={(e) => setUserFilter(e.currentTarget.value)}
          style={{
            flex: 1,
            "min-width": "180px",
            padding: "7px 10px",
            "border-radius": "4px",
            border: "1px solid #222327",
            background: "#0a0a0c",
            color: "#f2f3f5",
            "font-size": "12px",
          }}
        />
        <select
          value={filter()}
          onChange={(e) => setFilter(e.currentTarget.value as (typeof ACTION_FILTERS)[number])}
          style={{
            padding: "7px 10px",
            "border-radius": "4px",
            border: "1px solid #222327",
            background: "#0a0a0c",
            color: "#f2f3f5",
            "font-size": "12px",
          }}
        >
          <For each={ACTION_FILTERS}>
            {(f) => <option value={f}>{f}</option>}
          </For>
        </select>
      </div>

      <Show
        when={filtered().length > 0}
        fallback={
          <div style={{ color: "#949ba4", "font-size": "13px", padding: "16px", background: "#0a0a0c", "border-radius": "8px", border: "1px solid #18191c" }}>
            No matching audit log entries.
          </div>
        }
      >
        <div style={{ display: "flex", "flex-direction": "column", gap: "8px" }}>
          <For each={filtered()}>
            {(entry) => (
              <div
                style={{
                  padding: "10px 14px",
                  "border-radius": "8px",
                  background: "#0a0a0c",
                  border: "1px solid #18191c",
                  display: "flex",
                  "justify-content": "space-between",
                  "align-items": "center",
                  gap: "12px",
                }}
              >
                <div>
                  <div style={{ color: "#f2f3f5", "font-size": "13px" }}>
                    <strong>{entry.actor}</strong> — {entry.action}
                  </div>
                  <div style={{ color: "#949ba4", "font-size": "11px", "margin-top": "2px" }}>
                    {entry.category} • {entry.timestamp}
                  </div>
                </div>
              </div>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}
