import { createFormControl, createFormGroup } from "solid-forms";
import { Match, Show, Switch, createSignal } from "solid-js";

import { Trans, useLingui } from "@lingui/solid/macro";
import type { API } from "@stoat/lib";

import { useClient } from "@revolt/client";
import { useDurationFormat } from "@revolt/i18n/durations";
import { useInstance } from "@revolt/instance";
import { useModals } from "@revolt/modal";
import {
  Button,
  CircularProgress,
  Column,
  Form2,
  MenuItem,
  Row,
  Text,
} from "@revolt/ui";

import { cropProcess } from "@revolt/modal/modals/CropProcess";
import { ChannelSettingsProps } from "../ChannelSettings";

/**
 * Channel overview
 */
export default function ChannelOverview(props: ChannelSettingsProps) {
  const { t } = useLingui();
  const client = useClient();
  const { openModal } = useModals();
  const instance = useInstance();
  const duration = useDurationFormat();

  /* eslint-disable solid/reactivity */
  // we want to take the initial value only
  const editGroup = createFormGroup({
    name: createFormControl(props.channel.name),
    description: createFormControl(props.channel.description || ""),
    icon: createFormControl<string | File[] | null>(
      props.channel.animatedIconURL,
    ),
    slowmode: createFormControl<string>(
      props.channel.slowmode.toString() ?? "0",
    ),
  });
  /* eslint-enable solid/reactivity */

  function onReset() {
    editGroup.controls.name.setValue(props.channel.name);
    editGroup.controls.description.setValue(props.channel.description || "");
    editGroup.controls.icon.setValue(props.channel.animatedIconURL ?? null);
    editGroup.controls.slowmode.setValue(
      props.channel.slowmode.toString() ?? "0",
    );
  }

  async function onSubmit() {
    const changes: API.DataEditChannel = {
      remove: [],
    };

    if (editGroup.controls.name.isDirty) {
      changes.name = editGroup.controls.name.value.trim();
    }

    if (editGroup.controls.description.isDirty) {
      const description = editGroup.controls.description.value.trim();

      if (description) {
        changes.description = description;
      } else {
        changes.remove!.push("Description");
      }
    }

    if (editGroup.controls.icon.isDirty) {
      if (!editGroup.controls.icon.value) {
        changes.remove!.push("Icon");
      } else if (Array.isArray(editGroup.controls.icon.value)) {
        const body = new FormData();
        body.append("file", editGroup.controls.icon.value[0]);

        const [key, value] = client().authenticationHeader;
        const data: { id: string } = await fetch(`${instance.mediaUrl}/icons`, {
          method: "POST",
          body,
          headers: {
            [key]: value,
          },
        }).then((res) => res.json());

        changes.icon = data.id;
      }
    }

    if (editGroup.controls.slowmode.isDirty) {
      changes.slowmode = Number(editGroup.controls.slowmode.value);
    }

    await props.channel.edit(changes);
  }

  const submit = Form2.useSubmitHandler(editGroup, onSubmit, onReset);

  return (
    <Column gap="xl">
      <form onSubmit={submit}>
        <Column>
          <Text class="label">
            <Trans>Channel Info</Trans>
          </Text>
          <Form2.FileInput
            control={editGroup.controls.icon}
            accept="image/*"
            label={t`Channel Icon`}
            imageJustify={false}
            maxSize={instance.limits().file_upload_size_limits["icons"]}
            process={cropProcess({
              ratio: 1,
              ratioLabel: t`Square`,
              openModal,
              allowModeToggle: false,
              dialogTitle: t`Crop Channel Icon`,
            })}
          />
          <Form2.TextField
            minlength={1}
            maxlength={32}
            counter
            name="name"
            control={editGroup.controls.name}
            label={t`Channel Name`}
          />
          <Form2.TextField
            autosize
            min-rows={2}
            maxlength={1024}
            counter
            name="description"
            control={editGroup.controls.description}
            label={t`Channel Description`}
            placeholder={t`This channel is about...`}
          />
          <Show when={props.channel.type === "TextChannel"}>
            <Form2.Select
              label={t`Channel Slowmode`}
              control={editGroup.controls.slowmode}
            >
              <MenuItem value="0">
                <Trans>Slowmode off</Trans>
              </MenuItem>
              <MenuItem value="5">{duration({ seconds: 5 })}</MenuItem>
              <MenuItem value="10">{duration({ seconds: 10 })}</MenuItem>
              <MenuItem value="30">{duration({ seconds: 30 })}</MenuItem>
              <MenuItem value="60">{duration({ minutes: 1 })}</MenuItem>
              <MenuItem value="300">{duration({ minutes: 5 })}</MenuItem>
              <MenuItem value="600">{duration({ minutes: 10 })}</MenuItem>
              <MenuItem value="1800">{duration({ minutes: 30 })}</MenuItem>
              <MenuItem value="3600">{duration({ hours: 1 })}</MenuItem>
              <MenuItem value="7200">{duration({ hours: 2 })}</MenuItem>
              <MenuItem value="21600">{duration({ hours: 6 })}</MenuItem>
            </Form2.Select>
          </Show>
          <Row>
            <Form2.Reset group={editGroup} onReset={onReset} />
            <Form2.Submit group={editGroup} requireDirty>
              <Trans>Save</Trans>
            </Form2.Submit>
            <Show when={editGroup.isPending}>
              <CircularProgress />
            </Show>
          </Row>
        </Column>
      </form>
      <Column>
        <Text class="label">
          <Trans>Mark as Mature</Trans>
        </Text>
        <Text>
          <Trans>
            Users will be asked to confirm their age before opening this
            channel.
          </Trans>
        </Text>
        <div>
          <Button
            onPress={() =>
              openModal({
                type: "channel_toggle_mature",
                channel: props.channel,
              })
            }
          >
            <Switch fallback={<Trans>Mark as Mature</Trans>}>
              <Match when={props.channel.mature}>
                <Trans>Unmark as Mature</Trans>
              </Match>
            </Switch>
          </Button>
        </div>
      </Column>
      <Show when={props.channel.isVoice}>
        <VoiceChannelSettingsCard channelId={props.channel.id} />
      </Show>
    </Column>
  );
}

