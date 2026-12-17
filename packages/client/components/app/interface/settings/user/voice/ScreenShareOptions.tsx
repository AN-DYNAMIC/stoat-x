import { Show, createSignal } from "solid-js";
import { Trans } from "@lingui/solid/macro";

import { useVoice } from "@revolt/rtc";
import { useState } from "@revolt/state";
import { ScreenShareQualityName } from "@revolt/state/stores/Voice";
import {
  CategoryButton,
  CategorySelectOption,
  Checkbox,
  Column,
  Symbol,
  Text,
} from "@revolt/ui";

export function ScreenShareOptions() {
  const { voice } = useState();
  const voiceContext = useVoice();
  const [dismissedResWarn, setDismissedResWarn] = createSignal(false);
  const [dismissedFpsWarn, setDismissedFpsWarn] = createSignal(false);
  const [screenFps, setScreenFps] = createSignal(
    localStorage.getItem("hina_screen_fps") || "0",
  );

  const qualities = voiceContext.getEnabledScreenShareQualities();
  const resCautionLabel = () => {
    const pxW = (window.screen?.width ?? 1920) * (window.devicePixelRatio || 1);
    const cores = navigator.hardwareConcurrency || 4;
    const q = voice.screenShareQuality;
    if (q === "uhd12k" && (pxW < 11520 || cores < 12)) return "12K (6480p)";
    if (q === "uhd8k" && (pxW < 7680 || cores < 8)) return "8K (4320p)";
    if (q === "uhd" && (pxW < 3840 || cores <= 4)) return "4K (2160p)";
    if (q === "qhd" && (pxW < 2560 || cores < 4)) return "1440p";
    return null;
  };

  return (
    <Column>
      <Text class="title">
        <Trans>Screen Share Settings</Trans>
      </Text>
      <CategoryButton.Group>
        <CategoryButton.Select
          icon={<Symbol>screen_share</Symbol>}
          title={<Trans>Select screen share quality</Trans>}
          options={
            Object.fromEntries(
              Object.keys(qualities).map((name) => [
                name,
                {
                  title: qualities[name as ScreenShareQualityName]!.fullName,
                },
              ]),
            ) as { [key in ScreenShareQualityName]: CategorySelectOption }
          }
          value={voice.screenShareQuality}
          onUpdate={(ns) => {
            voice.screenShareQuality = ns;
            setDismissedResWarn(false);
          }}
        />
        <Show when={resCautionLabel() && !dismissedResWarn()}>
          {(label) => (
            <div
              style={{
                padding: "10px 12px",
                "border-radius": "6px",
                background: "rgba(240, 178, 50, 0.12)",
                border: "1px solid rgba(240, 178, 50, 0.45)",
                color: "#f5d07a",
                "font-size": "12px",
                display: "flex",
                "flex-direction": "column",
                gap: "8px",
              }}
            >
              <div>
                <strong>Caution:</strong> Your PC or display may not support{" "}
                <strong>{label()}</strong> streaming — if you do this, it may lag
                or drop frames. You can still continue anyway or step down to
                1080p 60FPS.
              </div>
              <div style={{ display: "flex", gap: "8px", "flex-wrap": "wrap" }}>
                <button
                  type="button"
                  onClick={() => (voice.screenShareQuality = "ultra")}
                  style={{
                    padding: "5px 10px",
                    "border-radius": "4px",
                    border: "none",
                    background: "#5865f2",
                    color: "#ffffff",
                    "font-size": "11px",
                    "font-weight": 600,
                    cursor: "pointer",
                  }}
                >
                  Use 1080p 60FPS
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedResWarn(true)}
                  style={{
                    padding: "5px 10px",
                    "border-radius": "4px",
                    border: "1px solid rgba(240, 178, 50, 0.45)",
                    background: "transparent",
                    color: "#f5d07a",
                    "font-size": "11px",
                    "font-weight": 600,
                    cursor: "pointer",
                  }}
                >
                  Continue Anyway
                </button>
              </div>
            </div>
          )}
        </Show>
        <CategoryButton.Select
          icon={<Symbol>speed</Symbol>}
          title="Screen share frame rate (FPS)"
          options={{
            "0": { title: "Auto (Preset Default)" },
            "15": { title: "15 FPS" },
            "30": { title: "30 FPS" },
            "60": { title: "60 FPS" },
            "120": { title: "120 FPS" },
            "144": { title: "144 FPS" },
            "240": { title: "240 FPS" },
          }}
          value={screenFps()}
          onUpdate={(val) => {
            setScreenFps(val);
            localStorage.setItem("hina_screen_fps", val);
            setDismissedFpsWarn(false);
          }}
        />
        <Show when={Number(screenFps()) >= 120 && !dismissedFpsWarn()}>
          <div
            style={{
              padding: "10px 12px",
              "border-radius": "6px",
              background: "rgba(240, 178, 50, 0.12)",
              border: "1px solid rgba(240, 178, 50, 0.45)",
              color: "#f5d07a",
              "font-size": "12px",
              display: "flex",
              "flex-direction": "column",
              gap: "8px",
            }}
          >
            <div>
              <strong>Caution:</strong> Streaming at{" "}
              <strong>{screenFps()} FPS</strong> requires a high-refresh display
              and strong GPU/upload bandwidth — it may lag or drop frames.
            </div>
            <div style={{ display: "flex", gap: "8px", "flex-wrap": "wrap" }}>
              <button
                type="button"
                onClick={() => {
                  setScreenFps("60");
                  localStorage.setItem("hina_screen_fps", "60");
                }}
                style={{
                  padding: "5px 10px",
                  "border-radius": "4px",
                  border: "none",
                  background: "#5865f2",
                  color: "#ffffff",
                  "font-size": "11px",
                  "font-weight": 600,
                  cursor: "pointer",
                }}
              >
                Use 60 FPS
              </button>
              <button
                type="button"
                onClick={() => setDismissedFpsWarn(true)}
                style={{
                  padding: "5px 10px",
                  "border-radius": "4px",
                  border: "1px solid rgba(240, 178, 50, 0.45)",
                  background: "transparent",
                  color: "#f5d07a",
                  "font-size": "11px",
                  "font-weight": 600,
                  cursor: "pointer",
                }}
              >
                Continue Anyway
              </button>
            </div>
          </div>
        </Show>
        <CategoryButton
          icon="blank"
          action={<Checkbox checked={voice.screenShareQualityAsk} />}
          onClick={() =>
            (voice.screenShareQualityAsk = !voice.screenShareQualityAsk)
          }
        >
          <Trans>Always Ask for Screen Share Quality</Trans>
        </CategoryButton>
      </CategoryButton.Group>
    </Column>
  );
}
