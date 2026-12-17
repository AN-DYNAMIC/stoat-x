import { For, Show, createSignal, onMount } from "solid-js";
import { Trans, useLingui } from "@lingui/solid/macro";
import { Server } from "@stoat/lib";

import { useClient } from "@revolt/client";
import { TextWithEmoji } from "@revolt/markdown";
import { useModals } from "@revolt/modal";
import { Avatar, ColouredText } from "@revolt/ui";
import { Symbol } from "@revolt/ui/components/utils/Symbol";

import { SettingsConfiguration } from ".";
import { ChannelPermissionsEditor } from "./channel/permissions/ChannelPermissionsEditor";
import Overview from "./server/Overview";
import { ServerAuditLog } from "./server/ServerAuditLog";
import { ServerBoostPerks } from "./server/ServerBoosts";
import {
  ServerIntegrationsSettings,
  ServerSafetySettings,
} from "./server/ServerSafety";
import { ServerTagSettings } from "./server/ServerTag";
import { ServerStickers } from "./server/ServerStickers";
import { ListServerBans } from "./server/bans/ListBans";
import { EmojiList } from "./server/emojis/EmojiList";
import { ListServerInvites } from "./server/invites/ListServerInvites";
import { ServerRoleEditor } from "./server/roles/ServerRoleEditor";
import { ServerRoleOverview } from "./server/roles/ServerRoleOverview";
import { ServerSoundboard } from "./server/soundboard/ServerSoundboard";
import { Discoverable } from "./shared/Discoverable";
import { BackCard } from "./user/_AccountCard";

