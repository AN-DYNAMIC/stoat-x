import {
  Accessor,
  batch,
  createContext,
  createEffect,
  createSignal,
  ErrorBoundary,
  JSX,
  on,
  Setter,
  useContext,
} from "solid-js";
import {
  RoomContext,
  TrackReferenceOrPlaceholder,
  useTracks,
} from "solid-livekit-components";

import { Channel } from "@stoat/lib";
import {
  LocalAudioTrack,
  LocalTrackPublication,
  Room,
  ScreenShareCaptureOptions,
  ScreenSharePresets,
  Track,
  VideoEncoding,
  VideoPresets,
  VideoQuality,
} from "livekit-client";

import { SoundController, useSound } from "@revolt/client";
import {
  SoundClip,
  loadSoundboardClips,
  loadSoundboardSettings,
  playClipOrAudio,
} from "../app/interface/settings/user/customMediaStore";
import { useInstance } from "@revolt/instance";
import { ModalController, useModals } from "@revolt/modal";
import { useState } from "@revolt/state";
import {
  NoiseSuppresionState,
  ScreenShareQualityName,
  Voice as VoiceSettings,
} from "@revolt/state/stores/Voice";
import { VoiceCallCardContext } from "@revolt/ui/components/features/voice/callCard/VoiceCallCard";

import { Device, useDevice } from "@revolt/common";
import { InRoom } from "./components/InRoom";
import { RoomAudioManager } from "./components/RoomAudioManager";
import { VoiceKeybinds } from "./components/VoiceKeybinds";
import { VoiceProcessor } from "./VoiceProcessor";

type State =
  | "READY"
  | "DISCONNECTED"
  | "CONNECTING"
  | "CONNECTED"
  | "RECONNECTING";

export type VoiceLayout = "fullscreen" | "expanded" | "collapsed" | undefined;

type ScreenShareQuality = Required<
  Pick<ScreenShareCaptureOptions, "contentHint" | "resolution">
> & {
  name: ScreenShareQualityName;
  fullName: string;
  encoding: VideoEncoding;
};

/**
 * Voice call state and controls
 */
export class Voice {
  #settings: VoiceSettings;

  channel: Accessor<Channel | undefined>;
  #setChannel: Setter<Channel | undefined>;

  room: Accessor<Room | undefined>;
  #setRoom: Setter<Room | undefined>;

  vidTracks: Accessor<TrackReferenceOrPlaceholder[]>;

  state: Accessor<State>;
  #setState: Setter<State>;

  deafen: Accessor<boolean>;
  microphone: Accessor<boolean>;

  video: Accessor<boolean>;
  #setVideo: Setter<boolean>;

  screenshare: Accessor<boolean>;
  #setScreenshare: Setter<boolean>;

  layout: Accessor<VoiceLayout>;
  #setLayout: Setter<VoiceLayout>;

  focusId: Accessor<string | undefined>;
  #setFocus: Setter<string | undefined>;

  showBar: Accessor<boolean>;
  #setShowBar: Setter<boolean>;

  /**
   * Push to talk is held, or was let go less than the release delay ago
   */
  pushToTalkActive: Accessor<boolean>;
  #setPushToTalkActive: Setter<boolean>;
  #pushToTalkTimer?: ReturnType<typeof setTimeout>;

  /**
   * Push to mute is held, only does anything in voice activity
   */
  pushToMuteActive: Accessor<boolean>;
  #setPushToMuteActive: Setter<boolean>;

  // queue mic changes so a quick press and release can't overlap
  #micSync: Promise<void> = Promise.resolve();

  private sound: SoundController;
  private device: Device;

  private openModal;
  private config;
  private limits;
  private screenShareTracks: Set<string>;
  private voiceProcessor?: VoiceProcessor;

