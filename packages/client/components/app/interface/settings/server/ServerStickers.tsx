import { For, Show, createSignal } from "solid-js";
import { Server } from "@stoat/lib";
import { readFileAsDataUrl } from "../user/customMediaStore";

export type StickerItem = { id: string; name: string; url: string };
const MAX_FREE_SLOTS = 5;

export function loadStickers(serverId: string): StickerItem[] {
  try {
    const raw = localStorage.getItem(`hina_server_stickers_${serverId}`);
    return raw ? (JSON.parse(raw) as StickerItem[]) : [];
  } catch {
    return [];
  }
}

function saveStickers(serverId: string, items: StickerItem[]): boolean {
  try {
    localStorage.setItem(`hina_server_stickers_${serverId}`, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

export function ServerStickers(props: { server: Server }) {
  const [stickers, setStickers] = createSignal<StickerItem[]>(loadStickers(props.server.id));
  const [name, setName] = createSignal("");
  const [err, setErr] = createSignal("");

  const remaining = () => Math.max(0, MAX_FREE_SLOTS - stickers().length);

  async function handleUpload(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    setErr("");
    const url = await readFileAsDataUrl(file);
    const label = name().trim() || file.name.replace(/\.[^.]+$/, "").slice(0, 20);
    const next = [...stickers(), { id: `stk-${Date.now()}`, name: label, url }];
    if (!saveStickers(props.server.id, next)) {
      setErr("Sticker file too large for local storage.");
    } else {
      setStickers(next);
      setName("");
    }
    input.value = "";
  }

  function removeSticker(id: string) {
    const next = stickers().filter((s) => s.id !== id);
    saveStickers(props.server.id, next);
    setStickers(next);
  }

  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "16px" }}>
      <div
        style={{
          padding: "12px 14px",
          "border-radius": "8px",
          background: "#0a0a0c",
          border: "1px solid #18191c",
          color: "#949ba4",
          "font-size": "12px",
        }}
      >
        Static PNG/JPG or animated GIF/APNG stickers (recommended 320×320px).
      </div>

      <div style={{ display: "flex", "align-items": "center", "justify-content": "space-between", gap: "10px", "flex-wrap": "wrap" }}>
        <div>
          <div style={{ color: "#f2f3f5", "font-weight": 700, "font-size": "14px" }}>Free Slots</div>
          <div style={{ color: "#949ba4", "font-size": "12px" }}>
            {remaining()} of {MAX_FREE_SLOTS} slots available
          </div>
        </div>
        <div style={{ display: "flex", gap: "8px", "align-items": "center" }}>
          <input
            type="text"
            placeholder="Sticker name..."
            value={name()}
            onInput={(e) => setName(e.currentTarget.value)}
            style={{
              padding: "6px 10px",
              "border-radius": "4px",
              border: "1px solid #222327",
              background: "#0a0a0c",
              color: "#f2f3f5",
              "font-size": "12px",
            }}
          />
          <label
            style={{
              padding: "7px 14px",
              "border-radius": "6px",
              background: "#5865f2",
              color: "#ffffff",
              "font-size": "12px",
              "font-weight": 600,
              cursor: "pointer",
            }}
          >
            Upload Sticker
            <input
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              onChange={handleUpload}
              style={{ display: "none" }}
            />
          </label>
        </div>
      </div>

      <Show when={err()}>
        <div style={{ color: "#f23f42", "font-size": "12px" }}>{err()}</div>
      </Show>

      <div style={{ display: "grid", "grid-template-columns": "repeat(auto-fill, minmax(120px, 1fr))", gap: "10px" }}>
        <For each={stickers()}>
          {(s) => (
            <div
              style={{
                padding: "10px",
                "border-radius": "8px",
                background: "#0a0a0c",
                border: "1px solid #18191c",
                display: "flex",
                "flex-direction": "column",
                gap: "6px",
                "align-items": "center",
              }}
            >
              <img src={s.url} alt={s.name} style={{ width: "64px", height: "64px", "object-fit": "contain" }} />
              <div style={{ color: "#f2f3f5", "font-size": "12px", "font-weight": 600 }}>{s.name}</div>
              <button
                type="button"
                onClick={() => removeSticker(s.id)}
                style={{
                  padding: "3px 8px",
                  "border-radius": "4px",
                  border: "1px solid #26272b",
                  background: "#18191c",
                  color: "#f23f42",
                  "font-size": "11px",
                  cursor: "pointer",
                }}
              >
                Delete
              </button>
            </div>
          )}
        </For>
      </div>

      <div style={{ display: "grid", "grid-template-columns": "repeat(3, 1fr)", gap: "10px", "margin-top": "6px" }}>
        {[
          { level: "Level 1", slots: "+10 Sticker Slots", note: "Unlocked Free in Hina" },
          { level: "Level 2", slots: "+15 Sticker Slots", note: "Unlocked Free in Hina" },
          { level: "Level 3", slots: "+30 Sticker Slots", note: "Unlocked Free in Hina" },
        ].map((tier) => (
          <div
            style={{
              padding: "12px",
              "border-radius": "8px",
              background: "#0b0c0e",
              border: "1px solid #1e1f22",
              display: "flex",
              "flex-direction": "column",
              gap: "4px",
            }}
          >
            <div style={{ color: "#f47fff", "font-size": "12px", "font-weight": 700 }}>{tier.level}</div>
            <div style={{ color: "#f2f3f5", "font-size": "13px", "font-weight": 600 }}>{tier.slots}</div>
            <div style={{ color: "#23a55a", "font-size": "11px", "font-weight": 600 }}>{tier.note}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