const Config: SettingsConfiguration<Server> = {
  /**
   * Page titles
   * @param key
   */
  title(ctx, key) {
    const { t } = useLingui();

    if (key.startsWith("roles/")) {
      if (key === "roles/default") return t`Everyone`;

      return ctx.context.roles.get(key.substring(6))?.name ?? "";
    }

    return ctx.entries
      .flatMap((category) => category.entries)
      .find((entry) => entry.id === key)?.title as string;
  },

  /**
   * Render the current server settings page
   */
  // we take care of the reactivity ourselves
  /* eslint-disable solid/components-return-once */
  render(props, rawContext) {
    const server: Server = (rawContext as unknown as { server?: Server })?.server ?? rawContext;
    const id = props.page();

    if (!server.$exists) {
      useModals().pop();
      return null;
    }

    if (id?.startsWith("roles/")) {
      if (id === "roles/default") {
        return (
          <ChannelPermissionsEditor type="server_default" context={server} />
        );
      }

      return <ServerRoleEditor context={server} roleId={id.substring(6)} />;
    }

    switch (id) {
      case "overview":
        return <Overview server={server} />;
      case "server_tag":
        return <ServerTagSettings server={server} />;
      case "boost_perks":
        return <ServerBoostPerks server={server} />;
      case "discover":
        return <Discoverable discoverable={server} fullPage={true} />;
      case "emojis":
        return <EmojiList server={server} />;
      case "stickers":
        return <ServerStickers server={server} />;
      case "soundboard":
        return <ServerSoundboard server={server} />;
      case "roles":
        return <ServerRoleOverview context={server} />;
      case "members":
        return <ServerMembersPanel server={server} />;
      case "invites":
        return <ListServerInvites server={server} />;
      case "bans":
        return <ListServerBans server={server} />;
      case "safety_setup":
        return <ServerSafetySettings server={server} />;
      case "audit_log":
        return <ServerAuditLog server={server} />;
      case "integrations":
        return <ServerIntegrationsSettings server={server} />;
      case "engagement":
        return <ServerEngagementSettings server={server} />;

      default:
        return null;
    }
  },
  /* eslint-enable solid/components-return-once */

  /**
   * Generate list of categories / entries for server settings
   * @returns List
   */
  list(rawContext, onClose) {
    const server: Server = (rawContext as unknown as { server?: Server })?.server ?? rawContext;
    const { openModal, pop } = useModals();

    return {
      context: server,
      prepend: <BackCard onClose={onClose} />,
      entries: [
        {
          title: <TextWithEmoji content={server.name} />,
          entries: [
            {
              id: "overview",
              icon: <Symbol size={20}>info</Symbol>,
              title: "Server Profile",
            },
            {
              id: "server_tag",
              icon: <Symbol size={20}>loyalty</Symbol>,
              title: "Server Tag",
            },
            {
              id: "boost_perks",
              icon: <Symbol size={20}>bolt</Symbol>,
              title: "Boost Perks",
            },
            {
              id: "engagement",
              icon: <Symbol size={20}>campaign</Symbol>,
              title: "Engagement",
            },
            {
              id: "discover",
              hidden: !server.hasOwnerPrivileges,
              icon: <Symbol size={20}>public</Symbol>,
              title: <Trans>Discover</Trans>,
            },
          ],
        },
        {
          hidden: !server.havePermission("ManageCustomisation"),
          title: "Expression",
          entries: [
            {
              id: "emojis",
              icon: <Symbol size={20}>mood</Symbol>,
              title: "Emoji",
            },
            {
              id: "stickers",
              icon: <Symbol size={20}>sticky_note_2</Symbol>,
              title: "Stickers",
            },
            {
              id: "soundboard",
              icon: <Symbol size={20}>music_note</Symbol>,
              title: "Soundboard",
            },
          ],
        },
        {
          hidden:
            !server.havePermission("ManageServer") &&
            !server.havePermission("BanMembers"),
          title: "People",
          entries: [
            {
              id: "members",
              icon: <Symbol size={20}>group</Symbol>,
              title: <Trans>Members</Trans>,
            },
            {
              hidden: !(
                server.havePermission("ManageRole") ||
                server.havePermission("ManagePermissions")
              ),
              id: "roles",
              icon: <Symbol size={20}>flag</Symbol>,
              title: <Trans>Roles</Trans>,
            },
            {
              hidden: !server.havePermission("ManageServer"),
              id: "invites",
              icon: <Symbol size={20}>link</Symbol>,
              title: <Trans>Invites</Trans>,
            },
          ],
        },
        {
          hidden: !server.havePermission("ManageServer"),
          title: "Apps",
          entries: [
            {
              id: "integrations",
              icon: <Symbol size={20}>extension</Symbol>,
              title: "Integrations",
            },
          ],
        },
        {
          hidden: !server.havePermission("BanMembers"),
          title: "Moderation",
          entries: [
            {
              id: "safety_setup",
              icon: <Symbol size={20}>security</Symbol>,
              title: "Safety Setup",
            },
            {
              id: "audit_log",
              icon: <Symbol size={20}>receipt_long</Symbol>,
              title: "Audit Log",
            },
            {
              id: "bans",
              icon: <Symbol size={20}>gavel</Symbol>,
              title: <Trans>Bans</Trans>,
            },
          ],
        },
        {
          hidden: !server.hasOwnerPrivileges,
          entries: [
            {
              icon: (
                <Symbol size={20} color="var(--md-sys-color-error)">
                  delete
                </Symbol>
              ),
              title: (
                <ColouredText colour="var(--md-sys-color-error)">
                  <Trans>Delete Server</Trans>
                </ColouredText>
              ),
              /**
               * Handle server deletion request
               */
              onClick() {
                openModal({
                  type: "delete_server",
                  server,
                  onDelete: () => pop(),
                });
              },
            },
          ],
        },
      ],
    };
  },
};

export default Config;

export type ServerSettingsProps = {
  /**
   * Server
   */
  server: Server;
};

