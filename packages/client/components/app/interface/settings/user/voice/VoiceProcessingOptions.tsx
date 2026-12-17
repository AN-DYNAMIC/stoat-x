import { createSignal } from "solid-js";
import { Trans } from "@lingui/solid/macro";

import { useState } from "@revolt/state";
import { CategoryButton, Checkbox, Column, Text } from "@revolt/ui";

const PROFILES = [
  { id: "voice_isolation", label: "Voice Isolation", desc: "Removes background noise for clear speech" },
  { id: "studio", label: "Studio", desc: "Pure raw mic audio for music & pro mics" },
  { id: "custom", label: "Custom", desc: "Fine-tune each processing option below" },
] as const;

const VOICE_FX = [
  { id: "none", label: "Normal", desc: "Natural microphone tone" },
  { id: "deep", label: "Deep Bass", desc: "Warm low-end boost (+6dB @ 120Hz)" },
  { id: "radio", label: "Radio / Comms", desc: "Crisp bandpass walkie-talkie EQ" },
  { id: "podcast", label: "Broadcast", desc: "Presence boost + tight compression" },
] as const;

/**
 * Voice processing options
 */
export function VoiceProcessingOptions() {
  const { voice } = useState();
  const [profile, setProfile] = createSignal<string>(
    localStorage.getItem("hina_voice_profile") || "voice_isolation",
  );
  const [voiceFx, setVoiceFx] = createSignal<string>(
    localStorage.getItem("hina_voice_fx") || "none",
  );

  function applyProfile(id: string) {
    setProfile(id);
    localStorage.setItem("hina_voice_profile", id);
    if (id === "voice_isolation") {
      voice.noiseSupression = "enhanced";
      voice.echoCancellation = true;
      voice.autoGainControl = true;
    } else if (id === "studio") {
      voice.noiseSupression = "disabled";
      voice.echoCancellation = false;
      voice.autoGainControl = false;
    }
  }

  return (
    <Column>
      <Text class="title">Input Profile</Text>
      <div
        style={{
          display: "grid",
          "grid-template-columns": "repeat(3, 1fr)",
          gap: "8px",
          "margin-bottom": "12px",
        }}
      >
        {PROFILES.map((p) => (
          <button
            type="button"
            onClick={() => applyProfile(p.id)}
            style={{
              padding: "10px",
              "border-radius": "8px",
              border: profile() === p.id ? "1px solid #5865f2" : "1px solid #18191c",
              background: profile() === p.id ? "#1c1d22" : "#0a0a0c",
              color: "#f2f3f5",
              "text-align": "left",
              cursor: "pointer",
            }}
          >
            <div style={{ "font-weight": 600, "font-size": "13px" }}>{p.label}</div>
            <div style={{ color: "#949ba4", "font-size": "11px", "margin-top": "3px" }}>{p.desc}</div>
          </button>
        ))}
      </div>

      <Text class="title">
        <Trans>Voice Processing</Trans>
      </Text>
      <CategoryButton.Group>
        <CategoryButton.Select
          icon={"blank"}
          title={<Trans>Select noise suppression</Trans>}
          options={{
            disabled: { title: <Trans>Disabled</Trans> },
            browser: { title: <Trans>Browser</Trans> },
            enhanced: {
              title: <Trans>Enhanced</Trans>,
              description: <Trans>Powered by RNNoise</Trans>,
              shortDesc: <Trans>Enhanced (RNNoise)</Trans>,
            },
          }}
          value={voice.noiseSupression}
          onUpdate={(ns) => (voice.noiseSupression = ns)}
        />
        <CategoryButton
          icon="blank"
          action={<Checkbox checked={voice.echoCancellation} />}
          onClick={() => (voice.echoCancellation = !voice.echoCancellation)}
        >
          <Trans>Browser Echo Cancellation</Trans>
        </CategoryButton>
        <CategoryButton
          icon="blank"
          action={<Checkbox checked={voice.autoGainControl} />}
          onClick={() => (voice.autoGainControl = !voice.autoGainControl)}
        >
          <Trans>Automatic Gain Control</Trans>
        </CategoryButton>
      </CategoryButton.Group>

      <div style={{ "margin-top": "14px" }}>
        <Text class="title">Voice FX &amp; Mic EQ</Text>
      </div>
      <div
        style={{
          display: "grid",
          "grid-template-columns": "repeat(2, 1fr)",
          gap: "8px",
        }}
      >
        {VOICE_FX.map((fx) => (
          <button
            type="button"
            onClick={() => {
              setVoiceFx(fx.id);
              localStorage.setItem("hina_voice_fx", fx.id);
            }}
            style={{
              padding: "10px",
              "border-radius": "8px",
              border: voiceFx() === fx.id ? "1px solid #5865f2" : "1px solid #18191c",
              background: voiceFx() === fx.id ? "#1c1d22" : "#0a0a0c",
              color: "#f2f3f5",
              "text-align": "left",
              cursor: "pointer",
            }}
          >
            <div style={{ "font-weight": 600, "font-size": "13px" }}>{fx.label}</div>
            <div style={{ color: "#949ba4", "font-size": "11px", "margin-top": "3px" }}>{fx.desc}</div>
          </button>
        ))}
      </div>
    </Column>
  );
}
