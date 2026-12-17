import { For, Show, createSignal } from "solid-js";
import { Server, ServerMember } from "@stoat/lib";
import { useClient } from "@revolt/client";
import { useModals } from "@revolt/modal";

const SAFETY_STORAGE_PREFIX = "hina_server_safety_";

type SafetyState = {
  raidProtection: boolean;
  dmSpamFilter: boolean;
  autoMod: boolean;
  strictPermissions: boolean;
};

function loadSafety(serverId: string): SafetyState {
  try {
    const raw = localStorage.getItem(SAFETY_STORAGE_PREFIX + serverId);
    if (raw) return JSON.parse(raw) as SafetyState;
  } catch {
    // ignore
  }
  return {
    raidProtection: true,
    dmSpamFilter: true,
    autoMod: true,
    strictPermissions: false,
  };
}

export function ServerSafetySettings(props: { server: Server }) {
  const [safety, setSafety] = createSignal<SafetyState>(loadSafety(props.server.id));

  function toggle(key: keyof SafetyState) {
    const next = { ...safety(), [key]: !safety()[key] };
    setSafety(next);
    localStorage.setItem(SAFETY_STORAGE_PREFIX + props.server.id, JSON.stringify(next));
  }

  const cardStyle = {
    display: "flex",
    "align-items": "center",
    "justify-content": "space-between",
    padding: "14px 16px",
    "border-radius": "8px",
    background: "#0a0a0c",
    border: "1px solid #18191c",
  };

  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "12px" }}>
      <div style={cardStyle}>
        <div>
          <div style={{ color: "#f2f3f5", "font-weight": 600, "font-size": "14px" }}>
            Raid protection and CAPTCHA
          </div>
          <div style={{ color: "#949ba4", "font-size": "12px" }}>
            {safety().raidProtection ? "3 of 3 enabled" : "0 of 3 enabled"}
          </div>
        </div>
        <input
          type="checkbox"
          checked={safety().raidProtection}
          onChange={() => toggle("raidProtection")}
        />
      </div>

      <div style={cardStyle}>
        <div>
          <div style={{ color: "#f2f3f5", "font-weight": 600, "font-size": "14px" }}>
            DM and spam protection
          </div>
          <div style={{ color: "#949ba4", "font-size": "12px" }}>
            {safety().dmSpamFilter ? "5 of 5 enabled" : "0 of 5 enabled"}
          </div>
        </div>
        <input
          type="checkbox"
          checked={safety().dmSpamFilter}
          onChange={() => toggle("dmSpamFilter")}
        />
      </div>

      <div style={cardStyle}>
        <div>
          <div style={{ color: "#f2f3f5", "font-weight": 600, "font-size": "14px" }}>
            AutoMod
          </div>
          <div style={{ color: "#949ba4", "font-size": "12px" }}>
            {safety().autoMod ? "3 of 5 enabled" : "0 of 5 enabled"}
          </div>
        </div>
        <input
          type="checkbox"
          checked={safety().autoMod}
          onChange={() => toggle("autoMod")}
        />
      </div>

      <div style={cardStyle}>
        <div>
          <div style={{ color: "#f2f3f5", "font-weight": 600, "font-size": "14px" }}>
            Permissions
          </div>
          <div style={{ color: "#949ba4", "font-size": "12px" }}>
            {safety().strictPermissions ? "3 of 3 enabled" : "1 of 3 enabled"}
          </div>
        </div>
        <input
          type="checkbox"
          checked={safety().strictPermissions}
          onChange={() => toggle("strictPermissions")}
        />
      </div>
    </div>
  );
}

export function ServerIntegrationsSettings(props: { server: Server }) {
  const client = useClient();
  const { openModal } = useModals();
  const bots = () => {
    const list: ServerMember[] = [];
    for (const member of client().serverMembers.values()) {
      if (member.id.server === props.server.id && member.user?.bot) {
        list.push(member);
      }
    }
    return list;
  };

  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "16px" }}>
      <div
        style={{
          padding: "14px 16px",
          "border-radius": "8px",
          background: "#0a0a0c",
          border: "1px solid #18191c",
        }}
      >
        <div style={{ color: "#f2f3f5", "font-weight": 700, "font-size": "14px", "margin-bottom": "4px" }}>
          Bots and Apps ({bots().length})
        </div>
        <div style={{ color: "#949ba4", "font-size": "12px", "margin-bottom": "12px" }}>
          Manage installed bots and integrations in {props.server.name}.
        </div>

        <Show
          when={bots().length > 0}
          fallback={
            <div style={{ color: "#949ba4", "font-size": "13px" }}>
              No bots installed in this server yet.
            </div>
          }
        >
          <div style={{ display: "flex", "flex-direction": "column", gap: "8px" }}>
            <For each={bots()}>
              {(m) => (
                <div
                  style={{
                    display: "flex",
                    "align-items": "center",
                    "justify-content": "space-between",
                    padding: "10px 12px",
                    "border-radius": "6px",
                    background: "#111214",
                    border: "1px solid #1e1f22",
                  }}
                >
                  <div style={{ display: "flex", "align-items": "center", gap: "10px" }}>
                    <span style={{ color: "#f2f3f5", "font-weight": 600, "font-size": "13px" }}>
                      {m.user?.displayName ?? m.user?.username}
                    </span>
                    <span
                      style={{
                        padding: "1px 5px",
                        "border-radius": "3px",
                        background: "#5865f2",
                        color: "#ffffff",
                        "font-size": "10px",
                        "font-weight": 700,
                      }}
                    >
                      APP
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openModal({ type: "user_profile", user: m.user! })}
                    style={{
                      padding: "5px 10px",
                      "border-radius": "4px",
                      border: "1px solid #26272b",
                      background: "#18191c",
                      color: "#f2f3f5",
                      "font-size": "12px",
                      cursor: "pointer",
                    }}
                  >
                    Manage
                  </button>
                </div>
              )}
            </For>
          </div>
        </Show>
      </div>
    </div>
  );
}
