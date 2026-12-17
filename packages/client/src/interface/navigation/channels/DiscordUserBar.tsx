import { Show, createEffect, createSignal, onCleanup, onMount } from "solid-js";
import { Portal } from "solid-js/web";

import { API } from "@stoat/lib";

import { useClient } from "@revolt/client";
import { useInstance } from "@revolt/instance";
import { useModals } from "@revolt/modal";
import { useVoice } from "@revolt/rtc";
import { useState } from "@revolt/state";
import { Avatar, UserStatus } from "@revolt/ui";
import { Symbol } from "@revolt/ui/components/utils/Symbol";

import {
  NAME_EFFECTS,
  getCustomNameStyle,
  playSoundboardClip,
} from "../../../../components/app/interface/settings/user/DiscordExtras";
import { DiscordQuickOverlays } from "./DiscordQuickSwitcher";
import {
  SoundClip,
  loadSoundboardClips,
  readFileAsDataUrl,
  saveCustomSoundboardClips,
  subscribeSoundboard,
} from "../../../../components/app/interface/settings/user/customMediaStore";

const PRESENCES: {
  value: (API.DataEditUser["status"] & {})["presence"];
  label: string;
}[] = [
  { value: "Online", label: "Online" },
  { value: "Idle", label: "Idle" },
  { value: "Busy", label: "Do Not Disturb" },
  { value: "Invisible", label: "Invisible" },
];

/**
 * Discord-style bottom-left Voice Connected bar + User Profile/Controls bar + Profile Popover.
 */
