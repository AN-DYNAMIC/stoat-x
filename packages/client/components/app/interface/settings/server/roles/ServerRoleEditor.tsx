import { For, Show, createEffect, createMemo, createSignal } from "solid-js";

import { Trans, useLingui } from "@lingui/solid/macro";
import { API, Server, ServerRole } from "@stoat/lib";
import { createFormControl, createFormGroup } from "solid-forms";
import { styled } from "styled-system/jsx";

import { useClient } from "@revolt/client";
import { useInstance } from "@revolt/instance";
import { useModals } from "@revolt/modal";
import { useState } from "@revolt/state";
import {
  Avatar,
  CategoryButton,
  ColourPicker,
  ColouredText,
  Column,
  Form2,
  Notice,
  Text,
  typography,
} from "@revolt/ui";
import { Symbol } from "@revolt/ui/components/utils/Symbol";
import { createMaterialColourVariables } from "@revolt/ui/themes";

import { cropProcess } from "@revolt/modal/modals/CropProcess";
import { useSettingsNavigation } from "../../Settings";
import { ChannelPermissionsEditor } from "../../channel/permissions/ChannelPermissionsEditor";

function RoleColourPicker(props: {
  colour: string | null;
  roleName: string;
  disabled?: boolean;
  onChange: (colour: string | null) => void;
}) {
  const { t } = useLingui();
  const state = useState();

  const colourPreviews = createMemo(() => {
    const theme = state.theme.activeTheme;

    return [
      {
        label: t`Light`,
        colours: createMaterialColourVariables(
          { ...theme, darkMode: false },
          "",
        ),
      },
      {
        label: t`Dark`,
        colours: createMaterialColourVariables(
          { ...theme, darkMode: true },
          "",
        ),
      },
    ];
  });

  return (
    <RoleColourControls>
      <ColourPicker
        label={<Trans>Role Colour</Trans>}
        colour={props.colour}
        swatchLabel={(colour) => t`Set role colour to ${colour}`}
        disabled={props.disabled}
        onChange={props.onChange}
      />

      <ColourPreview>
        <Text class="label">
          <Trans>Preview</Trans>
        </Text>
        <For each={colourPreviews()}>
          {(preview) => (
            <PreviewSurface
              role="group"
              aria-label={preview.label}
              style={{
                background: preview.colours["surface-container-lowest"],
                color: preview.colours["on-surface"],
                "border-color": preview.colours["outline-variant"],
              }}
            >
              <PreviewMessage>
                <PreviewAvatar
                  style={{
                    background: preview.colours["surface-container-highest"],
                  }}
                />
                <PreviewMessageContent>
                  <PreviewUsername>
                    <ColouredText
                      colour={props.colour ?? preview.colours["on-surface"]}
                    >
                      {props.roleName.trim() || t`Role Name`}
                    </ColouredText>
                  </PreviewUsername>
                  <PreviewBody>
                    <Trans>Stoat rocks!</Trans>
                  </PreviewBody>
                </PreviewMessageContent>
              </PreviewMessage>
            </PreviewSurface>
          )}
        </For>
      </ColourPreview>
    </RoleColourControls>
  );
}

/**
 * Role editor
 */
