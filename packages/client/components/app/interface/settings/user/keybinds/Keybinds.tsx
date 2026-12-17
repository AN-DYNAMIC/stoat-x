import { For } from "solid-js";

import { Trans } from "@lingui/solid/macro";

import { KeybindAction } from "@revolt/keybinds";
import { useState } from "@revolt/state";
import { CategoryButton, Column, Symbol, Text } from "@revolt/ui";

import { useSettingsNavigation } from "../../Settings";

import { KeybindRow } from "./KeybindRow";
import { KEYBIND_SECTIONS } from "./labels";

/**
 * Change keyboard shortcuts
 */
export function KeybindSettings() {
  const { voice } = useState();
  const { navigate } = useSettingsNavigation();

  return (
    <Column gap="lg">
      <Column>
        <Text class="title">
          <Trans>Voice</Trans>
        </Text>
        <CategoryButton.Group>
          {/* push to talk vs push to mute depends on this, so link back to it */}
          <CategoryButton
            icon={<Symbol>settings_voice</Symbol>}
            action="chevron"
            onClick={() => navigate("voice")}
            description={
              voice.inputMode === "push_to_talk" ? (
                <Trans>Push to Talk</Trans>
              ) : (
                <Trans>Voice Activity</Trans>
              )
            }
          >
            <Trans>Input mode</Trans>
          </CategoryButton>
          <For
            each={KEYBIND_SECTIONS.voice.filter(
              // each only works in one input mode, so hide the other
              (action) =>
                voice.inputMode === "push_to_talk"
                  ? action !== KeybindAction.VOICE_PUSH_TO_MUTE
                  : action !== KeybindAction.VOICE_PUSH_TO_TALK,
            )}
          >
            {(action) => <KeybindRow action={action} />}
          </For>
        </CategoryButton.Group>
      </Column>
      <Column>
        <Text class="title">
          <Trans>Navigation</Trans>
        </Text>
        <CategoryButton.Group>
          <For each={KEYBIND_SECTIONS.navigation}>
            {(action) => <KeybindRow action={action} />}
          </For>
        </CategoryButton.Group>
      </Column>
      <Column>
        <Text class="title">
          <Trans>Chat</Trans>
        </Text>
        <CategoryButton.Group>
          <For each={KEYBIND_SECTIONS.chat}>
            {(action) => <KeybindRow action={action} />}
          </For>
        </CategoryButton.Group>
      </Column>
      <Column>
        <Text class="title">Default Keybinds</Text>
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
          <For
            each={[
              { label: "Show keyboard shortcuts", keys: "CTRL + /" },
              { label: "Edit message", keys: "E" },
              { label: "Delete message", keys: "BACKSPACE" },
              { label: "Pin message", keys: "P" },
              { label: "Add reaction", keys: "+" },
              { label: "Reply", keys: "R" },
              { label: "Forward message", keys: "F" },
            ]}
          >
            {(item) => (
              <div
                style={{
                  display: "flex",
                  "align-items": "center",
                  "justify-content": "space-between",
                  "font-size": "13px",
                  color: "#f2f3f5",
                }}
              >
                <span>{item.label}</span>
                <kbd
                  style={{
                    padding: "2px 7px",
                    "border-radius": "4px",
                    background: "#18191c",
                    border: "1px solid #2b2d31",
                    color: "#b5bac1",
                    "font-size": "11px",
                    "font-weight": 700,
                  }}
                >
                  {item.keys}
                </kbd>
              </div>
            )}
          </For>
        </div>
      </Column>
    </Column>
  );
}
