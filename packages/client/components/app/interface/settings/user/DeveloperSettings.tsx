import { For, createSignal } from "solid-js";
import { useClient } from "@revolt/client";

export function ActivityPrivacySettings() {
  const client = useClient();
  const [shareActivity, setShareActivity] = createSignal(
    localStorage.getItem("hina_share_activity") !== "0",
  );
  const [shareOnline, setShareOnline] = createSignal(
    localStorage.getItem("hina_share_online") !== "0",
  );
  const [shareStream, setShareStream] = createSignal(
    localStorage.getItem("hina_share_stream") !== "0",
  );
  const [actType, setActType] = createSignal(
    localStorage.getItem("hina_rich_type") || "Playing",
  );
  const [actName, setActName] = createSignal(
    localStorage.getItem("hina_rich_name") || "",
  );
  const [savedAct, setSavedAct] = createSignal(false);

  async function applyRichPresence(clear?: boolean) {
    const text = clear || !actName().trim() ? "" : `${actType()} ${actName().trim()}`;
    localStorage.setItem("hina_rich_type", actType());
    localStorage.setItem("hina_rich_name", clear ? "" : actName().trim());
    if (clear) setActName("");
    try {
      await client()?.user?.edit({ status: { text: text || null } });
    } catch {
      // ignore if offline
    }
    setSavedAct(true);
    setTimeout(() => setSavedAct(false), 1500);
  }

  const rowStyle = {
    display: "flex",
    "align-items": "center",
    "justify-content": "space-between",
    padding: "12px 14px",
    "border-radius": "8px",
    background: "#0a0a0c",
    border: "1px solid #18191c",
    color: "#f2f3f5",
    "font-size": "14px",
  };

  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "10px" }}>
      <div
        style={{
          padding: "12px 14px",
          "border-radius": "8px",
          background: "#0a0a0c",
          border: "1px solid #18191c",
          display: "flex",
          "flex-direction": "column",
          gap: "8px",
        }}
      >
        <div style={{ color: "#f2f3f5", "font-weight": 700, "font-size": "13px" }}>
          Rich Presence / Live Activity Status
        </div>
        <div style={{ color: "#949ba4", "font-size": "12px" }}>
          Syncs your live Playing / Listening / Watching activity across Hina and official Stoat clients.
        </div>
        <div style={{ display: "flex", gap: "8px", "flex-wrap": "wrap", "align-items": "center" }}>
          <select
            value={actType()}
            onChange={(e) => setActType(e.currentTarget.value)}
            style={{
              padding: "7px 10px",
              "border-radius": "4px",
              border: "1px solid #222327",
              background: "#111214",
              color: "#f2f3f5",
              "font-size": "12px",
            }}
          >
            <option value="Playing">Playing</option>
            <option value="Listening to">Listening to</option>
            <option value="Watching">Watching</option>
            <option value="Streaming">Streaming</option>
          </select>
          <input
            type="text"
            placeholder="e.g. Path of Exile 2 or Spotify"
            value={actName()}
            onInput={(e) => setActName(e.currentTarget.value)}
            style={{
              flex: 1,
              "min-width": "160px",
              padding: "7px 10px",
              "border-radius": "4px",
              border: "1px solid #222327",
              background: "#111214",
              color: "#f2f3f5",
              "font-size": "12px",
            }}
          />
          <button
            type="button"
            onClick={() => applyRichPresence(false)}
            style={{
              padding: "7px 12px",
              "border-radius": "6px",
              border: "none",
              background: "#5865f2",
              color: "#ffffff",
              "font-size": "12px",
              "font-weight": 600,
              cursor: "pointer",
            }}
          >
            {savedAct() ? "Updated!" : "Set Activity"}
          </button>
          <button
            type="button"
            onClick={() => applyRichPresence(true)}
            style={{
              padding: "7px 10px",
              "border-radius": "6px",
              border: "1px solid #26272b",
              background: "#18191c",
              color: "#b5bac1",
              "font-size": "12px",
              cursor: "pointer",
            }}
          >
            Clear
          </button>
        </div>
      </div>
      <label style={rowStyle}>
        <span>Share my activity</span>
        <input
          type="checkbox"
          checked={shareActivity()}
          onChange={(e) => {
            setShareActivity(e.currentTarget.checked);
            localStorage.setItem("hina_share_activity", e.currentTarget.checked ? "1" : "0");
          }}
        />
      </label>
      <label style={rowStyle}>
        <span>Share when I come online</span>
        <input
          type="checkbox"
          checked={shareOnline()}
          onChange={(e) => {
            setShareOnline(e.currentTarget.checked);
            localStorage.setItem("hina_share_online", e.currentTarget.checked ? "1" : "0");
          }}
        />
      </label>
      <label style={rowStyle}>
        <span>Share when I start streaming</span>
        <input
          type="checkbox"
          checked={shareStream()}
          onChange={(e) => {
            setShareStream(e.currentTarget.checked);
            localStorage.setItem("hina_share_stream", e.currentTarget.checked ? "1" : "0");
          }}
        />
      </label>
    </div>
  );
}

