import { For, Show, createSignal, onCleanup, onMount } from "solid-js";
import { Server } from "@stoat/lib";

import {
  SoundClip,
  loadSoundboardClips,
  playClipOrAudio,
  readFileAsDataUrl,
  saveCustomSoundboardClips,
  subscribeSoundboard,
} from "../../user/customMediaStore";

const MAX_SLOTS = 24;

export function ServerSoundboard(props: { server: Server }) {
  const [clips, setClips] = createSignal<SoundClip[]>(loadSoundboardClips());
  const [showUpload, setShowUpload] = createSignal(false);
  const [soundName, setSoundName] = createSignal("");
  const [emoji, setEmoji] = createSignal("🔊");
  const [audioData, setAudioData] = createSignal("");
  const [fileName, setFileName] = createSignal("");
  const [error, setError] = createSignal("");

  onMount(() => {
    const unsub = subscribeSoundboard(() => setClips(loadSoundboardClips()));
    onCleanup(unsub);
  });

  const customClips = () => clips().filter((c) => c.custom);
  const remainingSlots = () => Math.max(0, MAX_SLOTS - customClips().length);

  async function handleFileSelect(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    setError("");
    const dataUrl = await readFileAsDataUrl(file);
    setAudioData(dataUrl);
    setFileName(file.name);
    if (!soundName().trim()) {
      setSoundName(file.name.replace(/\.[^.]+$/, "").slice(0, 24).toUpperCase());
    }
  }

  function handleUpload() {
    if (!audioData() || !soundName().trim()) {
      setError("Please select an audio file and enter a sound name.");
      return;
    }
    const next: SoundClip[] = [
      ...clips(),
      {
        id: `custom-${Date.now()}`,
        label: soundName().trim().toUpperCase(),
        emoji: emoji().trim() || "🔊",
        audioUrl: audioData(),
        custom: true,
      },
    ];
    if (!saveCustomSoundboardClips(next)) {
      setError("File too large for browser storage (keep under ~3 MB).");
      return;
    }
    setClips(next);
    setShowUpload(false);
    setSoundName("");
    setEmoji("🔊");
    setAudioData("");
    setFileName("");
    setError("");
  }

  function removeClip(id: string) {
    const next = clips().filter((c) => c.id !== id);
    saveCustomSoundboardClips(next);
    setClips(next);
  }

  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "16px" }}>
      <div
        style={{
          display: "flex",
          "align-items": "center",
          "justify-content": "space-between",
          gap: "12px",
          "flex-wrap": "wrap",
        }}
      >
        <div>
          <div style={{ color: "#f2f3f5", "font-size": "14px", "font-weight": 600 }}>
            {props.server.name} Soundboard
          </div>
          <div style={{ color: "#949ba4", "font-size": "12px" }}>
            {remainingSlots()} of {MAX_SLOTS} slots available
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowUpload((v) => !v)}
          style={{
            padding: "8px 14px",
            "border-radius": "6px",
            border: "none",
            background: "#5865f2",
            color: "#ffffff",
            "font-size": "13px",
            "font-weight": 600,
            cursor: "pointer",
          }}
        >
          {showUpload() ? "Cancel" : "Upload Sound"}
        </button>
      </div>

      <Show when={showUpload()}>
        <div
          style={{
            padding: "14px",
            "border-radius": "8px",
            background: "#0a0a0c",
            border: "1px solid #26272b",
            display: "flex",
            "flex-direction": "column",
            gap: "10px",
          }}
        >
          <div style={{ color: "#f2f3f5", "font-weight": 700, "font-size": "14px" }}>
            Upload a Sound
          </div>
          <div style={{ display: "flex", gap: "8px", "flex-wrap": "wrap", "align-items": "center" }}>
            <label
              style={{
                padding: "7px 12px",
                "border-radius": "6px",
                border: "1px solid #26272b",
                background: "#18191c",
                color: "#f2f3f5",
                "font-size": "12px",
                cursor: "pointer",
              }}
            >
              {fileName() ? `Selected: ${fileName()}` : "Choose Audio File *"}
              <input
                type="file"
                accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm"
                onChange={handleFileSelect}
                style={{ display: "none" }}
              />
            </label>
            <input
              type="text"
              placeholder="Sound name *"
              value={soundName()}
              onInput={(e) => setSoundName(e.currentTarget.value)}
              style={{
                padding: "7px 10px",
                "border-radius": "4px",
                border: "1px solid #222327",
                background: "#111214",
                color: "#f2f3f5",
                "font-size": "12px",
                flex: 1,
                "min-width": "160px",
              }}
            />
            <input
              type="text"
              placeholder="Emoji"
              value={emoji()}
              onInput={(e) => setEmoji(e.currentTarget.value)}
              style={{
                padding: "7px 10px",
                "border-radius": "4px",
                border: "1px solid #222327",
                background: "#111214",
                color: "#f2f3f5",
                "font-size": "12px",
                width: "64px",
                "text-align": "center",
              }}
            />
            <button
              type="button"
              onClick={handleUpload}
              style={{
                padding: "7px 14px",
                "border-radius": "6px",
                border: "none",
                background: "#5865f2",
                color: "#ffffff",
                "font-size": "12px",
                "font-weight": 600,
                cursor: "pointer",
              }}
            >
              Upload
            </button>
          </div>
          <Show when={error()}>
            <div style={{ color: "#f23f42", "font-size": "12px" }}>{error()}</div>
          </Show>
        </div>
      </Show>

      <div
        style={{
          "border-radius": "8px",
          border: "1px solid #18191c",
          background: "#0a0a0c",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "grid",
            "grid-template-columns": "56px 1fr 140px",
            padding: "8px 12px",
            "border-bottom": "1px solid #18191c",
            color: "#949ba4",
            "font-size": "11px",
            "font-weight": 700,
            "text-transform": "uppercase",
          }}
        >
          <span>Emoji</span>
          <span>Name</span>
          <span style={{ "text-align": "right" }}>Actions</span>
        </div>

        <For each={clips()}>
          {(clip) => (
            <div
              style={{
                display: "grid",
                "grid-template-columns": "56px 1fr 140px",
                "align-items": "center",
                padding: "8px 12px",
                "border-bottom": "1px solid #141518",
                "font-size": "13px",
                color: "#f2f3f5",
              }}
            >
              <span>{clip.emoji ?? "🔊"}</span>
              <span style={{ "font-weight": 600 }}>{clip.label}</span>
              <div style={{ display: "flex", "justify-content": "flex-end", gap: "6px" }}>
                <button
                  type="button"
                  onClick={() => playClipOrAudio(clip)}
                  style={{
                    padding: "4px 10px",
                    "border-radius": "4px",
                    border: "1px solid #26272b",
                    background: "#18191c",
                    color: "#f2f3f5",
                    "font-size": "11px",
                    cursor: "pointer",
                  }}
                >
                  Preview
                </button>
                <Show when={clip.custom}>
                  <button
                    type="button"
                    onClick={() => removeClip(clip.id)}
                    style={{
                      padding: "4px 8px",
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
                </Show>
              </div>
            </div>
          )}
        </For>
      </div>
    </div>
  );
}
