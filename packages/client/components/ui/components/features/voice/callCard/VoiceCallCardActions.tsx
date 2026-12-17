import { useNavigate } from "@solidjs/router";
import { For, Show, createSignal, onCleanup, onMount } from "solid-js";

import { useLingui } from "@lingui/solid/macro";
import { styled } from "styled-system/jsx";

import { useInstance } from "@revolt/instance";
import { useModals } from "@revolt/modal";
import { useVoice } from "@revolt/rtc";
import { useState } from "@revolt/state";
import { Button, IconButton } from "@revolt/ui/components/design";
import { Symbol } from "@revolt/ui/components/utils/Symbol";

import {
  SoundClip,
  loadSoundboardClips,
  loadSoundboardSettings,
  readFileAsDataUrl,
  saveCustomSoundboardClips,
  saveSoundboardSettings,
  subscribeSoundboard,
  toggleFavoriteClip,
} from "../../../../../app/interface/settings/user/customMediaStore";

export function VoiceCallCardActions(props: { size: "xs" | "sm" }) {
  const voice = useVoice();
  const state = useState();
  const navigate = useNavigate();
  const { openModal } = useModals();
  const { t } = useLingui();
  const { limits } = useInstance();
  const [showSoundboard, setShowSoundboard] = createSignal(false);
  const [clips, setClips] = createSignal<SoundClip[]>(loadSoundboardClips());
  const [sbSettings, setSbSettings] = createSignal(loadSoundboardSettings());
  const [sbTab, setSbTab] = createSignal<"all" | "favs" | "custom">("all");
  const [sbQuery, setSbQuery] = createSignal("");
  const [clipName, setClipName] = createSignal("");
  const [uploadError, setUploadError] = createSignal("");

  onMount(() => {
    const unsub = subscribeSoundboard(() => {
      setClips(loadSoundboardClips());
      setSbSettings(loadSoundboardSettings());
    });
    onCleanup(unsub);
  });

  const filteredClips = () => {
    const q = sbQuery().trim().toLowerCase();
    return clips().filter((c) => {
      if (sbTab() === "favs" && !c.favorite) return false;
      if (sbTab() === "custom" && !c.custom) return false;
      if (q && !c.label.toLowerCase().includes(q)) return false;
      return true;
    });
  };

  const favoriteClips = () => filteredClips().filter((c) => c.favorite);
  const customClips = () => filteredClips().filter((c) => c.custom);
  const defaultClips = () => filteredClips().filter((c) => !c.custom);

  function updateSetting(patch: Partial<{ volume: number; pitch: number }>) {
    const next = { ...sbSettings(), ...patch };
    setSbSettings(next);
    saveSoundboardSettings(next);
  }

  async function handleAddSound(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    setUploadError("");
    const audioUrl = await readFileAsDataUrl(file);
    const label = (
      clipName().trim() || file.name.replace(/\.[^.]+$/, "").slice(0, 20)
    ).toUpperCase();
    const next: SoundClip[] = [
      ...clips(),
      { id: `custom-${Date.now()}`, label, emoji: "🔊", audioUrl, custom: true },
    ];
    if (!saveCustomSoundboardClips(next)) {
      setUploadError("File too large for browser storage (keep under ~3 MB).");
    } else {
      setClips(next);
      setClipName("");
    }
    input.value = "";
  }

  function removeClip(id: string) {
    const next = clips().filter((c) => c.id !== id);
    saveCustomSoundboardClips(next);
    setClips(next);
  }

  return (
    <Actions>
      <Show when={props.size === "xs"}>
        <IconButton
          variant="standard"
          size={props.size}
          onPress={() => {
            navigate(voice.channel()?.path ?? "");
            state.appDrawer()?.setShown(true);
          }}
          use:floating={{
            tooltip: {
              placement: "top",
              content: t`Return to voice channel`,
            },
          }}
        >
          <Symbol>arrow_top_left</Symbol>
        </IconButton>
      </Show>
      <Show when={props.size !== "xs" && voice.layout() === "collapsed"}>
        <IconButton
          variant="standard"
          size={props.size}
          onPress={() => voice.toggleLayout("collapsed")}
          use:floating={{
            tooltip: {
              placement: "top",
              content: t`Restore call window`,
            },
          }}
        >
          <Symbol>unfold_more</Symbol>
        </IconButton>
      </Show>
      <IconButton
        size={props.size}
        variant="filled"
        selected={voice.microphone()}
        onPress={() => voice.toggleMute()}
        use:floating={{
          tooltip: {
            placement: "top",
            content: voice.speakingPermission
              ? voice.microphone()
                ? t`Mute`
                : t`Unmute`
              : t`Missing permission`,
          },
        }}
        isDisabled={!voice.speakingPermission}
      >
        <Show when={voice.microphone()} fallback={<Symbol>mic_off</Symbol>}>
          <Symbol>mic</Symbol>
        </Show>
      </IconButton>
      <IconButton
        size={props.size}
        variant="filled"
        selected={voice.deafen() || !voice.listenPermission}
        onPress={() => voice.toggleDeafen()}
        use:floating={{
          tooltip: {
            placement: "top",
            content: voice.listenPermission
              ? voice.deafen()
                ? t`Undeafen`
                : t`Deafen`
              : t`Missing permission`,
          },
        }}
        isDisabled={!voice.listenPermission}
      >
        <Show
          when={voice.deafen() || !voice.listenPermission}
          fallback={<Symbol>headset</Symbol>}
        >
          <Symbol>headset_off</Symbol>
        </Show>
      </IconButton>
      <IconButton
        size={props.size}
        selected={limits().video && voice.video()}
        variant="filled"
        onPress={() => {
          if (limits().video) voice.toggleCamera();
        }}
        use:floating={{
          tooltip: {
            placement: "top",
            content: limits().video
              ? voice.video()
                ? t`Stop camera`
                : t`Start camera`
              : t`Coming soon! 👀`,
          },
        }}
        isDisabled={!limits().video}
      >
        <Symbol>camera_video</Symbol>
      </IconButton>
      <IconButton
        size={props.size}
        variant="filled"
        selected={limits().video && voice.screenshare()}
        onPress={() => {
          if (limits().video) voice.toggleScreenshare();
        }}
        use:floating={{
          tooltip: {
            placement: "top",
            content: limits().video
              ? voice.screenshare()
                ? t`Stop sharing`
                : t`Share screen`
              : t`Coming soon! 👀`,
          },
        }}
        isDisabled={!limits().video}
      >
        <Show
          when={!limits().video || voice.screenshare()}
          fallback={<Symbol>stop_screen_share</Symbol>}
        >
          <Symbol>screen_share</Symbol>
        </Show>
      </IconButton>
      <div style={{ position: "relative" }}>
        <IconButton
          size={props.size}
          variant="filled"
          selected={showSoundboard()}
          onPress={() => setShowSoundboard((v) => !v)}
          use:floating={{
            tooltip: {
              placement: "top",
              content: "Soundboard",
            },
          }}
        >
          <Symbol>music_note</Symbol>
        </IconButton>
        <Show when={showSoundboard()}>
          <div class="discord-vc-soundboard-popover">
            <div class="discord-sb-rail">
              <button
                type="button"
                class={`discord-sb-rail-btn ${sbTab() === "all" ? "active" : ""}`}
                title="All Sounds"
                onClick={() => setSbTab("all")}
              >
                <Symbol size={16} fill>
                  emoji_events
                </Symbol>
              </button>
              <button
                type="button"
                class={`discord-sb-rail-btn ${sbTab() === "favs" ? "active" : ""}`}
                title="Favorites"
                onClick={() => setSbTab("favs")}
              >
                <Symbol size={16} fill>
                  star
                </Symbol>
              </button>
              <button
                type="button"
                class={`discord-sb-rail-btn ${sbTab() === "custom" ? "active" : ""}`}
                title="Custom Sounds"
                onClick={() => setSbTab("custom")}
              >
                <Symbol size={16} fill>
                  library_music
                </Symbol>
              </button>
            </div>

            <div class="discord-sb-body">
              <div class="discord-sb-search-row" style={{ display: "flex", "align-items": "center", gap: "6px" }}>
                <input
                  type="text"
                  class="discord-sb-search"
                  style={{ flex: 1, "min-width": 0 }}
                  placeholder="Find the perfect sound"
                  value={sbQuery()}
                  onInput={(e) => setSbQuery(e.currentTarget.value)}
                />
                <button
                  type="button"
                  title={sbSettings().volume === 0 ? "Unmute Soundboard" : "Mute Soundboard"}
                  onClick={() =>
                    updateSetting({ volume: sbSettings().volume === 0 ? 0.85 : 0 })
                  }
                  style={{
                    width: "28px",
                    height: "28px",
                    "border-radius": "6px",
                    border: "1px solid #1e1f22",
                    background: sbSettings().volume === 0 ? "#da373c" : "#0a0a0c",
                    color: sbSettings().volume === 0 ? "#ffffff" : "#b5bac1",
                    display: "inline-flex",
                    "align-items": "center",
                    "justify-content": "center",
                    cursor: "pointer",
                    "flex-shrink": 0,
                  }}
                >
                  <Symbol size={16}>
                    {sbSettings().volume === 0 ? "volume_off" : "volume_up"}
                  </Symbol>
                </button>
                <button
                  type="button"
                  title="Soundboard Settings"
                  onClick={() => {
                    setShowSoundboard(false);
                    openModal({
                      type: "settings",
                      config: "user",
                      context: { page: "voice" },
                    });
                  }}
                  style={{
                    width: "28px",
                    height: "28px",
                    "border-radius": "6px",
                    border: "1px solid #1e1f22",
                    background: "#0a0a0c",
                    color: "#b5bac1",
                    display: "inline-flex",
                    "align-items": "center",
                    "justify-content": "center",
                    cursor: "pointer",
                    "flex-shrink": 0,
                  }}
                >
                  <Symbol size={16}>settings</Symbol>
                </button>
              </div>

              <div class="discord-sb-effects-row">
                <label class="discord-sb-slider-label">
                  <span>Vol {Math.round(sbSettings().volume * 100)}%</span>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={sbSettings().volume}
                    onInput={(e) =>
                      updateSetting({ volume: parseFloat(e.currentTarget.value) })
                    }
                  />
                </label>
                <label class="discord-sb-slider-label">
                  <span>Pitch {sbSettings().pitch.toFixed(1)}x</span>
                  <input
                    type="range"
                    min="0.5"
                    max="2"
                    step="0.1"
                    value={sbSettings().pitch}
                    onInput={(e) =>
                      updateSetting({ pitch: parseFloat(e.currentTarget.value) })
                    }
                  />
                </label>
              </div>

              <div class="discord-sb-scroll">
                <Show when={favoriteClips().length > 0}>
                  <div class="discord-sb-section-title">★ Favorites</div>
                  <div class="discord-vc-soundboard-grid">
                    <For each={favoriteClips()}>
                      {(clip) => (
                        <div class="discord-soundboard-item">
                          <button
                            type="button"
                            class="discord-soundboard-chip"
                            onClick={() => voice.playSoundboardInCall(clip)}
                          >
                            <span>{clip.emoji ?? "🔊"}</span>
                            <span class="discord-sb-chip-label">{clip.label}</span>
                          </button>
                          <button
                            type="button"
                            class="discord-soundboard-fav active"
                            title="Unfavorite"
                            onClick={() => toggleFavoriteClip(clip.id)}
                          >
                            ★
                          </button>
                        </div>
                      )}
                    </For>
                  </div>
                </Show>

                <Show when={customClips().length > 0}>
                  <div class="discord-sb-section-title">Custom Sounds</div>
                  <div class="discord-vc-soundboard-grid">
                    <For each={customClips()}>
                      {(clip) => (
                        <div class="discord-soundboard-item">
                          <button
                            type="button"
                            class="discord-soundboard-chip"
                            onClick={() => voice.playSoundboardInCall(clip)}
                          >
                            <span>{clip.emoji ?? "🔊"}</span>
                            <span class="discord-sb-chip-label">{clip.label}</span>
                          </button>
                          <button
                            type="button"
                            class={`discord-soundboard-fav ${clip.favorite ? "active" : ""}`}
                            title="Favorite"
                            onClick={() => toggleFavoriteClip(clip.id)}
                          >
                            ★
                          </button>
                          <button
                            type="button"
                            class="discord-soundboard-del"
                            title="Remove sound"
                            onClick={() => removeClip(clip.id)}
                          >
                            ×
                          </button>
                        </div>
                      )}
                    </For>
                  </div>
                </Show>

                <Show when={defaultClips().length > 0}>
                  <div class="discord-sb-section-title">Top Sounds</div>
                  <div class="discord-vc-soundboard-grid">
                    <For each={defaultClips()}>
                      {(clip) => (
                        <div class="discord-soundboard-item">
                          <button
                            type="button"
                            class="discord-soundboard-chip"
                            onClick={() => voice.playSoundboardInCall(clip)}
                          >
                            <span>{clip.emoji ?? "🔊"}</span>
                            <span class="discord-sb-chip-label">{clip.label}</span>
                          </button>
                          <button
                            type="button"
                            class={`discord-soundboard-fav ${clip.favorite ? "active" : ""}`}
                            title="Favorite"
                            onClick={() => toggleFavoriteClip(clip.id)}
                          >
                            ★
                          </button>
                        </div>
                      )}
                    </For>
                  </div>
                </Show>
              </div>

              <div class="discord-vc-soundboard-add">
                <input
                  type="text"
                  class="discord-vc-soundboard-input"
                  placeholder="Sound name..."
                  value={clipName()}
                  onInput={(e) => setClipName(e.currentTarget.value)}
                />
                <label class="discord-vc-soundboard-upload">
                  + Add Sound
                  <input
                    type="file"
                    accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm"
                    onChange={handleAddSound}
                    style={{ display: "none" }}
                  />
                </label>
              </div>
              <Show when={uploadError()}>
                <div class="discord-vc-soundboard-err">{uploadError()}</div>
              </Show>
            </div>
          </div>
        </Show>
      </div>
      <Button
        size={props.size}
        variant="_error"
        onPress={() => voice.disconnect()}
        use:floating={{
          tooltip: {
            placement: "top",
            content: t`End call`,
          },
        }}
      >
        <Symbol>call_end</Symbol>
      </Button>
    </Actions>
  );
}

const Actions = styled("div", {
  base: {
    flexShrink: 0,
    gap: "var(--gap-md)",
    padding: "var(--gap-md)",
    zIndex: 2,

    display: "flex",
    width: "fit-content",
    justifyContent: "center",
    alignSelf: "center",

    borderRadius: "var(--borderRadius-full)",
    background: "var(--md-sys-color-surface-container-low)",
  },
});
