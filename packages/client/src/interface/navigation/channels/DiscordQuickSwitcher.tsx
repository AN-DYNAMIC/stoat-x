import { For, Show, createMemo, createSignal, onCleanup, onMount } from "solid-js";
import { Portal } from "solid-js/web";

import { useClient } from "@revolt/client";
import { useNavigate } from "@revolt/routing";

const QUICK_SWITCHER_EVENT = "hina-open-quick-switcher";

export function openQuickSwitcher() {
  window.dispatchEvent(new Event(QUICK_SWITCHER_EVENT));
}

export function DiscordQuickOverlays() {
  const client = useClient();
  const navigate = useNavigate();
  const [showSwitcher, setShowSwitcher] = createSignal(false);
  const [showShortcuts, setShowShortcuts] = createSignal(false);
  const [query, setQuery] = createSignal("");
  let inputRef: HTMLInputElement | undefined;

  function openSwitcherModal() {
    setQuery("");
    setShowSwitcher(true);
    setTimeout(() => inputRef?.focus(), 20);
  }

  function onKeyDown(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (showSwitcher()) setShowSwitcher(false);
      else openSwitcherModal();
    } else if ((e.ctrlKey || e.metaKey) && e.key === "/") {
      e.preventDefault();
      setShowShortcuts((v) => !v);
    } else if (e.key === "Escape") {
      setShowSwitcher(false);
      setShowShortcuts(false);
    }
  }

  onMount(() => {
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(QUICK_SWITCHER_EVENT, openSwitcherModal);
    onCleanup(() => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(QUICK_SWITCHER_EVENT, openSwitcherModal);
    });
  });

  const results = createMemo(() => {
    if (!showSwitcher()) return [];
    const q = query().trim().toLowerCase();
    const items: { label: string; sub: string; path: string }[] = [];
    const c = client();
    if (!c) return items;

    for (const ch of c.channels.values()) {
      if (ch.type === "DirectMessage" && ch.recipient) {
        const name = ch.recipient.displayName || ch.recipient.username;
        if (!q || name.toLowerCase().includes(q)) {
          items.push({ label: name, sub: "Direct Message", path: `/channel/${ch.id}` });
        }
      } else if (ch.serverId && ch.name) {
        const srvName = ch.server?.name ?? "Server";
        if (!q || ch.name.toLowerCase().includes(q) || srvName.toLowerCase().includes(q)) {
          items.push({
            label: `# ${ch.name}`,
            sub: srvName,
            path: `/server/${ch.serverId}/channel/${ch.id}`,
          });
        }
      }
      if (items.length >= 12) break;
    }
    return items;
  });

  return (
    <>
      <Show when={showSwitcher()}>
        <Portal mount={document.getElementById("floating") ?? document.body}>
          <div
            onClick={() => setShowSwitcher(false)}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,0.72)",
              "z-index": 10000,
              display: "flex",
              "align-items": "flex-start",
              "justify-content": "center",
              "padding-top": "14vh",
            }}
          >
            <div
              class="discord-quick-switcher"
              onClick={(e) => e.stopPropagation()}
              style={{
                width: "520px",
                "max-width": "calc(100vw - 32px)",
                background: "#0b0c0e",
                border: "1px solid #26272b",
                "border-radius": "10px",
                padding: "14px",
                "box-shadow": "0 16px 40px rgba(0,0,0,0.85)",
              }}
            >
              <input
                ref={inputRef}
                type="text"
                placeholder="Where would you like to go? (channels, DMs, servers...)"
                value={query()}
                onInput={(e) => setQuery(e.currentTarget.value)}
                style={{
                  width: "100%",
                  height: "42px",
                  padding: "0 12px",
                  "border-radius": "6px",
                  border: "1px solid #5865f2",
                  background: "#060608",
                  color: "#f2f3f5",
                  "font-size": "14px",
                  outline: "none",
                }}
              />
              <div
                style={{
                  "margin-top": "10px",
                  "max-height": "300px",
                  "overflow-y": "auto",
                  display: "flex",
                  "flex-direction": "column",
                  gap: "4px",
                }}
              >
                <For
                  each={results()}
                  fallback={
                    <div style={{ color: "#949ba4", "font-size": "13px", padding: "10px" }}>
                      No matching channels or DMs.
                    </div>
                  }
                >
                  {(item) => (
                    <button
                      type="button"
                      onClick={() => {
                        navigate(item.path);
                        setShowSwitcher(false);
                      }}
                      style={{
                        display: "flex",
                        "align-items": "center",
                        "justify-content": "space-between",
                        padding: "8px 10px",
                        "border-radius": "6px",
                        border: "none",
                        background: "transparent",
                        color: "#f2f3f5",
                        cursor: "pointer",
                        "text-align": "left",
                      }}
                    >
                      <span style={{ "font-weight": 600, "font-size": "13px" }}>{item.label}</span>
                      <span style={{ color: "#949ba4", "font-size": "11px" }}>{item.sub}</span>
                    </button>
                  )}
                </For>
              </div>
            </div>
          </div>
        </Portal>
      </Show>

      <Show when={showShortcuts()}>
        <Portal mount={document.getElementById("floating") ?? document.body}>
          <div
            onClick={() => setShowShortcuts(false)}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,0.72)",
              "z-index": 10000,
              display: "flex",
              "align-items": "center",
              "justify-content": "center",
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: "440px",
                "max-width": "calc(100vw - 32px)",
                background: "#0b0c0e",
                border: "1px solid #26272b",
                "border-radius": "10px",
                padding: "16px",
                color: "#f2f3f5",
              }}
            >
              <div style={{ "font-weight": 700, "font-size": "16px", "margin-bottom": "12px" }}>
                Keyboard Shortcuts
              </div>
              <div style={{ display: "flex", "flex-direction": "column", gap: "8px", "font-size": "13px" }}>
                {[
                  ["Quick Switcher", "CTRL + K"],
                  ["Keyboard Shortcuts", "CTRL + /"],
                  ["Edit Last Message", "E"],
                  ["Reply to Message", "R"],
                  ["Add Reaction", "+"],
                ].map(([k, v]) => (
                  <div style={{ display: "flex", "justify-content": "space-between" }}>
                    <span>{k}</span>
                    <kbd style={{ background: "#18191c", padding: "2px 6px", "border-radius": "4px" }}>{v}</kbd>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Portal>
      </Show>
    </>
  );
}