export function DeveloperSettings() {
  const [devMode, setDevMode] = createSignal(
    localStorage.getItem("hina_developer_mode") === "1",
  );
  const [testAppId, setTestAppId] = createSignal(
    localStorage.getItem("hina_test_app_id") || "",
  );

  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "14px" }}>
      <label
        style={{
          display: "flex",
          "align-items": "center",
          "justify-content": "space-between",
          padding: "12px 14px",
          "border-radius": "8px",
          background: "#0a0a0c",
          border: "1px solid #18191c",
          color: "#f2f3f5",
          "font-size": "14px",
        }}
      >
        <div>
          <div style={{ "font-weight": 600 }}>Developer Mode</div>
          <div style={{ color: "#949ba4", "font-size": "12px" }}>
            Exposes Copy ID and advanced debugging controls across Hina.
          </div>
        </div>
        <input
          type="checkbox"
          checked={devMode()}
          onChange={(e) => {
            setDevMode(e.currentTarget.checked);
            localStorage.setItem("hina_developer_mode", e.currentTarget.checked ? "1" : "0");
          }}
        />
      </label>

      <div
        style={{
          padding: "12px 14px",
          "border-radius": "8px",
          background: "#0a0a0c",
          border: "1px solid #18191c",
        }}
      >
        <div style={{ color: "#f2f3f5", "font-weight": 600, "font-size": "13px", "margin-bottom": "6px" }}>
          Application Test Mode ID
        </div>
        <input
          type="text"
          placeholder="Enter Application ID..."
          value={testAppId()}
          onInput={(e) => {
            setTestAppId(e.currentTarget.value);
            localStorage.setItem("hina_test_app_id", e.currentTarget.value);
          }}
          style={{
            width: "100%",
            padding: "8px 10px",
            "border-radius": "4px",
            border: "1px solid #222327",
            background: "#111214",
            color: "#f2f3f5",
            "font-size": "13px",
          }}
        />
      </div>
    </div>
  );
}

export function DataPrivacySettings() {
  const [dmFromMembers, setDmFromMembers] = createSignal(
    localStorage.getItem("hina_dm_server_members") !== "0",
  );
  const [friendReqAll, setFriendReqAll] = createSignal(
    localStorage.getItem("hina_friend_req_all") !== "0",
  );
  const [analytics, setAnalytics] = createSignal(
    localStorage.getItem("hina_improve_data") === "1",
  );

  const rowStyle = {
    display: "flex",
    "align-items": "center",
    "justify-content": "space-between",
    padding: "12px 14px",
    "border-radius": "8px",
    background: "#0a0a0c",
    border: "1px solid #18191c",
    color: "#f2f3f5",
    "font-size": "14px",
  };

  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "10px" }}>
      <label style={rowStyle}>
        <div>
          <div style={{ "font-weight": 600 }}>Allow direct messages from server members</div>
          <div style={{ color: "#949ba4", "font-size": "12px" }}>
            Applies when you share a server with someone who isn&apos;t on your friends list.
          </div>
        </div>
        <input
          type="checkbox"
          checked={dmFromMembers()}
          onChange={(e) => {
            setDmFromMembers(e.currentTarget.checked);
            localStorage.setItem("hina_dm_server_members", e.currentTarget.checked ? "1" : "0");
          }}
        />
      </label>

      <label style={rowStyle}>
        <div>
          <div style={{ "font-weight": 600 }}>Allow friend requests from everyone</div>
          <div style={{ color: "#949ba4", "font-size": "12px" }}>
            Anyone who knows your username can send you a friend request.
          </div>
        </div>
        <input
          type="checkbox"
          checked={friendReqAll()}
          onChange={(e) => {
            setFriendReqAll(e.currentTarget.checked);
            localStorage.setItem("hina_friend_req_all", e.currentTarget.checked ? "1" : "0");
          }}
        />
      </label>

      <label style={rowStyle}>
        <div>
          <div style={{ "font-weight": 600 }}>Use data to improve Hina</div>
          <div style={{ color: "#949ba4", "font-size": "12px" }}>
            Optional diagnostics to help optimize voice latency and UI performance.
          </div>
        </div>
        <input
          type="checkbox"
          checked={analytics()}
          onChange={(e) => {
            setAnalytics(e.currentTarget.checked);
            localStorage.setItem("hina_improve_data", e.currentTarget.checked ? "1" : "0");
          }}
        />
      </label>
    </div>
  );
}

