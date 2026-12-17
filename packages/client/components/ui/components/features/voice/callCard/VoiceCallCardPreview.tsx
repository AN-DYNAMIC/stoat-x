import { For, Show } from "solid-js";

import { Trans, useLingui } from "@lingui/solid/macro";
import { Channel } from "@stoat/lib";
import { styled } from "styled-system/jsx";

import { useUsers } from "@revolt/markdown/users";
import { useVoice } from "@revolt/rtc";
import { Avatar, Ripple, Text, typography } from "@revolt/ui/components/design";
import { Symbol } from "@revolt/ui/components/utils/Symbol";
import { css } from "styled-system/css";

/**
 * Call card (preview)
 */
export function VoiceCallCardPreview(props: { channel: Channel }) {
  const voice = useVoice();
  const { t } = useLingui();

  const ids = () => [...props.channel.voiceParticipants.keys()];
  const users = useUsers(ids);

  function subtext() {
    const names = users()
      .map((user) => user?.username)
      .filter((x) => x);

    if (names.length > 3) {
      return t`with ${names.length} others`;
    } else if (names.length && names.length !== 0) {
      return t`with ${names.join(", ")}`;
    } else {
      return t`Start the call`;
    }
  }

  return (
    <Preview onClick={() => voice.connect(props.channel)}>
      <Ripple />
      <Avatars>
        <For each={users()} fallback={<Symbol size={24}>voice_chat</Symbol>}>
          {(user) => (
            <Avatar size={24} src={user?.avatar} fallback={user?.username} />
          )}
        </For>
      </Avatars>
      <span style={{ color: "#f2f3f5", "font-weight": 700, "font-size": "18px" }}>
        {props.channel.name}
      </span>
      <p
        class={css(typography.raw({ class: "body" }), LineClampText)}
        style={{ color: "#b5bac1", "margin-bottom": "4px" }}
      >
        {users().length === 0 ? "No one is currently in voice" : subtext()}
      </p>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          voice.connect(props.channel);
        }}
        style={{
          padding: "8px 18px",
          "border-radius": "9999px",
          border: "none",
          background: "#ffffff",
          color: "#0b0c0e",
          "font-size": "13px",
          "font-weight": 700,
          cursor: "pointer",
        }}
      >
        <Show
          when={voice.state() === "READY"}
          fallback="Switch to Voice"
        >
          Join Voice
        </Show>
      </button>
    </Preview>
  );
}

const Preview = styled("div", {
  base: {
    position: "relative", // <Ripple />
    borderRadius: "10px",
    border: "1px solid #1e1f22",
    background:
      "radial-gradient(circle at 50% 35%, rgba(88, 101, 242, 0.34), #050507 78%)",

    height: "100%",
    justifyContent: "center",
    alignItems: "center",
    textAlign: "center",

    display: "flex",
    flexDirection: "column",
    gap: "10px",
    padding: "20px",
    cursor: "pointer",
  },
});

const Avatars = styled("div", {
  base: {
    display: "flex",
    flexShrink: 0,
    height: "fit-content",

    "& :not(:first-child)": {
      marginInlineStart: "-9px",
    },
  },
});

const LineClampText = css.raw({
  lineClamp: "2",
  overflow: "hidden",
  display: "-webkit-box",
});
