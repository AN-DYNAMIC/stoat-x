import { For, createSignal } from "solid-js";
import { Trans } from "@lingui/solid/macro";
import { useState } from "@revolt/state";
import { CategoryButton, Checkbox, Column, Text } from "@revolt/ui";
import { Symbol } from "@revolt/ui/components/utils/Symbol";

const FONT_SIZES = [12, 14, 15, 16, 18, 20, 24];
const GROUP_GAPS = [0, 4, 8, 16, 24];

export function applyDiscordAccessibilityVars() {
  const fontSize = localStorage.getItem("hina_chat_font_size") || "15";
  const groupGap = localStorage.getItem("hina_msg_group_gap") || "8";
  const sat = localStorage.getItem("hina_saturation") || "100";
  document.documentElement.style.setProperty("--hina-chat-font-size", `${fontSize}px`);
  document.documentElement.style.setProperty("--hina-msg-group-gap", `${groupGap}px`);
  document.documentElement.style.filter = sat === "100" ? "" : `saturate(${sat}%)`;
}

/**
 * All accessibility options for the client
 */
export default function Accessibility() {
  const state = useState();
  const [fontSize, setFontSize] = createSignal(
    Number(localStorage.getItem("hina_chat_font_size") || 15),
  );
  const [groupGap, setGroupGap] = createSignal(
    Number(localStorage.getItem("hina_msg_group_gap") || 8),
  );
  const [saturation, setSaturation] = createSignal(
    Number(localStorage.getItem("hina_saturation") || 100),
  );

  return (
    <Column gap="lg">
      <Column>
        <Text class="title" size="small">
          Text &amp; Visual Density
        </Text>
        <div
          style={{
            padding: "12px 14px",
            "border-radius": "8px",
            background: "#0a0a0c",
            border: "1px solid #18191c",
            display: "flex",
            "flex-direction": "column",
            gap: "12px",
          }}
        >
          <div>
            <div style={{ color: "#f2f3f5", "font-size": "13px", "font-weight": 600, "margin-bottom": "6px" }}>
              Text size in chat ({fontSize()}px)
            </div>
            <div style={{ display: "flex", gap: "6px", "flex-wrap": "wrap" }}>
              <For each={FONT_SIZES}>
                {(sz) => (
                  <button
                    type="button"
                    onClick={() => {
                      setFontSize(sz);
                      localStorage.setItem("hina_chat_font_size", String(sz));
                      applyDiscordAccessibilityVars();
                    }}
                    style={{
                      padding: "5px 10px",
                      "border-radius": "4px",
                      border: fontSize() === sz ? "1px solid #5865f2" : "1px solid #26272b",
                      background: fontSize() === sz ? "#1c1d22" : "#111214",
                      color: "#f2f3f5",
                      "font-size": "12px",
                      cursor: "pointer",
                    }}
                  >
                    {sz}px
                  </button>
                )}
              </For>
            </div>
          </div>

          <div>
            <div style={{ color: "#f2f3f5", "font-size": "13px", "font-weight": 600, "margin-bottom": "6px" }}>
              Space between message groups ({groupGap()}px)
            </div>
            <div style={{ display: "flex", gap: "6px", "flex-wrap": "wrap" }}>
              <For each={GROUP_GAPS}>
                {(g) => (
                  <button
                    type="button"
                    onClick={() => {
                      setGroupGap(g);
                      localStorage.setItem("hina_msg_group_gap", String(g));
                      applyDiscordAccessibilityVars();
                    }}
                    style={{
                      padding: "5px 10px",
                      "border-radius": "4px",
                      border: groupGap() === g ? "1px solid #5865f2" : "1px solid #26272b",
                      background: groupGap() === g ? "#1c1d22" : "#111214",
                      color: "#f2f3f5",
                      "font-size": "12px",
                      cursor: "pointer",
                    }}
                  >
                    {g}px
                  </button>
                )}
              </For>
            </div>
          </div>

          <label style={{ display: "flex", "align-items": "center", gap: "10px", color: "#f2f3f5", "font-size": "13px" }}>
            <span>Saturation ({saturation()}%)</span>
            <input
              type="range"
              min="0"
              max="100"
              step="10"
              value={saturation()}
              onInput={(e) => {
                const val = Number(e.currentTarget.value);
                setSaturation(val);
                localStorage.setItem("hina_saturation", String(val));
                applyDiscordAccessibilityVars();
              }}
            />
          </label>
        </div>
      </Column>
      <Column>
        <Text class="title" size="small">
          <Trans>Chat Input</Trans>
        </Text>

        <CategoryButton
          action={
            <Checkbox
              checked={state.settings.getValue(
                "accessibility:show_send_button",
              )}
            />
          }
          onClick={() =>
            state.settings.setValue(
              "accessibility:show_send_button",
              !state.settings.getValue("accessibility:show_send_button"),
            )
          }
          icon={<Symbol>send</Symbol>}
          description={
            <Trans>
              If disabled, the Send Message button will only appear on mobile
            </Trans>
          }
        >
          <Trans>Always show Send Message button</Trans>
        </CategoryButton>
      </Column>
      <Column>
        <Text class="title" size="small">
          <Trans>Notifications</Trans>
        </Text>

        <CategoryButton
          action={
            <Checkbox
              checked={state.settings.getValue(
                "accessibility:show_unread_conversations",
              )}
            />
          }
          onClick={() =>
            state.settings.setValue(
              "accessibility:show_unread_conversations",
              !state.settings.getValue(
                "accessibility:show_unread_conversations",
              ),
            )
          }
          icon={<Symbol>chat_bubble</Symbol>}
        >
          <Trans>Show unread conversations in server list</Trans>
        </CategoryButton>
      </Column>
      <Column>
        <Text class="title" size="small">
          <Trans>Reduced Motion</Trans>
        </Text>

        <CategoryButton
          icon={<Symbol>gif_box</Symbol>}
          action={
            <Checkbox
              checked={state.settings.getValue(
                "accessibility:autoplay_gif_on_hover",
              )}
            />
          }
          description={
            <Trans>
              Embedded GIFs will only play when the mouse hovers over them or in
              the image modal.
            </Trans>
          }
          onClick={() =>
            state.settings.setValue(
              "accessibility:autoplay_gif_on_hover",
              !state.settings.getValue("accessibility:autoplay_gif_on_hover"),
            )
          }
        >
          <Trans>Don't play GIFs automatically</Trans>
        </CategoryButton>
      </Column>
      {/* <CategoryButtonGroup>
        <FormGroup>
          <CategoryButton
            action={<Checkbox value onChange={(value) => void value} />}
            onClick={() => void 0}
            icon={<Symbol size={22}>animation</Symbol>}
            description={
              <Trans>
                If this is enabled, animations and motion effects won't play or
                will be less intense.
              </Trans>
            }
          >
            <Trans>Reduced Motion</Trans>
          </CategoryButton>
        </FormGroup>
      </CategoryButtonGroup> */}
    </Column>
  );
}