const REGIONS = ["Automatic", "US East", "US West", "US Central", "Rotterdam", "Singapore", "Japan", "India", "Sydney"];

function VoiceChannelSettingsCard(props: { channelId: string }) {
  const key = `hina_vc_cfg_${props.channelId}`;
  const load = () => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw) as { bitrate: number; videoQuality: string; userLimit: number; region: string };
    } catch {
      // ignore
    }
    return { bitrate: 64, videoQuality: "Auto", userLimit: 0, region: "Automatic" };
  };
  const [cfg, setCfg] = createSignal(load());

  function update(patch: Partial<{ bitrate: number; videoQuality: string; userLimit: number; region: string }>) {
    const next = { ...cfg(), ...patch };
    setCfg(next);
    localStorage.setItem(key, JSON.stringify(next));
  }

  return (
    <div
      style={{
        padding: "14px",
        "border-radius": "8px",
        background: "#0a0a0c",
        border: "1px solid #18191c",
        display: "flex",
        "flex-direction": "column",
        gap: "12px",
      }}
    >
      <div style={{ color: "#f2f3f5", "font-weight": 700, "font-size": "14px" }}>
        Voice Channel Audio &amp; Video
      </div>

      <label style={{ display: "flex", "flex-direction": "column", gap: "4px", color: "#b5bac1", "font-size": "12px" }}>
        <span>Bitrate: {cfg().bitrate} kbps</span>
        <input
          type="range"
          min="8"
          max="128"
          step="8"
          value={cfg().bitrate}
          onInput={(e) => update({ bitrate: Number(e.currentTarget.value) })}
        />
      </label>

      <div style={{ display: "flex", "flex-direction": "column", gap: "6px" }}>
        <span style={{ color: "#b5bac1", "font-size": "12px" }}>Video Quality</span>
        <div style={{ display: "flex", gap: "6px", "flex-wrap": "wrap" }}>
          {["Auto", "720p", "1080p60", "4K60"].map((q) => (
            <button
              type="button"
              onClick={() => update({ videoQuality: q })}
              style={{
                padding: "5px 10px",
                "border-radius": "4px",
                border: cfg().videoQuality === q ? "1px solid #5865f2" : "1px solid #26272b",
                background: cfg().videoQuality === q ? "#1c1d22" : "#111214",
                color: "#f2f3f5",
                "font-size": "12px",
                cursor: "pointer",
              }}
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      <label style={{ display: "flex", "flex-direction": "column", gap: "4px", color: "#b5bac1", "font-size": "12px" }}>
        <span>User Limit: {cfg().userLimit === 0 ? "∞ (No limit)" : `${cfg().userLimit} users`}</span>
        <input
          type="range"
          min="0"
          max="99"
          step="1"
          value={cfg().userLimit}
          onInput={(e) => update({ userLimit: Number(e.currentTarget.value) })}
        />
      </label>

      <label style={{ display: "flex", "flex-direction": "column", gap: "4px", color: "#b5bac1", "font-size": "12px" }}>
        <span>Region Override</span>
        <select
          value={cfg().region}
          onChange={(e) => update({ region: e.currentTarget.value })}
          style={{
            padding: "7px 10px",
            "border-radius": "4px",
            border: "1px solid #222327",
            background: "#111214",
            color: "#f2f3f5",
            "font-size": "12px",
          }}
        >
          {REGIONS.map((r) => (
            <option value={r}>{r}</option>
          ))}
        </select>
      </label>
    </div>
  );
}