  constructor(
    voiceSettings: VoiceSettings,
    modals: ModalController,
    sound: SoundController,
    device: Device,
  ) {
    this.#settings = voiceSettings;
    this.sound = sound;
    this.device = device;

    const [channel, setChannel] = createSignal<Channel>();
    this.channel = channel;
    this.#setChannel = setChannel;

    const [room, setRoom] = createSignal<Room>();
    this.room = room;
    this.#setRoom = setRoom;

    this.vidTracks = () => [];

    const [state, setState] = createSignal<State>("READY");
    this.state = state;
    this.#setState = setState;

    this.deafen = () => voiceSettings.deafen;
    this.microphone = () => voiceSettings.micOn && !voiceSettings.deafen;

    const [video, setVideo] = createSignal(false);
    this.video = video;
    this.#setVideo = setVideo;

    const [screenshare, setScreenshare] = createSignal(false);
    this.screenshare = screenshare;
    this.#setScreenshare = setScreenshare;

    const [layout, setLayout] = createSignal<VoiceLayout>();
    this.layout = layout;
    this.#setLayout = setLayout;

    const [focus, setFocus] = createSignal<string>();
    this.focusId = focus;
    this.#setFocus = setFocus;

    const [showBar, setShowBar] = createSignal(true);
    this.showBar = showBar;
    this.#setShowBar = setShowBar;

    const [pushToTalkActive, setPushToTalkActive] = createSignal(false);
    this.pushToTalkActive = pushToTalkActive;
    this.#setPushToTalkActive = setPushToTalkActive;

    const [pushToMuteActive, setPushToMuteActive] = createSignal(false);
    this.pushToMuteActive = pushToMuteActive;
    this.#setPushToMuteActive = setPushToMuteActive;

    const inst = useInstance();
    this.config = inst.config;
    this.limits = inst.limits;
    this.openModal = modals.openModal;

    this.screenShareTracks = new Set();

    // Setup settings listeners
    this.settingsListeners();
  }

  // Dynamically set echo cancellation and gain control when the settings are changed
  // These functions are needed to maintain reactivity. Don't ask me why but if you make them not functions it breaks.
  private settingsListeners() {
    const getSettings = () => this.#settings;

    const setEchoCancellation = (echoCancellation: boolean) => {
      const track = this.getMicrophoneTrack()?.audioTrack;
      if (track) {
        track.constraints.echoCancellation = echoCancellation;
      }
    };

    const setAutoGainControl = (autoGainControl: boolean) => {
      const track = this.getMicrophoneTrack()?.audioTrack;
      if (track) {
        track.constraints.autoGainControl = autoGainControl;
      }
    };

    const setNoiseSuppression = (noiseSuppression: NoiseSuppresionState) => {
      const track = this.getMicrophoneTrack()?.audioTrack;
      if (track) {
        if (noiseSuppression === "browser") {
          track.constraints.noiseSuppression = true;
          //@ts-expect-error voiceIsolation is not yet standard, but it supported by livekit and most chromium based browsers, including electron.
          track.constraints.voiceIsolation = true;
        } else {
          track.constraints.noiseSuppression = false;
          //@ts-expect-error voiceIsolation is not yet standard, but it supported by livekit and most chromium based browsers, including electron.
          track.constraints.voiceIsolation = false;
        }
      }
    };

    const restartTrack = () => {
      const track = this.getMicrophoneTrack()?.audioTrack;
      if (track) {
        track.restartTrack();
      }
    };

    createEffect(() => {
      setEchoCancellation(getSettings().echoCancellation ?? true);
      setAutoGainControl(getSettings().autoGainControl ?? true);
      setNoiseSuppression(getSettings().noiseSupression ?? "browser");
      restartTrack();
    });

    // switching input mode mid call
    createEffect(
      on(
        () => getSettings().inputMode,
        () => this.syncMicrophone(),
        { defer: true },
      ),
    );
  }