export function DiscordUserBar() {
  const client = useClient();
  const instance = useInstance();
  const voice = useVoice();
  const appState = useState();
  const { openModal } = useModals();
  const [showSoundboard, setShowSoundboard] = createSignal(false);
  const [clips, setClips] = createSignal<SoundClip[]>(loadSoundboardClips());
  const [clipName, setClipName] = createSignal("");
  const [showProfile, setShowProfile] = createSignal(false);
  const [showStatusMenu, setShowStatusMenu] = createSignal(false);
  const [copiedId, setCopiedId] = createSignal(false);
  const [deviceMenu, setDeviceMenu] = createSignal<"input" | "output" | null>(null);
  const [audioDevices, setAudioDevices] = createSignal<MediaDeviceInfo[]>([]);
  const [showProfileEditor, setShowProfileEditor] = createSignal(false);
  const [nameEffect, setNameEffect] = createSignal(
    localStorage.getItem("stoat_nitro_name_effect") || "none",
  );
  const notifyStyleChanged = () =>
    window.dispatchEvent(new Event("hina-profile-style"));
  const activeNameStyle = () => {
    nameEffect();
    gradStart();
    gradEnd();
    return getCustomNameStyle();
  };
  const [ringStyle, setRingStyle] = createSignal(
    localStorage.getItem("hina_avatar_ring_style") || "blurple",
  );
  const [customBannerUrl, setCustomBannerUrl] = createSignal(
    localStorage.getItem("hina_custom_banner_url") || "",
  );
  const [accountBannerUrl, setAccountBannerUrl] = createSignal("");
  const [bannerPreset, setBannerPreset] = createSignal(
    localStorage.getItem("hina_banner_preset") || "",
  );

  createEffect(() => {
    const u = client()?.user;
    if (!u) return;
    u.fetchProfile()
      .then((p) => {
        if (p?.animatedBannerURL) setAccountBannerUrl(p.animatedBannerURL);
      })
      .catch(() => void 0);
  });

  const activeBannerBg = () => {
    const img = customBannerUrl() || accountBannerUrl();
    if (img) return `url('${img}') center/cover`;
    if (bannerPreset() === "custom") {
      return `linear-gradient(135deg, ${gradStart()}, ${gradEnd()})`;
    }
    return (
      BANNER_PRESETS.find((b) => b.id === bannerPreset())?.bg ??
      "linear-gradient(135deg, #5865f2, #1e1f22)"
    );
  };
  const [gradStart, setGradStart] = createSignal(
    localStorage.getItem("hina_grad_start") || "#5865f2",
  );
  const [gradEnd, setGradEnd] = createSignal(
    localStorage.getItem("hina_grad_end") || "#f47fff",
  );
  const [editDisplayName, setEditDisplayName] = createSignal("");
  const [profileStatusMsg, setProfileStatusMsg] = createSignal("");

  const BANNER_PRESETS = [
    { id: "aurora", label: "Aurora", bg: "linear-gradient(135deg, #5865f2, #00d2ff, #7c3aed)" },
    { id: "cyber", label: "Cyberpunk", bg: "linear-gradient(135deg, #ff0080, #7928ca, #00d2ff)" },
    { id: "crimson", label: "Crimson", bg: "linear-gradient(135deg, #da373c, #f0b232)" },
    { id: "ocean", label: "Oceanic", bg: "linear-gradient(135deg, #0077b6, #00b4d8, #90e0ef)" },
    { id: "sakura", label: "Sakura", bg: "linear-gradient(135deg, #ff758c, #ff7eb3)" },
    { id: "emerald", label: "Matrix", bg: "linear-gradient(135deg, #0f9b0f, #23a55a)" },
    { id: "gold", label: "Gold", bg: "linear-gradient(135deg, #f59e0b, #fde68a)" },
    { id: "custom", label: "Custom Gradient", bg: `linear-gradient(135deg, ${gradStart()}, ${gradEnd()})` },
  ];

  async function handleAvatarUpload(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    const u = client()?.user;
    if (!file || !u) return;
    setProfileStatusMsg("Uploading avatar...");
    try {
      const id = await client()!.uploadFile("avatars", file, instance.mediaUrl);
      await u.edit({ avatar: id });
      setProfileStatusMsg("Avatar updated!");
    } catch {
      setProfileStatusMsg("Avatar upload failed.");
    }
  }

  async function handleBannerUpload(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    const u = client()?.user;
    if (!file || !u) return;
    setProfileStatusMsg("Uploading banner...");
    try {
      const id = await client()!.uploadFile("backgrounds", file, instance.mediaUrl);
      await u.edit({ profile: { background: id } });
      const url = `${instance.mediaUrl}/backgrounds/${id}`;
      setCustomBannerUrl(url);
      localStorage.setItem("hina_custom_banner_url", url);
      setProfileStatusMsg("Banner updated!");
    } catch {
      setProfileStatusMsg("Banner upload failed.");
    }
  }

  async function saveDisplayName() {
    const u = client()?.user;
    const next = editDisplayName().trim();
    if (!u || !next) return;
    setProfileStatusMsg("Saving name...");
    try {
      await u.edit({ display_name: next });
      setProfileStatusMsg("Display name saved!");
    } catch {
      setProfileStatusMsg("Could not save display name.");
    }
  }

  async function toggleDeviceMenu(kind: "input" | "output") {
    if (deviceMenu() === kind) {
      setDeviceMenu(null);
      return;
    }
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      setAudioDevices(
        list.filter((d) =>
          kind === "input" ? d.kind === "audioinput" : d.kind === "audiooutput",
        ),
      );
    } catch {
      setAudioDevices([]);
    }
    setDeviceMenu(kind);
  }
  let dockRef: HTMLDivElement | undefined;
  let popoverRef: HTMLDivElement | undefined;

  async function handleAddDockSound(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const audioUrl = await readFileAsDataUrl(file);
    const label =
      clipName().trim() || file.name.replace(/\.[^.]+$/, "").slice(0, 20);
    const next: SoundClip[] = [
      ...clips(),
      { id: `custom-${Date.now()}`, label, audioUrl, custom: true },
    ];
    if (saveCustomSoundboardClips(next)) {
      setClips(next);
      setClipName("");
    }
    input.value = "";
  }

  const user = () => client()?.user;
  const inVoice = () => voice.state() === "CONNECTED";
  const channelName = () => voice.channel()?.name ?? "Voice Channel";
  const channelServerSubtext = () => {
    const ch = voice.channel();
    const srv = ch?.server?.name;
    return srv ? `${channelName()} / ${srv}` : channelName();
  };

  const [callSeconds, setCallSeconds] = createSignal(0);
  createEffect(() => {
    if (!inVoice()) {
      setCallSeconds(0);
      return;
    }
    const start = Date.now();
    const timer = setInterval(() => {
      setCallSeconds(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    onCleanup(() => clearInterval(timer));
  });

  const formattedCallDuration = () => {
    const s = callSeconds();
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    const pad = (n: number) => String(n).padStart(2, "0");
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${mins}:${pad(secs)}`;
  };

  const nitroNameClass = () => {
    const id = localStorage.getItem("stoat_nitro_name_effect") || "aurora";
    return NAME_EFFECTS.find((e) => e.id === id)?.className ?? "";
  };
  const nitroRingOn = () => localStorage.getItem("stoat_nitro_ring") !== "0";
  const connectedApps = () => {
    try {
      const raw = localStorage.getItem("hina_connected_apps");
      return raw ? (Object.entries(JSON.parse(raw) as Record<string, string>)) : [];
    } catch {
      return [] as [string, string][];
    }
  };

  function handleDocPointerDown(e: PointerEvent) {
    const t = e.target as Node;
    if (
      showProfile() &&
      !dockRef?.contains(t) &&
      !popoverRef?.contains(t)
    ) {
      setShowProfile(false);
    }
  }

  onMount(() => {
    document.addEventListener("pointerdown", handleDocPointerDown);
    const unsub = subscribeSoundboard(() => setClips(loadSoundboardClips()));
    onCleanup(() => {
      document.removeEventListener("pointerdown", handleDocPointerDown);
      unsub();
    });
  });

  return (
    <div class="discord-user-dock" ref={dockRef}>
      <DiscordQuickOverlays />
      <Show when={showProfile() && user()}>
        {(u) => (
          <Portal mount={document.getElementById("floating") ?? document.body}>
            <div class="discord-profile-popover" ref={popoverRef}>
              <div
                class="discord-profile-banner"
                style={{
                  cursor: "pointer",
                  background: activeBannerBg(),
                }}
                title="Customize Banner & Profile"
                onClick={() => {
                  setShowProfile(false);
                  setShowProfileEditor(true);
                }}
              />
              <div class="discord-profile-avatar-row">
                <div
                  class="discord-profile-avatar-shell"
                  style={{ cursor: "pointer" }}
                  title="Customize Profile & Avatar"
                  onClick={() => {
                    setShowProfile(false);
                    setShowProfileEditor(true);
                  }}
                >
                  <Avatar
                    size={68}
                    src={u().animatedAvatarURL ?? u().avatarURL}
                    fallback={u().username}
                    interactive={false}
                    holepunch="bottom-right"
                    overlay={
                      <UserStatus.Graphic
                        status={u().status?.presence ?? "Online"}
                      />
                    }
                  />
                </div>
                <Show when={u().status?.text}>
                  <button
                    type="button"
                    class="discord-profile-thought"
                    onClick={() => {
                      setShowProfile(false);
                      openModal({ type: "custom_status", client: client()! });
                    }}
                    title="Edit Custom Status"
                  >
                    {u().status?.text}
                  </button>
                </Show>
              </div>

              <div class="discord-profile-header">
                <button
                  type="button"
                  class={`discord-profile-display ${nitroNameClass()}`}
                  style={{
                    background: "transparent",
                    border: "none",
                    padding: 0,
                    "text-align": "left",
                    cursor: "pointer",
                    ...(activeNameStyle() ?? {}),
                  }}
                  title="Customize Display Name & Style"
                  onClick={() => {
                    setShowProfile(false);
                    setShowProfileEditor(true);
                  }}
                >
                  {u().displayName}
                </button>
                <div class="discord-profile-username">
                  @{u().username}
                  {u().pronouns ? ` • ${u().pronouns}` : ""}
                </div>
                <Show when={connectedApps().length > 0}>
                  <div
                    style={{
                      display: "flex",
                      gap: "4px",
                      "flex-wrap": "wrap",
                      "margin-top": "6px",
                    }}
                  >
                    {connectedApps().map(([app, handle]) => (
                      <span
                        style={{
                          padding: "2px 6px",
                          "border-radius": "4px",
                          background: "#18191c",
                          border: "1px solid #26272b",
                          color: "#dbdee1",
                          "font-size": "10px",
                          "font-weight": 600,
                        }}
                      >
                        {app}: {handle}
                      </span>
                    ))}
                  </div>
                </Show>
              </div>

              <div class="discord-profile-cards">
                <div class="discord-profile-card">
                  <button
                    type="button"
                    class="discord-profile-row"
                    onClick={() => {
                      setShowProfile(false);
                      openModal({
                        type: "settings",
                        config: "user",
                        context: { page: "profile" },
                      });
                    }}
                  >
                    <Symbol size={16} fill>
                      edit
                    </Symbol>
                    <span>Edit Profile</span>
                  </button>

                  <div class="discord-profile-divider" />

                  <button
                    type="button"
                    class="discord-profile-row"
                    onClick={() => setShowStatusMenu((v) => !v)}
                  >
                    <UserStatus
                      status={u().status?.presence ?? "Online"}
                      size="12px"
                    />
                    <span style={{ flex: 1 }}>
                      {PRESENCES.find((p) => p.value === u().status?.presence)
                        ?.label ?? "Online"}
                    </span>
                    <Symbol size={16}>
                      {showStatusMenu() ? "expand_more" : "chevron_right"}
                    </Symbol>
                  </button>

                  <Show when={showStatusMenu()}>
                    <div class="discord-profile-status-grid">
                      {PRESENCES.map((p) => (
                        <button
                          type="button"
                          class={`discord-profile-status-pill ${u().status?.presence === p.value ? "active" : ""}`}
                          onClick={() => {
                            u().edit({ status: { presence: p.value } });
                            setShowStatusMenu(false);
                          }}
                        >
                          <UserStatus status={p.value ?? "Online"} size="10px" />
                          <span>{p.label}</span>
                        </button>
                      ))}
                    </div>
                  </Show>
                </div>

                <div class="discord-profile-card">
                  <button
                    type="button"
                    class="discord-profile-row"
                    onClick={() => {
                      setShowProfile(false);
                      openModal({ type: "user_profile", user: u() });
                    }}
                  >
                    <Symbol size={16} fill>
                      workspace_premium
                    </Symbol>
                    <span style={{ flex: 1 }}>Badges</span>
                  </button>

                  <div class="discord-profile-divider" />

                  <button
                    type="button"
                    class="discord-profile-row"
                    onClick={() => {
                      setShowProfile(false);
                      openModal({
                        type: "settings",
                        config: "user",
                        context: { page: "voice" },
                      });
                    }}
                  >
                    <Symbol size={16} fill>
                      auto_awesome
                    </Symbol>
                    <span style={{ flex: 1 }}>Custom Media &amp; Audio</span>
                    <Symbol size={16}>chevron_right</Symbol>
                  </button>
                </div>

                <div class="discord-profile-card">
                  <button
                    type="button"
                    class="discord-profile-row"
                    onClick={() => {
                      setShowProfile(false);
                      openModal({ type: "settings", config: "user" });
                    }}
                  >
                    <Symbol size={16} fill>
                      manage_accounts
                    </Symbol>
                    <span style={{ flex: 1 }}>Account Settings</span>
                    <Symbol size={16}>chevron_right</Symbol>
                  </button>

                  <div class="discord-profile-divider" />

                  <button
                    type="button"
                    class="discord-profile-row"
                    onClick={() => {
                      navigator.clipboard
                        ?.writeText(u().id)
                        .catch(() => void 0);
                      setCopiedId(true);
                      setTimeout(() => setCopiedId(false), 1500);
                    }}
                  >
                    <Symbol size={16} fill>
                      content_copy
                    </Symbol>
                    <span>
                      {copiedId() ? "Copied User ID!" : "Copy User ID"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </Portal>
        )}
      </Show>

      <Show when={showProfileEditor() && user()}>
        {(u) => (
          <Portal mount={document.getElementById("floating") ?? document.body}>
            <div
              onClick={(e) => {
                if (e.target === e.currentTarget) setShowProfileEditor(false);
              }}
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0, 0, 0, 0.72)",
                "z-index": "9500",
                display: "flex",
                "align-items": "center",
                "justify-content": "center",
                padding: "16px",
              }}
            >
              <div
                role="dialog"
                style={{
                  width: "480px",
                  "max-width": "100%",
                  "max-height": "90vh",
                  "overflow-y": "auto",
                  background: "#0b0c0e",
                  border: "1px solid #1e1f22",
                  "border-radius": "10px",
                  "box-shadow": "0 16px 40px rgba(0, 0, 0, 0.85)",
                  color: "#f2f3f5",
                }}
              >
                <div
                  style={{
                    height: "120px",
                    background: activeBannerBg(),
                    position: "relative",
                    padding: "12px",
                    display: "flex",
                    "justify-content": "space-between",
                    "align-items": "flex-start",
                  }}
                >
                  <label
                    style={{
                      padding: "5px 10px",
                      "border-radius": "6px",
                      background: "rgba(0, 0, 0, 0.72)",
                      border: "1px solid rgba(255,255,255,0.18)",
                      color: "#f2f3f5",
                      "font-size": "11px",
                      "font-weight": 600,
                      cursor: "pointer",
                    }}
                  >
                    Upload Banner (GIF/PNG)
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleBannerUpload}
                      style={{ display: "none" }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowProfileEditor(false)}
                    style={{
                      width: "28px",
                      height: "28px",
                      "border-radius": "9999px",
                      border: "none",
                      background: "rgba(0, 0, 0, 0.65)",
                      color: "#f2f3f5",
                      cursor: "pointer",
                      display: "grid",
                      "place-items": "center",
                    }}
                  >
                    <Symbol size={16}>close</Symbol>
                  </button>
                </div>

                <div style={{ padding: "16px", display: "flex", "flex-direction": "column", gap: "14px" }}>
                  <div style={{ display: "flex", "align-items": "center", gap: "12px" }}>
                    <label style={{ cursor: "pointer", position: "relative" }} title="Click to upload new avatar">
                      <div
                        style={{
                          padding: ringStyle() === "off" ? "0" : "3px",
                          "border-radius": "9999px",
                          background:
                            ringStyle() === "rainbow"
                              ? "linear-gradient(135deg, #ff0080, #f59e0b, #23a55a, #5865f2)"
                              : ringStyle() === "cyber"
                                ? "linear-gradient(135deg, #00d2ff, #ff0080)"
                                : ringStyle() === "gold"
                                  ? "linear-gradient(135deg, #f59e0b, #fde68a)"
                                  : ringStyle() === "crimson"
                                    ? "linear-gradient(135deg, #da373c, #f0b232)"
                                    : ringStyle() === "off"
                                      ? "transparent"
                                      : "#5865f2",
                        }}
                      >
                        <Avatar
                          size={56}
                          src={u().animatedAvatarURL ?? u().avatarURL}
                          fallback={u().username}
                        />
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarUpload}
                        style={{ display: "none" }}
                      />
                    </label>
                    <div style={{ "min-width": 0, flex: 1 }}>
                      <div
                        class={
                          nameEffect() === "custom"
                            ? ""
                            : NAME_EFFECTS.find((e) => e.id === nameEffect())?.className ?? ""
                        }
                        style={{
                          "font-size": "18px",
                          "font-weight": 700,
                          ...(activeNameStyle() ?? {}),
                        }}
                      >
                        {u().displayName}
                      </div>
                      <div style={{ "font-size": "12px", color: "#949ba4" }}>
                        Click avatar to upload new pic · @{u().username}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "8px" }}>
                    <input
                      type="text"
                      placeholder={u().displayName}
                      value={editDisplayName()}
                      onInput={(e) => setEditDisplayName(e.currentTarget.value)}
                      style={{
                        flex: 1,
                        padding: "7px 10px",
                        "border-radius": "6px",
                        border: "1px solid #1e1f22",
                        background: "#050506",
                        color: "#f2f3f5",
                        "font-size": "13px",
                        outline: "none",
                      }}
                    />
                    <button
                      type="button"
                      onClick={saveDisplayName}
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
                      Save Name
                    </button>
                  </div>

                  <div>
                    <div style={{ "font-size": "11px", "font-weight": 700, "text-transform": "uppercase", color: "#949ba4", "margin-bottom": "6px" }}>
                      Animated Name Style &amp; Presets
                    </div>
                    <div style={{ display: "flex", gap: "6px", "flex-wrap": "wrap" }}>
                      {NAME_EFFECTS.map((fx) => (
                        <button
                          type="button"
                          onClick={() => {
                            setNameEffect(fx.id);
                            localStorage.setItem("stoat_nitro_name_effect", fx.id);
                            notifyStyleChanged();
                          }}
                          style={{
                            padding: "5px 10px",
                            "border-radius": "6px",
                            border: nameEffect() === fx.id ? "1px solid #5865f2" : "1px solid #1e1f22",
                            background: nameEffect() === fx.id ? "#1c1d22" : "#111215",
                            color: "#f2f3f5",
                            "font-size": "12px",
                            "font-weight": 600,
                            cursor: "pointer",
                          }}
                        >
                          <span class={fx.className}>{fx.label}</span>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setNameEffect("custom");
                          localStorage.setItem("stoat_nitro_name_effect", "custom");
                          notifyStyleChanged();
                        }}
                        style={{
                          padding: "5px 10px",
                          "border-radius": "6px",
                          border: nameEffect() === "custom" ? "1px solid #5865f2" : "1px solid #1e1f22",
                          background: nameEffect() === "custom" ? "#1c1d22" : "#111215",
                          color: "#f2f3f5",
                          "font-size": "12px",
                          "font-weight": 600,
                          cursor: "pointer",
                        }}
                      >
                        Custom Gradient
                      </button>
                    </div>
                  </div>

                  <div>
                    <div style={{ "font-size": "11px", "font-weight": 700, "text-transform": "uppercase", color: "#949ba4", "margin-bottom": "6px" }}>
                      Color Gradient Picker (Name &amp; Banner)
                    </div>
                    <div style={{ display: "flex", "align-items": "center", gap: "12px", "flex-wrap": "wrap" }}>
                      <label style={{ display: "inline-flex", "align-items": "center", gap: "6px", "font-size": "12px", color: "#dbdee1" }}>
                        <span>Start</span>
                        <input
                          type="color"
                          value={gradStart()}
                          onInput={(e) => {
                            setGradStart(e.currentTarget.value);
                            localStorage.setItem("hina_grad_start", e.currentTarget.value);
                            setNameEffect("custom");
                            setBannerPreset("custom");
                            localStorage.setItem("stoat_nitro_name_effect", "custom");
                            localStorage.setItem("hina_banner_preset", "custom");
                            notifyStyleChanged();
                          }}
                          style={{ width: "32px", height: "26px", border: "none", background: "transparent", cursor: "pointer" }}
                        />
                      </label>
                      <label style={{ display: "inline-flex", "align-items": "center", gap: "6px", "font-size": "12px", color: "#dbdee1" }}>
                        <span>End</span>
                        <input
                          type="color"
                          value={gradEnd()}
                          onInput={(e) => {
                            setGradEnd(e.currentTarget.value);
                            localStorage.setItem("hina_grad_end", e.currentTarget.value);
                            setNameEffect("custom");
                            setBannerPreset("custom");
                            localStorage.setItem("stoat_nitro_name_effect", "custom");
                            localStorage.setItem("hina_banner_preset", "custom");
                            notifyStyleChanged();
                          }}
                          style={{ width: "32px", height: "26px", border: "none", background: "transparent", cursor: "pointer" }}
                        />
                      </label>
                      <div
                        style={{
                          flex: 1,
                          height: "20px",
                          "border-radius": "6px",
                          background: `linear-gradient(90deg, ${gradStart()}, ${gradEnd()})`,
                          border: "1px solid #1e1f22",
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div style={{ "font-size": "11px", "font-weight": 700, "text-transform": "uppercase", color: "#949ba4", "margin-bottom": "6px" }}>
                      Banner Presets &amp; Animated Banner URL
                    </div>
                    <div style={{ display: "flex", gap: "6px", "flex-wrap": "wrap", "margin-bottom": "8px" }}>
                      <Show when={accountBannerUrl()}>
                        <button
                          type="button"
                          onClick={() => {
                            setBannerPreset("");
                            setCustomBannerUrl("");
                            localStorage.removeItem("hina_banner_preset");
                            localStorage.removeItem("hina_custom_banner_url");
                          }}
                          style={{
                            padding: "5px 10px",
                            "border-radius": "6px",
                            border: !bannerPreset() && !customBannerUrl() ? "1px solid #5865f2" : "1px solid #1e1f22",
                            background: "#111215",
                            color: "#f2f3f5",
                            "font-size": "11px",
                            "font-weight": 700,
                            cursor: "pointer",
                          }}
                        >
                          My Account Banner
                        </button>
                      </Show>
                      {BANNER_PRESETS.map((bp) => (
                        <button
                          type="button"
                          onClick={() => {
                            setBannerPreset(bp.id);
                            setCustomBannerUrl("");
                            localStorage.setItem("hina_banner_preset", bp.id);
                            localStorage.removeItem("hina_custom_banner_url");
                          }}
                          style={{
                            padding: "5px 10px",
                            "border-radius": "6px",
                            border: bannerPreset() === bp.id && !customBannerUrl() ? "1px solid #5865f2" : "1px solid #1e1f22",
                            background: bp.bg,
                            color: "#ffffff",
                            "font-size": "11px",
                            "font-weight": 700,
                            cursor: "pointer",
                            "text-shadow": "0 1px 2px rgba(0,0,0,0.7)",
                          }}
                        >
                          {bp.label}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      placeholder="Or paste animated GIF / WebP / PNG banner URL..."
                      value={customBannerUrl()}
                      onInput={(e) => {
                        const val = e.currentTarget.value;
                        setCustomBannerUrl(val);
                        localStorage.setItem("hina_custom_banner_url", val);
                      }}
                      style={{
                        width: "100%",
                        padding: "7px 10px",
                        "border-radius": "6px",
                        border: "1px solid #1e1f22",
                        background: "#050506",
                        color: "#f2f3f5",
                        "font-size": "12px",
                        outline: "none",
                      }}
                    />
                  </div>

                  <div>
                    <div style={{ "font-size": "11px", "font-weight": 700, "text-transform": "uppercase", color: "#949ba4", "margin-bottom": "6px" }}>
                      Animated Avatar Ring Preset
                    </div>
                    <div style={{ display: "flex", gap: "6px", "flex-wrap": "wrap" }}>
                      {[
                        { id: "off", label: "Off" },
                        { id: "blurple", label: "Blurple" },
                        { id: "rainbow", label: "Rainbow Prism" },
                        { id: "cyber", label: "Cyber Neon" },
                        { id: "crimson", label: "Crimson" },
                        { id: "gold", label: "Gold" },
                      ].map((r) => (
                        <button
                          type="button"
                          onClick={() => {
                            setRingStyle(r.id);
                            localStorage.setItem("hina_avatar_ring_style", r.id);
                            localStorage.setItem("stoat_nitro_ring", r.id === "off" ? "0" : "1");
                          }}
                          style={{
                            padding: "5px 10px",
                            "border-radius": "6px",
                            border: ringStyle() === r.id ? "1px solid #5865f2" : "1px solid #1e1f22",
                            background: ringStyle() === r.id ? "#1c1d22" : "#111215",
                            color: "#f2f3f5",
                            "font-size": "11px",
                            "font-weight": 600,
                            cursor: "pointer",
                          }}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <Show when={profileStatusMsg()}>
                    <div style={{ "font-size": "12px", color: "#23a55a", "font-weight": 600 }}>
                      {profileStatusMsg()}
                    </div>
                  </Show>
                </div>
              </div>
            </div>
          </Portal>
        )}
      </Show>

      <Show when={inVoice()}>
        <div class="discord-voice-panel">
          <div class="discord-voice-header">
            <div class="discord-voice-status">
              <Symbol size={16} fill style={{ color: "#23a55a", "flex-shrink": 0 }}>
                signal_cellular_alt
              </Symbol>
              <div class="discord-voice-meta">
                <span class="discord-voice-title">
                  Voice Connected · {formattedCallDuration()}
                </span>
                <span class="discord-voice-channel">{channelServerSubtext()}</span>
              </div>
            </div>
            <div style={{ display: "flex", "align-items": "center", gap: "2px" }}>
              <button
                type="button"
                class="discord-dock-btn"
                title={
                  appState.voice.noiseSupression === "disabled"
                    ? "Noise Suppression: Off (Click to enable RNNoise)"
                    : "Noise Suppression: Enhanced (RNNoise) (Click to toggle)"
                }
                style={{
                  color:
                    appState.voice.noiseSupression === "disabled"
                      ? "#949ba4"
                      : "#23a55a",
                }}
                onClick={() => {
                  appState.voice.noiseSupression =
                    appState.voice.noiseSupression === "disabled"
                      ? "enhanced"
                      : "disabled";
                }}
              >
                <Symbol size={17}>graphic_eq</Symbol>
              </button>
              <button
                type="button"
                class="discord-dock-btn danger"
                title="Disconnect"
                onClick={() => voice.disconnect()}
              >
                <Symbol size={18} fill>
                  call_end
                </Symbol>
              </button>
            </div>
          </div>

          <div class="discord-voice-actions">
            <button
              type="button"
              class={`discord-voice-action-btn ${voice.video() ? "active" : ""}`}
              title={voice.video() ? "Turn Off Camera" : "Turn On Camera"}
              onClick={() => voice.toggleCamera()}
            >
              <Symbol size={16} fill>
                {voice.video() ? "videocam" : "videocam_off"}
              </Symbol>
            </button>
            <button
              type="button"
              class={`discord-voice-action-btn ${voice.screenshare() ? "active" : ""}`}
              title="Share Your Screen"
              onClick={() => voice.toggleScreenshare()}
            >
              <Symbol size={16} fill>
                {voice.screenshare() ? "stop_screen_share" : "screen_share"}
              </Symbol>
            </button>
            <button
              type="button"
              class={`discord-voice-action-btn ${showSoundboard() ? "active" : ""}`}
              title="Soundboard"
              onClick={() => setShowSoundboard((v) => !v)}
            >
              <Symbol size={16} fill>
                music_note
              </Symbol>
            </button>
          </div>

          <Show when={showSoundboard()}>
            <div class="discord-soundboard-popover">
              {clips().map((clip) => (
                <button
                  type="button"
                  class="discord-soundboard-chip"
                  onClick={() => voice.playSoundboardInCall(clip)}
                >
                  {clip.label}
                </button>
              ))}
              <div class="discord-dock-soundboard-add">
                <input
                  type="text"
                  class="discord-vc-soundboard-input"
                  placeholder="Name..."
                  value={clipName()}
                  onInput={(e) => setClipName(e.currentTarget.value)}
                />
                <label class="discord-vc-soundboard-upload">
                  + Add
                  <input
                    type="file"
                    accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm"
                    onChange={handleAddDockSound}
                    style={{ display: "none" }}
                  />
                </label>
              </div>
            </div>
          </Show>
        </div>
      </Show>

      <Show when={user()}>
        {(u) => (
          <div class="discord-user-bar">
            <button
              type="button"
              class="discord-user-identity"
              onClick={() => setShowProfile((v) => !v)}
              title="Open Profile Card"
            >
              <div class="discord-user-avatar-wrap">
                <Avatar
                  size={32}
                  src={u().avatarURL}
                  fallback={u().username}
                  interactive={false}
                />
                <span class="discord-user-status-dot">
                  <UserStatus status={u().status?.presence ?? "Online"} size="10px" />
                </span>
              </div>
              <div class="discord-user-names">
                <span class="discord-user-display" style={activeNameStyle()}>
                  {u().displayName}
                </span>
                <span class="discord-user-sub">
                  {u().status?.text || u().status?.presence || "Online"}
                </span>
              </div>
            </button>

            <div class="discord-user-controls" style={{ position: "relative", gap: "1px", "flex-shrink": 0 }}>
              <Show when={deviceMenu()}>
                {(kind) => (
                  <div
                    style={{
                      position: "absolute",
                      bottom: "44px",
                      right: "0",
                      width: "220px",
                      background: "#0b0c0e",
                      border: "1px solid #1e1f22",
                      "border-radius": "8px",
                      padding: "6px",
                      "box-shadow": "0 8px 24px rgba(0, 0, 0, 0.75)",
                      "z-index": "60",
                      display: "flex",
                      "flex-direction": "column",
                      gap: "2px",
                    }}
                  >
                    <div
                      style={{
                        "font-size": "11px",
                        "font-weight": 700,
                        "text-transform": "uppercase",
                        color: "#949ba4",
                        padding: "4px 6px",
                      }}
                    >
                      {kind() === "input" ? "Input Device" : "Output Device"}
                    </div>
                    {audioDevices().map((dev) => (
                      <button
                        type="button"
                        onClick={() => {
                          if (kind() === "input") {
                            appState.voice.preferredAudioInputDevice = dev.deviceId;
                          } else {
                            appState.voice.preferredAudioOutputDevice = dev.deviceId;
                          }
                          setDeviceMenu(null);
                        }}
                        style={{
                          padding: "6px 8px",
                          "border-radius": "4px",
                          border: "none",
                          background: "transparent",
                          color: "#dbdee1",
                          "font-size": "12px",
                          "text-align": "left",
                          cursor: "pointer",
                          overflow: "hidden",
                          "text-overflow": "ellipsis",
                          "white-space": "nowrap",
                        }}
                      >
                        {dev.label || `${kind() === "input" ? "Microphone" : "Speaker"} (${dev.deviceId.slice(0, 6)})`}
                      </button>
                    ))}
                    <div style={{ height: "1px", background: "#1e1f22", margin: "4px 2px" }} />
                    <button
                      type="button"
                      onClick={() => {
                        setDeviceMenu(null);
                        openModal({
                          type: "settings",
                          config: "user",
                          context: { page: "voice" },
                        });
                      }}
                      style={{
                        padding: "6px 8px",
                        "border-radius": "4px",
                        border: "none",
                        background: "transparent",
                        color: "#949cf7",
                        "font-size": "12px",
                        "font-weight": 600,
                        "text-align": "left",
                        cursor: "pointer",
                      }}
                    >
                      Voice Settings
                    </button>
                  </div>
                )}
              </Show>
              <button
                type="button"
                class={`discord-dock-btn ${!voice.microphone() ? "muted" : ""}`}
                title={voice.microphone() ? "Mute" : "Unmute"}
                onClick={() => voice.toggleMute()}
              >
                <Symbol size={18} fill>
                  {voice.microphone() ? "mic" : "mic_off"}
                </Symbol>
              </button>
              <button
                type="button"
                class="discord-dock-btn"
                title="Input Options"
                style={{ width: "13px", padding: "0", "min-width": "13px" }}
                onClick={() => toggleDeviceMenu("input")}
              >
                <Symbol size={13}>keyboard_arrow_up</Symbol>
              </button>
              <button
                type="button"
                class={`discord-dock-btn ${voice.deafen() ? "muted" : ""}`}
                title={voice.deafen() ? "Undeafen" : "Deafen"}
                onClick={() => voice.toggleDeafen()}
              >
                <Symbol size={18} fill>
                  {voice.deafen() ? "headset_off" : "headset"}
                </Symbol>
              </button>
              <button
                type="button"
                class="discord-dock-btn"
                title="Output Options"
                style={{ width: "13px", padding: "0", "min-width": "13px" }}
                onClick={() => toggleDeviceMenu("output")}
              >
                <Symbol size={13}>keyboard_arrow_up</Symbol>
              </button>
              <button
                type="button"
                class="discord-dock-btn"
                title="User Settings"
                onClick={() => openModal({ type: "settings", config: "user" })}
              >
                <Symbol size={18} fill>
                  settings
                </Symbol>
              </button>
            </div>
          </div>
        )}
      </Show>
    </div>
  );
}