export function ServerRoleEditor(props: { context: Server; roleId: string }) {
  const { t } = useLingui();
  const client = useClient();
  const { openModal, closeAll } = useModals();
  const { navigate } = useSettingsNavigation();
  const instance = useInstance();

  const role = createMemo(
    () =>
      props.context.orderedRoles.find(
        (r) => r.id == props.roleId,
      ) as ServerRole,
  );

  /* eslint-disable solid/reactivity */
  const editGroup = createFormGroup({
    name: createFormControl(role()?.name || ""),
    icon: createFormControl<string | File[] | null>(role()?.icon?.originalUrl),
    colour: createFormControl(role()?.colour || null),
    hoist: createFormControl(role()?.hoist == true),
  });
  /* eslint-enable solid/reactivity */

  function selectColour(colour: string | null) {
    editGroup.controls.colour.setValue(colour);
    editGroup.controls.colour.markDirty(true);
  }

  async function onSubmit() {
    const changes: API.DataEditRole = {
      remove: [],
    };

    if (editGroup.controls.name.isDirty) {
      changes.name = editGroup.controls.name.value.trim();
    }

    if (editGroup.controls.icon.isDirty) {
      if (!editGroup.controls.icon.value) {
        changes.remove!.push("Icon");
      } else if (Array.isArray(editGroup.controls.icon.value)) {
        changes.icon = await client().uploadFile(
          "icons",
          editGroup.controls.icon.value[0],
          instance.mediaUrl,
        );
      }
    }

    if (editGroup.controls.hoist.isDirty) {
      changes.hoist = editGroup.controls.hoist.value;
    }

    if (editGroup.controls.colour.isDirty) {
      if (editGroup.controls.colour.value === null) {
        changes.remove!.push("Colour");
      } else {
        changes.colour = editGroup.controls.colour.value;
      }
    }

    await props.context.editRole(props.roleId, changes);
  }

  function onReset() {
    editGroup.controls.name.setValue(role()?.name || "");
    editGroup.controls.icon.setValue(role()?.icon?.originalUrl || null);
    editGroup.controls.hoist.setValue(role()?.hoist || false);
    editGroup.controls.colour.setValue(role()?.colour || null);
  }

  const submit = Form2.useSubmitHandler(editGroup, onSubmit, onReset);

  /**
   * Roles at or above our own highest role can only be viewed
   */
  const locked = () => !!role() && !role().canManageRole();

  const [roleTab, setRoleTab] = createSignal<"display" | "permissions" | "links" | "members">("display");
  const [memberSearch, setMemberSearch] = createSignal("");
  const linkKey = () => `hina_role_links_${props.context.id}_${props.roleId}`;
  const [linkedApps, setLinkedApps] = createSignal<string[]>(
    (() => {
      try {
        const raw = localStorage.getItem(linkKey());
        return raw ? (JSON.parse(raw) as string[]) : [];
      } catch {
        return [];
      }
    })(),
  );
  const serverMembers = createMemo(() =>
    [...client().serverMembers.values()].filter(
      (m) => m.id.server === props.context.id,
    ),
  );
  const filteredMembers = createMemo(() => {
    const q = memberSearch().trim().toLowerCase();
    return serverMembers().filter((m) => {
      if (!q) return true;
      const n = (m.displayName ?? m.user?.displayName ?? m.user?.username ?? "").toLowerCase();
      return n.includes(q) || (m.user?.username ?? "").toLowerCase().includes(q);
    });
  });

  // disable rather than hide the fields so their values stay readable, including to screen readers
  // the group's own markDisabled doesn't reach its fields, so mark the children directly
  createEffect(() => editGroup.children.markDisabled(locked()));

  return (
    <Column>
      <Show when={locked()}>
        <Notice icon="lock">
          <Trans>
            You can't edit this role because it's at or above your highest role.
          </Trans>
        </Notice>
      </Show>
      <div
        style={{
          display: "flex",
          gap: "6px",
          "border-bottom": "1px solid #1e1f22",
          "padding-bottom": "10px",
          "margin-bottom": "8px",
          "flex-wrap": "wrap",
        }}
      >
        {(
          [
            { id: "display", label: "Display" },
            { id: "permissions", label: "Permissions" },
            { id: "links", label: "Links" },
            { id: "members", label: "Manage Members" },
          ] as const
        ).map((tab) => (
          <button
            type="button"
            onClick={() => setRoleTab(tab.id)}
            style={{
              padding: "6px 12px",
              "border-radius": "6px",
              border: "none",
              background: roleTab() === tab.id ? "#5865f2" : "#111215",
              color: roleTab() === tab.id ? "#ffffff" : "#b5bac1",
              "font-size": "12px",
              "font-weight": 600,
              cursor: "pointer",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <Show when={roleTab() === "display"}>
        <form onSubmit={(event) => event.preventDefault()}>
        <Column gap="lg">
          <Form2.TextField
            minlength={1}
            maxlength={32}
            counter
            name="name"
            control={editGroup.controls.name}
            label={t`Role Name`}
          />
          <RoleColourPicker
            colour={editGroup.controls.colour.value}
            roleName={editGroup.controls.name.value}
            disabled={locked()}
            onChange={selectColour}
          />

          <Form2.FileInput
            control={editGroup.controls.icon}
            accept="image/*"
            label={t`Role Icon`}
            imageJustify={false}
            maxSize={instance.limits().file_upload_size_limits["icons"]}
            process={cropProcess({
              ratio: 1,
              ratioLabel: t`Square`,
              openModal,
              allowModeToggle: false,
              dialogTitle: t`Crop Role Icon`,
            })}
          />
          <Column>
            <Text class="label">
              <Trans>Hoist Role</Trans>
            </Text>
            <Form2.Checkbox control={editGroup.controls.hoist}>
              <Trans>
                Display users with this role separately in the member list
              </Trans>
            </Form2.Checkbox>
          </Column>
        </Column>
      </form>
      </Show>

      <Show when={roleTab() === "permissions"}>
        <ChannelPermissionsEditor
          type="server_role"
          context={props.context}
          roleId={props.roleId}
          readOnly={locked()}
          saveLabel={t`Save`}
          additionalActions={{
            isDirty: () => editGroup.isDirty,
            isPending: () => editGroup.isPending,
            canSave: () => Form2.canSubmit(editGroup),
            save: () => submit(new Event("submit")),
            reset: () => Form2.reset(editGroup, onReset),
          }}
        />
      </Show>

      <Show when={roleTab() === "links"}>
        <Column gap="md">
          <div style={{ padding: "12px", "border-radius": "8px", background: "#0b0c0e", border: "1px solid #1e1f22", color: "#949ba4", "font-size": "12px" }}>
            Require members to connect verified accounts before receiving <strong style={{ color: "#f2f3f5" }}>{role()?.name}</strong>.
          </div>
          {["Steam", "GitHub", "Spotify", "YouTube", "Twitch", "Reddit"].map((app) => {
            const active = () => linkedApps().includes(app);
            return (
              <label
                style={{
                  display: "flex",
                  "align-items": "center",
                  "justify-content": "space-between",
                  padding: "10px 12px",
                  "border-radius": "8px",
                  background: "#0b0c0e",
                  border: "1px solid #1e1f22",
                  color: "#dbdee1",
                  "font-size": "13px",
                  cursor: "pointer",
                }}
              >
                <span>Require {app} Connection</span>
                <input
                  type="checkbox"
                  checked={active()}
                  onChange={(e) => {
                    const next = e.currentTarget.checked
                      ? [...linkedApps(), app]
                      : linkedApps().filter((x) => x !== app);
                    setLinkedApps(next);
                    localStorage.setItem(linkKey(), JSON.stringify(next));
                  }}
                />
              </label>
            );
          })}
        </Column>
      </Show>

      <Show when={roleTab() === "members"}>
        <Column gap="md">
          <input
            type="text"
            placeholder="Search members..."
            value={memberSearch()}
            onInput={(e) => setMemberSearch(e.currentTarget.value)}
            style={{
              padding: "8px 10px",
              "border-radius": "6px",
              border: "1px solid #1e1f22",
              background: "#050506",
              color: "#f2f3f5",
              "font-size": "13px",
              outline: "none",
            }}
          />
          <For each={filteredMembers()}>
            {(m) => {
              const hasRole = () => m.roles?.includes(props.roleId) ?? false;
              return (
                <div
                  style={{
                    display: "flex",
                    "align-items": "center",
                    "justify-content": "space-between",
                    padding: "8px 10px",
                    "border-radius": "8px",
                    background: "#0b0c0e",
                    border: "1px solid #1e1f22",
                  }}
                >
                  <div style={{ display: "flex", "align-items": "center", gap: "8px" }}>
                    <Avatar
                      size={28}
                      src={m.user?.animatedAvatarURL || m.user?.avatarURL || undefined}
                      fallback={m.user?.username}
                    />
                    <span style={{ color: "#f2f3f5", "font-size": "13px", "font-weight": 600 }}>
                      {m.displayName ?? m.user?.displayName ?? m.user?.username}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={locked()}
                    onClick={async () => {
                      const cur = m.roles ?? [];
                      const next = hasRole()
                        ? cur.filter((id) => id !== props.roleId)
                        : [...cur, props.roleId];
                      await m.edit({ roles: next }).catch(() => void 0);
                    }}
                    style={{
                      padding: "5px 10px",
                      "border-radius": "6px",
                      border: "none",
                      background: hasRole() ? "#da373c" : "#5865f2",
                      color: "#ffffff",
                      "font-size": "11px",
                      "font-weight": 600,
                      cursor: locked() ? "not-allowed" : "pointer",
                    }}
                  >
                    {hasRole() ? "Remove" : "Add Role"}
                  </button>
                </div>
              );
            }}
          </For>
        </Column>
      </Show>

      <Show when={roleTab() === "display"}>
        <Column>
        <CategoryButton
          action="chevron"
          icon={<Symbol size={20}>content_copy</Symbol>}
          onClick={() => navigator.clipboard.writeText(`${props.roleId}`)}
        >
          <Trans>Copy role ID</Trans>
        </CategoryButton>
        <Show when={props.context.canPreviewRole(props.roleId)}>
          <CategoryButton
            action="chevron"
            icon={<Symbol size={20}>visibility</Symbol>}
            onClick={() => {
              client().setViewAs(props.context.id, [props.roleId]);
              closeAll();
            }}
          >
            <Trans>View server as role</Trans>
          </CategoryButton>
        </Show>
        <Show when={!locked()}>
          <CategoryButton
            action="chevron"
            icon={<Symbol size={20}>delete</Symbol>}
            onClick={() =>
              openModal({
                type: "delete_role",
                role: role(),
                cb: () => navigate("roles"),
              })
            }
          >
            <Trans>Delete Role</Trans>
          </CategoryButton>
        </Show>
      </Column>
      </Show>
    </Column>
  );
}

export const Divider = styled("div", {
  base: {
    height: "1px",
    margin: "var(--gap-sm) 0",
    background: "var(--md-sys-color-outline-variant)",
  },
});

const RoleColourControls = styled("div", {
  base: {
    width: "100%",
    display: "flex",
    flexWrap: "wrap",
    alignItems: "stretch",
    gap: "var(--gap-lg)",
  },
});

const ColourPreview = styled("div", {
  base: {
    width: "220px",
    maxWidth: "100%",
    flex: "0 1 220px",
    display: "grid",
    gridTemplateRows: "auto repeat(2, minmax(0, 1fr))",
    gap: "var(--gap-md)",
  },
});

const PreviewSurface = styled("div", {
  base: {
    minHeight: "72px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    padding: "var(--gap-md)",
    paddingInline: "var(--gap-l)",
    border: "1px solid",
    borderRadius: "var(--borderRadius-md)",
  },
});

const PreviewMessage = styled("div", {
  base: {
    minWidth: 0,
    display: "flex",
    alignItems: "center",
    gap: "var(--gap-md)",
  },
});

const PreviewAvatar = styled("span", {
  base: {
    width: "28px",
    height: "28px",
    flexShrink: 0,
    borderRadius: "50%",
  },
});

const PreviewMessageContent = styled("div", {
  base: {
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
  },
});

const PreviewUsername = styled("span", {
  base: {
    overflow: "hidden",
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
    ...typography.raw({ class: "label", size: "large" }),
  },
});

const PreviewBody = styled("span", {
  base: {
    ...typography.raw({ class: "_messages" }),
  },
});