  async connect(channel: Channel, auth?: { url: string; token: string }) {
    this.disconnect();

    this.device.setWakeLocked();

    const room = new Room({
      audioCaptureDefaults: {
        deviceId: this.#settings.preferredAudioInputDevice,
        echoCancellation: this.#settings.echoCancellation,
        noiseSuppression: this.#settings.noiseSupression === "browser",
        autoGainControl: this.#settings.autoGainControl,
        voiceIsolation: this.#settings.noiseSupression === "browser",
      },
      audioOutput: {
        deviceId: this.#settings.preferredAudioOutputDevice,
      },
      videoCaptureDefaults: {
        // TODO: Support higher resolutions based on limits
        resolution: VideoPresets.h720.resolution,
        deviceId: this.#settings.preferredVideoDevice,
      },
      publishDefaults: {
        videoEncoding: VideoPresets.h720.encoding,
        screenShareEncoding:
          this.getEnabledScreenShareQualities()[
            this.#settings.screenShareQuality || "low"
          ]?.encoding ?? ScreenSharePresets.h1080fps30.encoding,
      },
    });

    this.vidTracks = useTracks(
      [
        { source: Track.Source.Camera, withPlaceholder: true },
        { source: Track.Source.ScreenShare, withPlaceholder: false },
      ],
      // use the new room instead of the old room
      { room: () => room, onlySubscribed: false },
    );

    batch(() => {
      this.#setRoom(room);
      this.#setChannel(channel);
      this.#setState("CONNECTING");
      this.#setVideo(false);
      this.#setScreenshare(false);
    });

    room.addListener("connected", () => {
      this.#setState("CONNECTED");
      void room.startAudio?.()?.catch?.(() => {});
      // through the mic queue, so muting while the mic is still starting sticks
      this.syncMicrophone();
      for (const p of room.remoteParticipants.values()) {
        const screenShareTrack = p.getTrackPublication(
          Track.Source.ScreenShare,
        );
        if (screenShareTrack) {
          this.screenShareTracks.add(screenShareTrack.trackSid);
        }
      }
      this.sound.playSound("userJoinVoice");
    });

    room.addListener("disconnected", () => this.#setState("DISCONNECTED"));

    room.addListener("localTrackPublished", (pub) => {
      if (pub.audioTrack && pub.audioTrack.source === Track.Source.Microphone) {
        if (!pub.audioTrack.getProcessor()) {
          pub.audioTrack?.setProcessor(
            (this.voiceProcessor = new VoiceProcessor(this.#settings)),
          );
        }
      }
    });

    room.addListener("participantConnected", () => {
      this.sound.playSound("userJoinVoice");
    });

    room.addListener("participantDisconnected", () => {
      this.sound.playSound("userLeaveVoice");
    });

    room.addListener("trackPublished", (pub) => {
      if (pub.source === Track.Source.ScreenShare) {
        pub.once("subscribed", (track) => {
          // Play the sound once playback starts, which might be quite a bit after subscription
          // as it starts paused for the screen share settings modal.
          track.once("videoPlaybackStarted", () => {
            this.sound.playSound("streamStart");
            if (track.sid) {
              this.screenShareTracks.add(track.sid);
            }
          });
        });
      }
    });

    room.addListener("trackUnpublished", (unpub) => {
      if (this.screenShareTracks.has(unpub.trackSid)) {
        this.sound.playSound("streamEnd");
        this.screenShareTracks.delete(unpub.trackSid);
      }
    });

    // Another connect() or disconnect() may run while this one is waiting,
    // e.g. when quickly switching channels. Stop as soon as this room is no
    // longer the current one, so it can't stay connected in the background.
    const isCurrent = () => this.room() === room;

    // Gather latency
    const selected = await Promise.any(
      this.config.features.livekit.nodes.map(async (node) => {
        return fetch(node.public_url.replace("wss", "https")).then(() => {
          return node.name;
        });
      }),
    );
    if (!isCurrent()) return;

    if (!auth) {
      auth = await channel.joinCall(selected);
      if (!isCurrent()) return;
    }

    try {
      await room.connect(auth.url, auth.token, {
        autoSubscribe: false,
      });
      if (isCurrent()) {
        const { entranceSoundId } = loadSoundboardSettings();
        if (entranceSoundId) {
          const clip = loadSoundboardClips().find(
            (c) => c.id === entranceSoundId,
          );
          if (clip) void this.playSoundboardInCall(clip);
        }
      }
    } catch (err) {
      console.error("[rtc] voice connect error:", (err as Error)?.stack ?? err);
      if (isCurrent()) {
        this.#setState("DISCONNECTED");
        throw err;
      }
    } finally {
      // disconnect() may have been called while connecting
      if (!isCurrent()) void room.disconnect();
    }
  }

  disconnect() {
    this.device.releaseWakeLock();
    clearTimeout(this.#pushToTalkTimer);
    this.#setPushToTalkActive(false);
    this.#setPushToMuteActive(false);
    try {
      const room = this.room();
      if (!room) return;

      room.removeAllListeners();
      room.disconnect();

      batch(() => {
        this.#setState("READY");
        this.#setRoom();
        this.#setChannel();
        this.#setLayout();
        this.vidTracks = () => [];
      });

      this.screenShareTracks = new Set();
      this.#soundboardTrack?.stop();
      this.#soundboardTrack = undefined;

      this.sound.playSound("userLeaveVoice");
    } catch (e) {
      this.onErr(e);
    }
  }

  async toggleDeafen(fromMute?: boolean) {
    this.#settings.deafen = !this.#settings.deafen;
    if (fromMute) this.#settings.micOn = true;
    this.sound.playSound(this.#settings.deafen ? "deafen" : "undeafen");
    if (this.room()) {
      await this.syncMicrophone();
    }
  }

  async toggleMute() {
    if (this.#settings.deafen) {
      return this.toggleDeafen(true);
    }

    // flip the saved state and let the mic queue catch up, so a toggle right
    // after letting go of a key can't read a mic that's still changing
    this.#settings.micOn = !this.#settings.micOn;
    this.sound.playSound(this.#settings.micOn ? "unmute" : "mute");
    if (this.room()) {
      await this.syncMicrophone();
    }
  }

  /**
   * Whether push to talk is the input mode
   */
  pushToTalk() {
    return this.#settings.inputMode === "push_to_talk";
  }

  /**
   * Whether the held keys currently allow sending audio
   */
  private keysAllowMic() {
    return this.pushToTalk()
      ? this.pushToTalkActive()
      : !this.pushToMuteActive();
  }

  /**
   * Whether we're actually sending mic audio right now
   */
  transmitting() {
    return this.microphone() && this.keysAllowMic();
  }

  /**
   * Push to talk key went down or up. Doesn't care where the key came from,
   * so a desktop global shortcut can call this the same way.
   * @param held Whether it's held
   */
  setPushToTalk(held: boolean) {
    clearTimeout(this.#pushToTalkTimer);

    if (held) {
      if (!this.pushToTalk()) return;
      this.#setPushToTalkActive(true);
      this.syncMicrophone();
    } else if (this.pushToTalkActive()) {
      // short delay so the end of what you said doesn't get cut off
      this.#pushToTalkTimer = setTimeout(() => {
        this.#setPushToTalkActive(false);
        this.syncMicrophone();
      }, this.#settings.pushToTalkReleaseDelay ?? 200);
    }
  }

  /**
   * Push to mute key went down or up, only does anything in voice activity
   * @param held Whether it's held
   */
  setPushToMute(held: boolean) {
    if (held && this.pushToTalk()) return;
    if (this.pushToMuteActive() === held) return;

    this.#setPushToMuteActive(held);
    this.syncMicrophone();
  }

  /**
   * Turn the mic on or off to match mute, deafen and the held keys,
   * without touching the saved mic state
   */
  private syncMicrophone() {
    return (this.#micSync = this.#micSync
      .then(async () => {
        const room = this.room();
        if (!room || this.state() !== "CONNECTED" || !this.speakingPermission)
          return;

        const enabled =
          this.#settings.micOn && !this.#settings.deafen && this.keysAllowMic();

        if (room.localParticipant.isMicrophoneEnabled !== enabled) {
          try {
            await room.localParticipant.setMicrophoneEnabled(enabled);
          } catch (e) {
            if (
              enabled &&
              e instanceof Error &&
              (e.name === "OverconstrainedError" || e.name === "NotFoundError")
            ) {
              try {
                await room.localParticipant.setMicrophoneEnabled(true, {
                  echoCancellation: true,
                  noiseSuppression: true,
                  autoGainControl: true,
                });
                return;
              } catch {
                this.#settings.micOn = false;
              }
            } else if (enabled) {
              this.#settings.micOn = false;
            }
            throw e;
          }
        }
      })
      .catch((e) => this.onErr(e)));
  }

  async toggleCamera() {
    try {
      const room = this.room();
      if (!room) throw "invalid state";
      await room.localParticipant.setCameraEnabled(
        !room.localParticipant.isCameraEnabled,
      );

      this.#setVideo(room.localParticipant.isCameraEnabled);
    } catch (e) {
      this.onErr(e);
    }
  }

  /**
   * Get the enabled screen share qualities. "low" will always be enabled.
   * Each screen share quality is checked against the limit if the limit is available on the client.
   *
   * TODO: Translate the fullNames here, I can't figure out how to do it.
   *
   * @param name The name of the screen share quality to get
   * @returns A partial record of ScreenShareQualityName to ScreenShareQuality. Will always contain "low" quality.
   */
  getEnabledScreenShareQualities(): Partial<
    Record<ScreenShareQualityName, ScreenShareQuality>
  > {
    // Always enable low
    const qualities: Partial<
      Record<ScreenShareQualityName, ScreenShareQuality>
    > = {
      low: {
        name: "low",
        resolution: ScreenSharePresets.h720fps30.resolution,
        fullName: `720p 30FPS`,
        contentHint: "motion",
        encoding: ScreenSharePresets.h720fps30.encoding,
      },
    };

    // Always unlock high-FPS & 4K presets for custom self-hosted rooms
    qualities.high = {
      name: "high",
      resolution: ScreenSharePresets.h1080fps30.resolution,
      fullName: `1080p 30FPS`,
      contentHint: "motion",
      encoding: ScreenSharePresets.h1080fps30.encoding,
    };
    const fpsOverride =
      typeof localStorage !== "undefined"
        ? Number(localStorage.getItem("hina_screen_fps")) || 0
        : 0;
    const fps = (def: number) => (fpsOverride > 0 ? fpsOverride : def);

    qualities.ultra = {
      name: "ultra",
      resolution: { width: 1920, height: 1080, frameRate: fps(60) },
      fullName: `1080p ${fps(60)}FPS`,
      contentHint: "motion",
      encoding: { maxBitrate: 6_000_000, maxFramerate: fps(60) },
    };
    qualities.qhd = {
      name: "qhd",
      resolution: { width: 2560, height: 1440, frameRate: fps(60) },
      fullName: `1440p ${fps(60)}FPS`,
      contentHint: "motion",
      encoding: { maxBitrate: 10_000_000, maxFramerate: fps(60) },
    };
    qualities.uhd = {
      name: "uhd",
      resolution: { width: 3840, height: 2160, frameRate: fps(60) },
      fullName: `4K ${fps(60)}FPS`,
      contentHint: "detail",
      encoding: { maxBitrate: 18_000_000, maxFramerate: fps(60) },
    };
    qualities.uhd8k = {
      name: "uhd8k",
      resolution: { width: 7680, height: 4320, frameRate: fps(60) },
      fullName: `8K ${fps(60)}FPS`,
      contentHint: "detail",
      encoding: { maxBitrate: 35_000_000, maxFramerate: fps(60) },
    };
    qualities.uhd12k = {
      name: "uhd12k",
      resolution: { width: 11520, height: 6480, frameRate: fps(60) },
      fullName: `12K ${fps(60)}FPS`,
      contentHint: "detail",
      encoding: { maxBitrate: 50_000_000, maxFramerate: fps(60) },
    };
    if (fpsOverride > 0) {
      for (const k of ["low", "high"] as const) {
        if (qualities[k]?.resolution) {
          qualities[k] = {
            ...qualities[k]!,
            resolution: { ...qualities[k]!.resolution, frameRate: fpsOverride },
            encoding: { ...qualities[k]!.encoding, maxFramerate: fpsOverride },
          };
        }
      }
    }

    const limit = this.limits()?.video_resolution;
    const originalResolution = { ...ScreenSharePresets.original.resolution };
    originalResolution.frameRate = 15;
    originalResolution.aspectRatio = 0;
    originalResolution.width = limit?.[0] || 0;
    originalResolution.height = limit?.[1] || 0;
    if (originalResolution.height !== 0 && originalResolution.width !== 0) {
      originalResolution.aspectRatio =
        originalResolution.width / originalResolution.height;
    }

    qualities.text = {
      name: "text",
      resolution: originalResolution,
      fullName: `Source 15FPS`,
      contentHint: "text",
      encoding: { maxBitrate: 4_000_000, maxFramerate: 15 },
    };

    return qualities;
  }

  async #confirmQualityIfWeak(
    qualityKey: ScreenShareQualityName,
  ): Promise<"keep" | "ultra" | null> {
    const fpsOverride =
      typeof localStorage !== "undefined"
        ? Number(localStorage.getItem("hina_screen_fps")) || 0
        : 0;
    const acceptKey = `hina_stream_warn_${qualityKey}_${fpsOverride}`;
    if (localStorage.getItem(acceptKey) === "1") return "keep";

    const pxW = (window.screen?.width ?? 1920) * (window.devicePixelRatio || 1);
    const cores = navigator.hardwareConcurrency || 4;

    const reqWidth =
      qualityKey === "uhd12k"
        ? 11520
        : qualityKey === "uhd8k"
          ? 7680
          : qualityKey === "uhd"
            ? 3840
            : qualityKey === "qhd"
              ? 2560
              : 0;
    const reqCores =
      qualityKey === "uhd12k"
        ? 12
        : qualityKey === "uhd8k"
          ? 8
          : qualityKey === "uhd"
            ? 5
            : 4;

    const label =
      qualityKey === "uhd12k"
        ? "12K"
        : qualityKey === "uhd8k"
          ? "8K"
          : qualityKey === "uhd"
            ? "4K"
            : qualityKey === "qhd"
              ? "1440p"
              : "1080p";

    const weakRes = reqWidth > 0 && (pxW < reqWidth || cores < reqCores);
    const highFps = fpsOverride >= 120;
    if (!weakRes && !highFps) return "keep";

    const title = weakRes
      ? `Caution: ${label}${fpsOverride ? ` ${fpsOverride}FPS` : ""} Streaming`
      : `Caution: ${fpsOverride} FPS Streaming`;
    const body = weakRes
      ? `Your PC or display may not support ${label}${fpsOverride ? ` at ${fpsOverride} FPS` : ""} — if you do this, it may lag or drop frames. You can step down to 1080p 60FPS or continue anyway.`
      : `Streaming at ${fpsOverride} FPS requires a high-refresh display and strong GPU/upload bandwidth — it may lag or drop frames. You can step down to 1080p 60FPS or continue anyway.`;

    return new Promise((resolve) => {
      const overlay = document.createElement("div");
      overlay.style.cssText =
        "position:fixed;inset:0;background:rgba(0,0,0,0.75);z-index:10050;display:flex;align-items:center;justify-content:center;padding:16px;";
      overlay.innerHTML = `
        <div role="dialog" style="width:420px;max-width:100%;background:#0b0c0e;border:1px solid #f0b232;border-radius:10px;padding:18px;color:#f2f3f5;box-shadow:0 16px 40px rgba(0,0,0,0.85);font-family:inherit;">
          <div style="font-size:16px;font-weight:700;color:#f5d07a;margin-bottom:8px;">${title}</div>
          <div style="font-size:13px;line-height:1.45;color:#dbdee1;margin-bottom:16px;">${body}</div>
          <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;">
            <button type="button" data-act="cancel" style="padding:7px 12px;border-radius:6px;border:1px solid #26272b;background:transparent;color:#b5bac1;font-size:12px;font-weight:600;cursor:pointer;">Cancel</button>
            <button type="button" data-act="ultra" style="padding:7px 12px;border-radius:6px;border:none;background:#18191c;color:#f2f3f5;font-size:12px;font-weight:600;cursor:pointer;">Use 1080p 60FPS</button>
            <button type="button" data-act="keep" style="padding:7px 14px;border-radius:6px;border:none;background:#5865f2;color:#ffffff;font-size:12px;font-weight:600;cursor:pointer;">Continue Anyway</button>
          </div>
        </div>
      `;
      const finish = (choice: "keep" | "ultra" | null) => {
        overlay.remove();
        resolve(choice);
      };
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) finish(null);
      });
      overlay.querySelector('[data-act="cancel"]')?.addEventListener("click", () => finish(null));
      overlay.querySelector('[data-act="ultra"]')?.addEventListener("click", () => finish("ultra"));
      overlay.querySelector('[data-act="keep"]')?.addEventListener("click", () => {
        localStorage.setItem(acceptKey, "1");
        finish("keep");
      });
      document.body.appendChild(overlay);
    });
  }

  async toggleScreenshare() {
    const room = this.room();
    if (!room) throw "invalid state";

    if (this.screenshare()) {
      await room.localParticipant.setScreenShareEnabled(false);

      this.#setScreenshare(room.localParticipant.isScreenShareEnabled);

      this.sound.playSound("streamEnd");
    } else {
      // Exit fullscreen before starting a screen share (screen picker cannot show in fullscreen)
      if (document.fullscreenElement) document.exitFullscreen();
      const qualities = this.getEnabledScreenShareQualities();
      let screenPickerQualityName: ScreenShareQualityName | undefined;
      let screenPickerAudio: boolean | undefined;

      // Register the modal on screen picker handler if it exists
      if (window.native && window.native.onceScreenPicker) {
        window.native.onceScreenPicker((sources) => {
          this.openModal({
            type: "screen_share_picker",
            onCancel: () => {
              window.native.screenPickerCallback(-1, false);
            },
            callback: (
              idx: number,
              qualityName: ScreenShareQualityName,
              audio: boolean,
            ) => {
              window.native.screenPickerCallback(idx, audio);
              screenPickerQualityName = qualityName;
              screenPickerAudio = audio;
            },
            sources: sources,
            qualities: Object.keys(qualities).map((k) => {
              const v = qualities[k as ScreenShareQualityName]!;
              return { name: k, fullName: v.fullName };
            }),
          });
        });
      }

      try {
        let qualityKey = this.#settings.screenShareQuality || "low";
        const fpsOverride =
      typeof localStorage !== "undefined"
        ? Number(localStorage.getItem("hina_screen_fps")) || 0
        : 0;
        if (
          qualityKey === "qhd" ||
          qualityKey === "uhd" ||
          qualityKey === "uhd8k" ||
          qualityKey === "uhd12k" ||
          fpsOverride >= 120
        ) {
          const decision = await this.#confirmQualityIfWeak(qualityKey);
          if (!decision) return;
          if (decision === "ultra") {
            this.#settings.screenShareQuality = "ultra";
            localStorage.setItem("hina_screen_fps", "60");
            qualityKey = "ultra";
          }
        }
        const chosenQuality =
          this.getEnabledScreenShareQualities()[qualityKey];
        const localTrack = await room.localParticipant.setScreenShareEnabled(
          true,
          {
            resolution: chosenQuality?.resolution,
            contentHint: chosenQuality?.contentHint,
            audio: {
              autoGainControl: false,
              echoCancellation: false,
              noiseSuppression: false,
              voiceIsolation: false,
              restrictOwnAudio: true,
            },
          },
          {
            screenShareEncoding: chosenQuality?.encoding,
            simulcast: false,
            degradationPreference: "maintain-resolution",
          },
        );

        const screenAudioTrack = room.localParticipant.getTrackPublication(
          Track.Source.ScreenShareAudio,
        );

        this.#setScreenshare(room.localParticipant.isScreenShareEnabled);

        if (localTrack) {
          // This event is only fired if the screen share is ended by closing the window being streamed.
          // This catches the ending and disables screen sharing on our side. If this weren't here,
          // livekit would still share stream audio after closing the window being streamed.
          localTrack.on("ended", () => {
            this.toggleScreenshare();
            const oldAudioTrack = room.localParticipant.getTrackPublication(
              Track.Source.ScreenShareAudio,
            );
            if (oldAudioTrack && oldAudioTrack.track) {
              room.localParticipant.unpublishTrack(oldAudioTrack.track);
            }
          });

          const callback = async (
            qualityName: ScreenShareQualityName,
            audio: boolean,
          ) => {
            const quality = qualities[qualityName] || qualities.low!;

            if (localTrack.videoTrack) {
              await localTrack.videoTrack.applyScreenShareConstraints(
                {
                  resolution: {
                    frameRate: quality.resolution.frameRate,
                    width: quality.resolution.width,
                    height: quality.resolution.height,
                  },
                  contentHint: quality.contentHint,
                },
                quality.encoding,
              );
              if (!audio && screenAudioTrack?.track) {
                room.localParticipant.unpublishTrack(screenAudioTrack.track);
              }
              this.sound.playSound("streamStart");
            }
          };

          if (screenPickerQualityName) {
            callback(
              screenPickerQualityName || "low",
              screenPickerAudio || false,
            );
          } else if (this.#settings.screenShareQualityAsk) {
            if (Object.keys(qualities).length > 1) {
              localTrack.pauseUpstream();
              screenAudioTrack?.pauseUpstream();
              this.openModal({
                onCancel: async () => {
                  await room.localParticipant.setScreenShareEnabled(false);
                  this.#setScreenshare(
                    room.localParticipant.isScreenShareEnabled,
                  );
                },
                type: "screen_share_settings",
                trackReference: {
                  participant: room.localParticipant,
                  publication: localTrack,
                  source: Track.Source.ScreenShare,
                },
                qualities: Object.keys(qualities).map((k) => {
                  const v = qualities[k as ScreenShareQualityName]!;
                  return { name: k, fullName: v.fullName };
                }),
                audio: !!screenAudioTrack,
                callback: async (qualityName, audio) => {
                  callback(qualityName, audio);
                  localTrack.resumeUpstream();
                  if (audio) {
                    screenAudioTrack?.resumeUpstream();
                  }
                },
              });
            } else {
              callback(
                this.#settings.screenShareQuality || "low",
                this.#settings.screenShareAudio,
              );
            }
          }
        }
      } catch (e) {
        this.onErr(e);
      }
    }
  }

  resetLayout() {
    this.#setLayout();
  }

  setScreenShareWatch(userId: string, watch: boolean) {
    this.#settings.setScreenShareHidden(userId, !watch);
    const room = this.room();
    const participant = room?.remoteParticipants.get(userId);
    if (participant) {
      for (const pub of participant.trackPublications.values()) {
        if (
          pub.source === Track.Source.ScreenShare ||
          pub.source === Track.Source.ScreenShareAudio
        ) {
          pub.setSubscribed(watch);
        }
      }
    }
  }

  setScreenShareQuality(userId: string, tier: "high" | "medium" | "low") {
    const room = this.room();
    const participant = room?.remoteParticipants.get(userId);
    const q =
      tier === "high"
        ? VideoQuality.HIGH
        : tier === "medium"
          ? VideoQuality.MEDIUM
          : VideoQuality.LOW;
    if (participant) {
      for (const pub of participant.trackPublications.values()) {
        if (pub.source === Track.Source.ScreenShare) {
          pub.setVideoQuality(q);
        }
      }
    }
  }

  toggleLayout(type: VoiceLayout) {
    this.#setLayout((l) => (l === type ? undefined : type));
  }

  trackId(t: TrackReferenceOrPlaceholder) {
    return `${t.source}_${t.participant.sid}`;
  }

  toggleFocus(t?: TrackReferenceOrPlaceholder) {
    const id = t ? this.trackId(t) : undefined;
    this.#setFocus(
      this.focusId() === id || this.vidTracks().length < 2 ? undefined : id,
    );
  }