function ServerMembersPanel(props: { server: Server }) {
  const client = useClient();
  const { openModal } = useModals();
  const [query, setQuery] = createSignal("");
  const [loaded, setLoaded] = createSignal(false);

  onMount(() => {
    props.server
      .fetchMembers()
      .catch(() => void 0)
      .finally(() => setLoaded(true));
  });

  const members = () => {
    loaded();
    const q = query().trim().toLowerCase();
    return [...client().serverMembers.values()]
      .filter((m) => m.id.server === props.server.id)
      .filter((m) => {
        if (!q) return true;
        const name = (m.displayName ?? m.user?.displayName ?? m.user?.username ?? "").toLowerCase();
        const uname = (m.user?.username ?? "").toLowerCase();
        return name.includes(q) || uname.includes(q);
      });
  };

  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "10px" }}>
      <div style={{ display: "flex", "align-items": "center", "justify-content": "space-between", gap: "10px", "flex-wrap": "wrap" }}>
        <div style={{ color: "#949ba4", "font-size": "12px" }}>
          {members().length} members in <strong style={{ color: "#f2f3f5" }}>{props.server.name}</strong>
        </div>
        <input
          type="text"
          placeholder="Search members..."
          value={query()}
          onInput={(e) => setQuery(e.currentTarget.value)}
          style={{
            padding: "6px 10px",
            "border-radius": "6px",
            border: "1px solid #1e1f22",
            background: "#050506",
            color: "#f2f3f5",
            "font-size": "12px",
            outline: "none",
            width: "210px",
          }}
        />
      </div>
      <Show
        when={members().length > 0}
        fallback={
          <div style={{ padding: "14px", "border-radius": "8px", background: "#0b0c0e", border: "1px solid #1e1f22", color: "#949ba4", "font-size": "12px" }}>
            No matching members found.
          </div>
        }
      >
        <For each={members()}>
          {(m) => (
            <div
              style={{
                display: "flex",
                "align-items": "center",
                "justify-content": "space-between",
                gap: "10px",
                padding: "8px 10px",
                "border-radius": "8px",
                background: "#0b0c0e",
                border: "1px solid #1e1f22",
              }}
            >
              <div style={{ display: "flex", "align-items": "center", gap: "10px", "min-width": 0, flex: 1 }}>
                <Avatar
                  size={32}
                  src={m.user?.animatedAvatarURL || m.user?.avatarURL || undefined}
                  fallback={m.user?.username}
                />
                <div style={{ "min-width": 0, flex: 1 }}>
                  <div style={{ color: "#f2f3f5", "font-size": "13px", "font-weight": 600, overflow: "hidden", "text-overflow": "ellipsis", "white-space": "nowrap" }}>
                    {m.displayName ?? m.user?.displayName ?? m.user?.username}
                  </div>
                  <div style={{ color: "#949ba4", "font-size": "11px" }}>
                    @{m.user?.username} · {m.orderedRoles.length} roles
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (m.user) {
                    openModal({ type: "user_profile", user: m.user, member: m });
                  }
                }}
                style={{
                  padding: "5px 10px",
                  "border-radius": "6px",
                  border: "1px solid #26272b",
                  background: "#111215",
                  color: "#dbdee1",
                  "font-size": "11px",
                  "font-weight": 600,
                  cursor: "pointer",
                }}
              >
                Profile
              </button>
            </div>
          )}
        </For>
      </Show>
    </div>
  );
}

