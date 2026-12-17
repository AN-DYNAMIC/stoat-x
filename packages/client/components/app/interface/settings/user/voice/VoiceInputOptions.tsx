import { createMemo, createSignal, onCleanup, Show } from "solid-js";
import { useMediaDeviceSelect } from "solid-livekit-components";

import { Trans } from "@lingui/solid/macro";

import { useInstance } from "@revolt/instance";
import { stoatSinkName } from "@revolt/rtc";
import { useState } from "@revolt/state";
import {
  CategoryButton,
  CategorySelectOption,
  Column,
  Slider2,
  Symbol,
  Text,
} from "@revolt/ui";

/**
 * Input options
 */
export function VoiceInputOptions() {
  const { limits } = useInstance();

  return (
    <Column>
      <CategoryButton.Group>
        <SelectInput kind="audioinput" />
        <SelectInput kind="audiooutput" />
        <Show when={limits().video}>
          <SelectInput kind="videoinput" />
        </Show>
      </CategoryButton.Group>
      <VolumeSliders />
      <MicTestBar />
    </Column>
  );
}

function MicTestBar() {
  const [testing, setTesting] = createSignal(false);
  const [level, setLevel] = createSignal(0);
  const [error, setError] = createSignal("");
  let stream: MediaStream | undefined;
  let ctx: AudioContext | undefined;
  let rafId = 0;

  function stopTest() {
    cancelAnimationFrame(rafId);
    stream?.getTracks().forEach((t) => t.stop());
    stream = undefined;
    ctx?.close().catch(() => void 0);
    ctx = undefined;
    setTesting(false);
    setLevel(0);
  }

  async function toggleTest() {
    if (testing()) {
      stopTest();
      return;
    }
    setError("");
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      ctx = new AudioContext();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      setTesting(true);
      const tick = () => {
        if (!testing()) return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        setLevel(Math.min(100, Math.round((sum / data.length) * 1.4)));
        rafId = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      setError("Microphone permission denied or no mic detected.");
      stopTest();
    }
  }

  onCleanup(stopTest);

  return (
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
      <div style={{ display: "flex", "align-items": "center", gap: "12px" }}>
        <button
          type="button"
          onClick={toggleTest}
          style={{
            padding: "6px 14px",
            "border-radius": "6px",
            border: "none",
            background: testing() ? "#f23f42" : "#5865f2",
            color: "#ffffff",
            "font-size": "12px",
            "font-weight": 600,
            cursor: "pointer",
            "white-space": "nowrap",
          }}
        >
          {testing() ? "Stop Testing" : "Let's Check"}
        </button>
        <div
          style={{
            flex: 1,
            height: "8px",
            "border-radius": "9999px",
            background: "#18191c",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${level()}%`,
              height: "100%",
              background: "linear-gradient(90deg, #23a55a, #facc15)",
              transition: "width 60ms linear",
            }}
          />
        </div>
      </div>
      <Show when={error()}>
        <div style={{ color: "#f23f42", "font-size": "12px" }}>{error()}</div>
      </Show>
    </div>
  );
}

/**
 * Select input device w/ type
 */
function SelectInput(props: { kind: MediaDeviceKind }) {
  const state = useState();
  const media = createMemo(() => useMediaDeviceSelect({ kind: props.kind }));

  const setKey = () =>
    props.kind === "videoinput"
      ? "preferredVideoDevice"
      : props.kind === "audioinput"
        ? "preferredAudioInputDevice"
        : "preferredAudioOutputDevice";

  const icon = () =>
    props.kind === "videoinput" ? (
      <Symbol>camera_video</Symbol>
    ) : props.kind === "audioinput" ? (
      <Symbol>mic</Symbol>
    ) : (
      <Symbol>speaker</Symbol>
    );

  const title = () =>
    props.kind === "videoinput" ? (
      <Trans>Select video input</Trans>
    ) : props.kind === "audioinput" ? (
      <Trans>Select audio input</Trans>
    ) : (
      <Trans>Select audio output</Trans>
    );

  const activeId = createMemo(() => state.voice[setKey()] ?? "default");

  const devOpts = createMemo(() => {
    const opts: { [k in string]: CategorySelectOption } = {};
    const devs = media()
      .devices()
      // Filter out the virtual sink
      .filter((dev) => dev.label.split(":").pop() !== stoatSinkName);

    //Ensure default is at top
    let d = devs.find((d) => d.deviceId === "default");
    opts.default = { title: d?.label ?? "Default" };

    for (d of devs)
      if (d.deviceId !== "default") opts[d.deviceId] = { title: d.label };
    return opts;
  });

  return (
    <CategoryButton.Select
      icon={icon()}
      title={title()}
      value={activeId()}
      options={devOpts()}
      onUpdate={(id) => {
        const mMedia = media();
        if (
          id === "default" ||
          mMedia.devices().find((d) => d.deviceId === id)
        ) {
          //Can't setActiveMediaDevice to "default" for video, only audio
          //But it can be applied on livekit init, so this choice will be remembered
          if (props.kind !== "videoinput" || id !== "default")
            mMedia.setActiveMediaDevice(id);
          state.voice[setKey()] = id === "default" ? undefined : id;
        }
      }}
    />
  );
}

/**
 * Select volume
 */
function VolumeSliders() {
  const state = useState();

  return (
    <Column>
      <Text class="label">
        <Trans>Input Volume</Trans>
      </Text>
      <Slider2
        min={0}
        max={3}
        step={0.1}
        value={state.voice.inputVolume}
        onInput={(event) =>
          (state.voice.inputVolume = event.currentTarget.value)
        }
        labelFormatter={(label) => (label * 100).toFixed(0) + "%"}
      />
      <Text class="label">
        <Trans>Output Volume</Trans>
      </Text>
      <Slider2
        min={0}
        max={3}
        step={0.1}
        value={state.voice.outputVolume}
        onInput={(event) =>
          (state.voice.outputVolume = event.currentTarget.value)
        }
        labelFormatter={(label) => (label * 100).toFixed(0) + "%"}
      />
    </Column>
  );
}