  isFocus(t: TrackReferenceOrPlaceholder) {
    return this.trackId(t) === this.focusId();
  }

  focusTrack() {
    const id = this.focusId();
    return id
      ? this.vidTracks().find((t) => this.trackId(t) === id)
      : undefined;
  }

  toggleShowBar() {
    this.#setShowBar((s) => !s);
  }

  getConnectedUser(userId: string) {
    return this.room()?.getParticipantByIdentity(userId);
  }

  showCard(channel: Channel) {
    return (
      channel.isVoice &&
      (this.channel()?.id === channel.id ||
        channel.type === "TextChannel" ||
        !!channel.voiceParticipants.size)
    );
  }

  getMicrophoneTrack(): LocalTrackPublication | undefined {
    const track = this.room()?.localParticipant.getTrackPublication(
      Track.Source.Microphone,
    );
    return track;
  }

  #soundboardCtx?: AudioContext;
  #soundboardDest?: MediaStreamAudioDestinationNode;
  #soundboardTrack?: LocalAudioTrack;

  /**
   * Play a soundboard clip locally and broadcast it into the active voice room.
   */
  async playSoundboardInCall(clip: SoundClip) {
    playClipOrAudio(clip);

    const room = this.room();
    if (!room) return;

    try {
      if (!this.#soundboardCtx || this.#soundboardCtx.state === "closed") {
        this.#soundboardCtx = new AudioContext();
        this.#soundboardDest =
          this.#soundboardCtx.createMediaStreamDestination();
      }
      if (this.#soundboardCtx.state === "suspended") {
        await this.#soundboardCtx.resume();
      }

      const dest = this.#soundboardDest!;
      if (!this.#soundboardTrack) {
        const mediaTrack = dest.stream.getAudioTracks()[0];
        if (mediaTrack) {
          this.#soundboardTrack = new LocalAudioTrack(mediaTrack, undefined, false);
          await room.localParticipant.publishTrack(this.#soundboardTrack, {
            name: "soundboard",
            source: Track.Source.Microphone,
          });
        }
      }

      const ctx = this.#soundboardCtx;
      const { volume, pitch } = loadSoundboardSettings();
      if (clip.audioUrl) {
        const resp = await fetch(clip.audioUrl);
        const buf = await resp.arrayBuffer();
        const decoded = await ctx.decodeAudioData(buf);
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = decoded;
        src.playbackRate.value = Math.min(2, Math.max(0.5, pitch));
        gain.gain.value = Math.min(1, Math.max(0, volume));
        src.connect(gain);
        gain.connect(dest);
        src.start();
      } else {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime((clip.freq ?? 520) * pitch, ctx.currentTime);
        gain.gain.setValueAtTime(Math.max(0.01, 0.3 * volume), ctx.currentTime);
        const dur = (clip.durationMs ?? 200) / 1000 / Math.max(0.5, pitch);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        osc.connect(gain);
        gain.connect(dest);
        osc.start();
        osc.stop(ctx.currentTime + dur);
      }
    } catch {
      // keep local playback working even if room publish is unavailable
    }
  }

  get listenPermission() {
    return !!this.channel()?.havePermission("Listen");
  }

  get speakingPermission() {
    return !!this.channel()?.havePermission("Speak");
  }

  private onErr(e: unknown) {
    if ((e as Error).name !== "NotAllowedError")
      this.openModal({ type: "error2", error: e });
  }
}

const voiceContext = createContext<Voice>(null as unknown as Voice);

/**
 * Mount global voice context and room audio manager
 */
export function VoiceContext(props: { children: JSX.Element }) {
  const state = useState();
  const modals = useModals();
  const sound = useSound();
  const device = useDevice();
  const voice = new Voice(state.voice, modals, sound, device);

  return (
    <voiceContext.Provider value={voice}>
      <RoomContext.Provider value={voice.room}>
        <VoiceCallCardContext>{props.children}</VoiceCallCardContext>
        <InRoom>
          <ErrorBoundary fallback={(err) => { console.error("[rtc] RoomAudioManager error:", err?.stack ?? err); return null; }}>
            <RoomAudioManager />
          </ErrorBoundary>
          <ErrorBoundary fallback={(err) => { console.error("[rtc] VoiceKeybinds error:", err?.stack ?? err); return null; }}>
            <VoiceKeybinds />
          </ErrorBoundary>
        </InRoom>
      </RoomContext.Provider>
    </voiceContext.Provider>
  );
}

export const useVoice = () => useContext(voiceContext);