const APPS = [
  { id: "spotify", name: "Spotify", desc: "Display what you're listening to on your profile" },
  { id: "github", name: "GitHub", desc: "Show your GitHub profile and repositories" },
  { id: "steam", name: "Steam", desc: "Share your active Steam game status" },
  { id: "youtube", name: "YouTube", desc: "Link your channel to your Hina profile" },
];

export function ConnectedAppsSettings() {
  const [linked, setLinked] = createSignal<Record<string, string>>(
    (() => {
      try {
        const raw = localStorage.getItem("hina_connected_apps");
        return raw ? (JSON.parse(raw) as Record<string, string>) : {};
      } catch {
        return {};
      }
    })(),
  );
  const [handleInput, setHandleInput] = createSignal("");
  const [editingId, setEditingId] = createSignal<string | null>(null);

  function saveLink(id: string) {
    const val = handleInput().trim();
    const next = { ...linked() };
    if (val) next[id] = val;
    else delete next[id];
    setLinked(next);
    localStorage.setItem("hina_connected_apps", JSON.stringify(next));
    setEditingId(null);
    setHandleInput("");
  }

  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "10px" }}>
      <For each={APPS}>
        {(app) => (
          <div
            style={{
              padding: "12px 14px",
              "border-radius": "8px",
              background: "#0a0a0c",
              border: "1px solid #18191c",
              display: "flex",
              "flex-direction": "column",
              gap: "8px",
            }}
          >
            <div style={{ display: "flex", "align-items": "center", "justify-content": "space-between", gap: "10px" }}>
              <div>
                <div style={{ color: "#f2f3f5", "font-weight": 600, "font-size": "14px" }}>
                  {app.name} {linked()[app.id] ? `(${linked()[app.id]})` : ""}
                </div>
                <div style={{ color: "#949ba4", "font-size": "12px" }}>{app.desc}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (linked()[app.id]) {
                    const next = { ...linked() };
                    delete next[app.id];
                    setLinked(next);
                    localStorage.setItem("hina_connected_apps", JSON.stringify(next));
                  } else {
                    setEditingId(app.id);
                    setHandleInput("");
                  }
                }}
                style={{
                  padding: "6px 12px",
                  "border-radius": "6px",
                  border: "none",
                  background: linked()[app.id] ? "#18191c" : "#5865f2",
                  color: linked()[app.id] ? "#f23f42" : "#ffffff",
                  "font-size": "12px",
                  "font-weight": 600,
                  cursor: "pointer",
                }}
              >
                {linked()[app.id] ? "Disconnect" : "Connect"}
              </button>
            </div>
            {editingId() === app.id && (
              <div style={{ display: "flex", gap: "8px" }}>
                <input
                  type="text"
                  placeholder={`Enter your ${app.name} username...`}
                  value={handleInput()}
                  onInput={(e) => setHandleInput(e.currentTarget.value)}
                  style={{
                    flex: 1,
                    padding: "6px 10px",
                    "border-radius": "4px",
                    border: "1px solid #222327",
                    background: "#111214",
                    color: "#f2f3f5",
                    "font-size": "12px",
                  }}
                />
                <button
                  type="button"
                  onClick={() => saveLink(app.id)}
                  style={{
                    padding: "6px 12px",
                    "border-radius": "4px",
                    border: "none",
                    background: "#5865f2",
                    color: "#ffffff",
                    "font-size": "12px",
                    "font-weight": 600,
                    cursor: "pointer",
                  }}
                >
                  Save
                </button>
              </div>
            )}
          </div>
        )}
      </For>
    </div>
  );
}