function ServerEngagementSettings(props: { server: Server }) {
  const key = (k: string) => `hina_srv_eng_${props.server.id}_${k}`;
  const getBool = (k: string, def = true) => {
    const v = localStorage.getItem(key(k));
    return v === null ? def : v === "1";
  };
  const [defaultNotif, setDefaultNotif] = createSignal(
    localStorage.getItem(key("default_notif")) || "mentions",
  );
  const [sysChannel, setSysChannel] = createSignal(
    localStorage.getItem(key("sys_channel")) || props.server.channels[0]?.id || "",
  );
  const [inactiveChannel, setInactiveChannel] = createSignal(
    localStorage.getItem(key("inactive_channel")) || "",
  );
  const [inactiveTimeout, setInactiveTimeout] = createSignal(
    localStorage.getItem(key("inactive_timeout")) || "300",
  );

  const textChannels = () =>
    props.server.channels.filter((c) => c.type === "TextChannel");
  const voiceChannels = () => props.server.channels.filter((c) => c.isVoice);

  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "14px" }}>
      <div style={{ padding: "12px 14px", "border-radius": "8px", background: "#0a0a0c", border: "1px solid #1e1f22", color: "#949ba4", "font-size": "12px" }}>
        Configure Discord-style System Messages, Activity Feed, Default Notifications, Inactive Timeout, and Server Widget for <strong style={{ color: "#f2f3f5" }}>{props.server.name}</strong>.
      </div>

      <div style={{ display: "flex", "flex-direction": "column", gap: "6px", padding: "12px", "border-radius": "8px", background: "#0b0c0e", border: "1px solid #1e1f22" }}>
        <div style={{ "font-size": "11px", "font-weight": 700, "text-transform": "uppercase", color: "#949ba4" }}>
          System Messages Channel
        </div>
        <select
          value={sysChannel()}
          onChange={(e) => {
            setSysChannel(e.currentTarget.value);
            localStorage.setItem(key("sys_channel"), e.currentTarget.value);
          }}
          style={{ padding: "7px 10px", "border-radius": "6px", border: "1px solid #1e1f22", background: "#050506", color: "#f2f3f5", "font-size": "13px" }}
        >
          <For each={textChannels()}>
            {(ch) => <option value={ch.id}># {ch.name}</option>}
          </For>
        </select>
      </div>

      {[
        { k: "sys_welcome", label: "Send a random welcome message when someone joins", def: true },
        { k: "sys_sticker", label: "Prompt members to reply to welcome messages with a sticker", def: true },
        { k: "sys_boost", label: "Send a message when someone boosts this server", def: true },
        { k: "sys_tips", label: "Send helpful tips for server setup", def: true },
        { k: "activity_feed", label: "Display activity feed in this server", def: true },
        { k: "server_widget", label: "Enable server widget", def: false },
      ].map((item) => (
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
          <span>{item.label}</span>
          <input
            type="checkbox"
            checked={getBool(item.k, item.def)}
            onChange={(e) =>
              localStorage.setItem(key(item.k), e.currentTarget.checked ? "1" : "0")
            }
          />
        </label>
      ))}

      <div style={{ display: "flex", "flex-direction": "column", gap: "8px", padding: "12px", "border-radius": "8px", background: "#0b0c0e", border: "1px solid #1e1f22" }}>
        <div style={{ "font-size": "11px", "font-weight": 700, "text-transform": "uppercase", color: "#949ba4" }}>
          Default Notification Settings
        </div>
        {[
          { id: "all", label: "All Messages" },
          { id: "mentions", label: "Only @mentions" },
        ].map((opt) => (
          <label style={{ display: "flex", "align-items": "center", gap: "8px", color: "#dbdee1", "font-size": "13px", cursor: "pointer" }}>
            <input
              type="radio"
              name={`eng-notif-${props.server.id}`}
              checked={defaultNotif() === opt.id}
              onChange={() => {
                setDefaultNotif(opt.id);
                localStorage.setItem(key("default_notif"), opt.id);
              }}
            />
            <span>{opt.label}</span>
          </label>
        ))}
      </div>

      <div style={{ display: "grid", "grid-template-columns": "1fr 1fr", gap: "10px", padding: "12px", "border-radius": "8px", background: "#0b0c0e", border: "1px solid #1e1f22" }}>
        <div style={{ display: "flex", "flex-direction": "column", gap: "6px" }}>
          <div style={{ "font-size": "11px", "font-weight": 700, "text-transform": "uppercase", color: "#949ba4" }}>
            Inactive Channel
          </div>
          <select
            value={inactiveChannel()}
            onChange={(e) => {
              setInactiveChannel(e.currentTarget.value);
              localStorage.setItem(key("inactive_channel"), e.currentTarget.value);
            }}
            style={{ padding: "7px 10px", "border-radius": "6px", border: "1px solid #1e1f22", background: "#050506", color: "#f2f3f5", "font-size": "13px" }}
          >
            <option value="">No Inactive Channel</option>
            <For each={voiceChannels()}>
              {(ch) => <option value={ch.id}>{ch.name}</option>}
            </For>
          </select>
        </div>
        <div style={{ display: "flex", "flex-direction": "column", gap: "6px" }}>
          <div style={{ "font-size": "11px", "font-weight": 700, "text-transform": "uppercase", color: "#949ba4" }}>
            Inactive Timeout
          </div>
          <select
            value={inactiveTimeout()}
            onChange={(e) => {
              setInactiveTimeout(e.currentTarget.value);
              localStorage.setItem(key("inactive_timeout"), e.currentTarget.value);
            }}
            style={{ padding: "7px 10px", "border-radius": "6px", border: "1px solid #1e1f22", background: "#050506", color: "#f2f3f5", "font-size": "13px" }}
          >
            <option value="60">1 minute</option>
            <option value="300">5 minutes</option>
            <option value="900">15 minutes</option>
            <option value="1800">30 minutes</option>
            <option value="3600">1 hour</option>
          </select>
        </div>
      </div>
    </div>
  );
}
