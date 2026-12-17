import { BiRegularCheckCircle, BiSolidCheckCircle } from "solid-icons/bi";
import {
  Accessor,
  JSX,
  Match,
  Show,
  Switch,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
} from "solid-js";

import { useLingui } from "@lingui/solid/macro";
import type { Channel, Server, ServerFlags } from "@stoat/lib";
import { styled } from "styled-system/jsx";

import { getChannelIcon, useDevice } from "@revolt/common";
import { KeybindAction, createKeybind } from "@revolt/keybinds";
import { TextWithEmoji } from "@revolt/markdown";
import { useModals } from "@revolt/modal";
import { useNavigate } from "@revolt/routing";
import {
  isDoubleClickJoinAvailable,
  shouldJoinOnDoubleClick,
  useVoice,
} from "@revolt/rtc";
import { useState } from "@revolt/state";
import {
  Column,
  Draggable,
  Header,
  IconButton,
  MenuButton,
  OverflowingText,
  Row,
  Symbol,
  Tooltip,
  typography,
} from "@revolt/ui";
import { UnreadCallout } from "@revolt/ui/components/features/navigation/UnreadCallout";
import { VoiceChannelPreview } from "@revolt/ui/components/features/voice/VoiceChannelPreview";
import { createDragHandle } from "@revolt/ui/components/utils/Draggable";

import { SidebarBase } from "./common";
import { DiscordUserBar } from "./DiscordUserBar";
import {
  OrderedCategory,
  applyChannelOrdering,
  orderedCategories,
} from "./ordering";
import { ViewAsBanner } from "./ViewAsBanner";

interface Props {
  /**
   * Server to display sidebar for
   */
  server: Server;

  /**
   * Currently selected channel ID
   */
  channelId: string | undefined;

  /**
   * Open server information modal
   */
  openServerInfo: () => void;

  /**
   * Open server settings modal
   */
  openServerSettings: () => void;

  /**
   * Menu generator
   */
  menuGenerator: (target: Server | Channel) => JSX.Directives["floating"];
}

/**
 * Ordered category data returned from server
 */
type CategoryData = OrderedCategory & { channels: Channel[] };

type OrderingEvent =
  | {
      type: "categories";
      ids: string[];
    }
  | {
      type: "category";
      id: string;
      reorderedIds: string[];
      visibleIds: string[];
      moved: boolean;
    };

/**
 * Display server information and channels
 */
export const ServerSidebar = (props: Props) => {
  const navigate = useNavigate();
  const { openModal } = useModals();
  const { isMobile, hasCoarsePointer } = useDevice();

  // Users can manage certain parts of the server individually, regardless of their ManageServer Permission
  const canManageServer = () =>
    props.server.orPermission(
      "ManageServer",
      "ManageCustomisation",
      "ManageRole",
      "ManagePermissions",
    );

  const categories = createMemo<CategoryData[]>(() => {
    const channels = new Map(
      props.server.channels.map((channel) => [channel.id, channel]),
    );

    return orderedCategories(
      props.server.categories,
      props.server.channels.map((channel) => channel.id),
    ).map((category) => ({
      ...category,
      channels: category.channelIds
        .map((id) => channels.get(id)!)
        .filter((channel) => channel),
    }));
  });

  // TODO: this does not filter visible channels at the moment because the state for categories is not stored anywhere
  /** Gets a list of channels that are currently not hidden inside a closed category */
  const visibleChannels = () =>
    categories().flatMap((category) => category.channels);

  // TODO: when navigating channels, we want to add aria-keyshortcuts={localized-shortcut} to the next/previous channels
  // https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Attributes/aria-keyshortcuts
  // TODO: issue warning if nothing is found somehow? warnings can be nicer than flat out not working
  // TODO: we want it to feel smooth when navigating through channels, so we'll want to select channels immediately but not actually navigate until we're done moving through them
  /** Navigates to the channel offset from the current one, wrapping around if needed */
  const navigateChannel = (byOffset: number) => {
    if (props.channelId == null) return;

    const channels = visibleChannels();

    const currentChannelIndex = channels.findIndex(
      (channel) => channel.id === props.channelId,
    );

    // this will wrap the index around
    const nextChannel = channels.at(
      (currentChannelIndex + byOffset) % channels.length,
    );

    if (nextChannel) {
      navigate(`/server/${props.server.id}/channel/${nextChannel.id}`);
    }
  };

  createKeybind(KeybindAction.NAVIGATION_CHANNEL_UP, () => navigateChannel(-1));

  createKeybind(KeybindAction.NAVIGATION_CHANNEL_DOWN, () =>
    navigateChannel(1),
  );

  createKeybind(KeybindAction.CHAT_MARK_SERVER_AS_READ, () => {
    if (props.server.unread) {
      props.server.ack();
    }
  });

  const noOrdering = () =>
    !props.server.havePermission("ManageChannel") || props.server.readOnly;

  const [list, setList] = createSignal<HTMLDivElement>();

  let heldEvent: OrderingEvent & { type: "category" } = null!;
  function handleOrdering(event: OrderingEvent) {
    if (event.type === "category" && event.moved && !heldEvent) {
      heldEvent = event;
      return;
    }

    if (event.type === "categories") {
      const ids = event.ids.filter((id) => id !== "default");

      props.server.edit({
        categories: ["default", ...ids]
          .map((id) => categories().find((category) => category.id === id)!)
          .filter((category) => category)
          .map(({ id, title, channelIds }) => ({
            id,
            title,
            channels: channelIds,
          })),
      });
    } else {
      props.server.edit({
        categories: categories().map(({ id, title, channelIds }) => {
          const reordered =
            heldEvent?.id === id
              ? heldEvent
              : event.id === id
                ? event
                : undefined;

          return {
            id,
            title,
            channels: reordered
              ? applyChannelOrdering(
                  channelIds,
                  reordered.visibleIds,
                  reordered.reorderedIds,
                )
              : channelIds,
          };
        }),
      });

      heldEvent = null!;
    }
  }

  const [serverMenuOpen, setServerMenuOpen] = createSignal(false);

  return (
    <SidebarBase
      class="channel_bar server"
      style={{ position: "relative" }}
      use:floating={props.menuGenerator(props.server)}
    >
      <Switch
        fallback={
          <Header
            placement="secondary"
            style={{
              cursor: "pointer",
              height: "48px",
              "min-height": "48px",
              "border-bottom": "1px solid #1e1f22",
            }}
            onClick={() => setServerMenuOpen((v) => !v)}
          >
            <ServerInfo
              server={props.server}
              canManageServer={canManageServer()}
              menuOpen={serverMenuOpen()}
            />
          </Header>
        }
      >
        <Match when={props.server.banner}>
          <Header
            image
            placement="secondary"
            style={{
              background: `url('${props.server.bannerURL}')`,
              "background-size": "cover",
              "background-position": "center",
              height: "135px",
              "min-height": "135px",
              cursor: "pointer",
            }}
            onClick={() => setServerMenuOpen((v) => !v)}
          >
            <ServerInfo
              server={props.server}
              canManageServer={canManageServer()}
              menuOpen={serverMenuOpen()}
            />
          </Header>
        </Match>
      </Switch>
      <Show when={serverMenuOpen()}>
        <ServerHeaderDropdown
          server={props.server}
          canManageServer={canManageServer()}
          openServerInfo={props.openServerInfo}
          openServerSettings={props.openServerSettings}
          onClose={() => setServerMenuOpen(false)}
        />
      </Show>
      <ViewAsBanner server={props.server} />
      <ChannelList>
        <UnreadCallout list={list} />
        <div
          ref={setList}
          use:invisibleScrollable
          style={{ height: "100%" }}
          use:floating={props.menuGenerator(props.server)}
        >
          <div style={{ padding: "8px 8px 4px", display: "flex", "flex-direction": "column", gap: "2px" }}>
            <button
              type="button"
              onClick={() =>
                openModal({
                  type: "settings",
                  config: "server",
                  context: { server: props.server, page: "boost_perks" } as never,
                })
              }
              style={{
                display: "flex",
                "flex-direction": "column",
                gap: "5px",
                padding: "7px 8px",
                "border-radius": "6px",
                border: "1px solid #1e1f22",
                background: "#0a0a0c",
                color: "#f2f3f5",
                cursor: "pointer",
                "text-align": "left",
                "margin-bottom": "4px",
              }}
            >
              <div style={{ display: "flex", "align-items": "center", "justify-content": "space-between", width: "100%", "font-size": "12px", "font-weight": 600 }}>
                <span style={{ display: "inline-flex", "align-items": "center", gap: "5px" }}>
                  <Symbol size={14} fill style={{ color: "#f47fff" }}>diamond</Symbol>
                  Boost Goal
                </span>
                <span style={{ color: "#949ba4", "font-size": "11px" }}>2/36 Boosts</span>
              </div>
              <div style={{ width: "100%", height: "4px", "border-radius": "9999px", background: "#1e1f22", overflow: "hidden" }}>
                <div style={{ width: "12%", height: "100%", background: "linear-gradient(90deg, #949cf7, #f47fff)" }} />
              </div>
            </button>
            <button
              type="button"
              onClick={() =>
                openModal({
                  type: "settings",
                  config: "server",
                  context: { server: props.server, page: "roles" } as never,
                })
              }
              style={{
                display: "flex",
                "align-items": "center",
                gap: "8px",
                padding: "5px 8px",
                "border-radius": "6px",
                border: "none",
                background: "transparent",
                color: "#949ba4",
                "font-size": "14px",
                "font-weight": 500,
                cursor: "pointer",
                "text-align": "left",
              }}
            >
              <Symbol size={18}>checklist</Symbol>
              <span>Channels &amp; Roles</span>
            </button>
            <button
              type="button"
              onClick={() =>
                openModal({
                  type: "settings",
                  config: "server",
                  context: { server: props.server, page: "engagement" } as never,
                })
              }
              style={{
                display: "flex",
                "align-items": "center",
                gap: "8px",
                padding: "5px 8px",
                "border-radius": "6px",
                border: "none",
                background: "transparent",
                color: "#949ba4",
                "font-size": "14px",
                "font-weight": 500,
                cursor: "pointer",
                "text-align": "left",
              }}
            >
              <Symbol size={18}>event</Symbol>
              <span>Events</span>
            </button>
            <button
              type="button"
              onClick={() =>
                openModal({
                  type: "settings",
                  config: "server",
                  context: { server: props.server, page: "boost_perks" } as never,
                })
              }
              style={{
                display: "flex",
                "align-items": "center",
                gap: "8px",
                padding: "5px 8px",
                "border-radius": "6px",
                border: "none",
                background: "transparent",
                color: "#949ba4",
                "font-size": "14px",
                "font-weight": 500,
                cursor: "pointer",
                "text-align": "left",
              }}
            >
              <Symbol size={18}>diamond</Symbol>
              <span>Server Boosts</span>
            </button>
            <button
              type="button"
              onClick={() =>
                openModal({
                  type: "settings",
                  config: "server",
                  context: { server: props.server, page: "members" } as never,
                })
              }
              style={{
                display: "flex",
                "align-items": "center",
                gap: "8px",
                padding: "5px 8px",
                "border-radius": "6px",
                border: "none",
                background: "transparent",
                color: "#949ba4",
                "font-size": "14px",
                "font-weight": 500,
                cursor: "pointer",
                "text-align": "left",
              }}
            >
              <Symbol size={18}>group</Symbol>
              <span>Members</span>
            </button>
            <div style={{ height: "1px", background: "#18191c", margin: "4px 4px" }} />
          </div>
          <Show
            when={categories().find((category) => category.id === "default")}
          >
            {(category) => (
              <Category
                server={props.server}
                category={category()}
                channelId={props.channelId}
                menuGenerator={props.menuGenerator}
                dragDisabled={() => true}
                setDragDisabled={() => void 0}
                noOrdering={noOrdering}
                handleOrdering={handleOrdering}
              />
            )}
          </Show>
          <Draggable
            dragHandles
            dropIndicator
            type="category"
            //TODO - No channel ordering on mobile due to usability issue
            //Consider adding a way to enable reordering with dragHandles in server settings
            disabled={isMobile || hasCoarsePointer || noOrdering()}
            items={categories().filter((category) => category.id !== "default")}
            onChange={(ids) => handleOrdering({ type: "categories", ids })}
          >
            {(entry) => (
              <Category
                server={props.server}
                category={entry.item}
                channelId={props.channelId}
                menuGenerator={props.menuGenerator}
                dragDisabled={entry.dragDisabled}
                setDragDisabled={entry.setDragDisabled}
                noOrdering={noOrdering}
                handleOrdering={handleOrdering}
              />
            )}
          </Draggable>
        </div>
      </ChannelList>
      <DiscordUserBar />
    </SidebarBase>
  );
};

const ChannelList = styled("div", {
  base: {
    position: "relative",
    flexGrow: 1,
    minHeight: 0,
    marginBottom: "var(--gap-md)",
  },
});

/**
 * Server Information
 */
function ServerInfo(props: {
  server: Server;
  canManageServer: boolean;
  menuOpen: boolean;
}) {
  const { openModal } = useModals();
  const inviteChannel = () =>
    props.server.channels.find((channel) =>
      channel.havePermission("InviteOthers"),
    );

  return (
    <Row align grow minWidth={0} gap="sm">
      <Show when={!props.server.flags}>
        <Symbol size={15} fill style={{ color: "#949cf7", "flex-shrink": 0 }}>
          verified_user
        </Symbol>
      </Show>
      <ServerBadge flags={props.server.flags} />
      <ServerName>
        <TextWithEmoji content={props.server.name} />
      </ServerName>
      <Show when={inviteChannel()}>
        {(ch) => (
          <button
            type="button"
            title="Invite to Server"
            onClick={(e) => {
              e.stopPropagation();
              openModal({ type: "create_invite", channel: ch() });
            }}
            style={{
              background: "transparent",
              border: "none",
              color: "#b5bac1",
              padding: "2px",
              display: "inline-flex",
              "align-items": "center",
              cursor: "pointer",
              "flex-shrink": 0,
            }}
          >
            <Symbol size={17}>person_add</Symbol>
          </button>
        )}
      </Show>
      <Symbol size={20} fill>
        {props.menuOpen ? "close" : "keyboard_arrow_down"}
      </Symbol>
    </Row>
  );
}

/**
 * Discord-style Server Header Dropdown Menu
 */
function ServerHeaderDropdown(props: {
  server: Server;
  canManageServer: boolean;
  openServerInfo: () => void;
  openServerSettings: () => void;
  onClose: () => void;
}) {
  const { openModal } = useModals();
  let menuRef!: HTMLDivElement;

  createEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef && !menuRef.contains(e.target as Node)) {
        props.onClose();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") props.onClose();
    };
    setTimeout(() => {
      window.addEventListener("mousedown", onPointerDown);
      window.addEventListener("keydown", onKeyDown);
    }, 0);
    onCleanup(() => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    });
  });

  const inviteChannel = () =>
    props.server.channels.find((channel) =>
      channel.havePermission("InviteOthers"),
    );

  const canCreateChannel = () =>
    props.server.hasOwnerPrivileges ||
    props.server.havePermission("ManageChannel");

  const canCreateCategory = () =>
    props.server.hasOwnerPrivileges ||
    props.server.havePermission("ManageServer");

  const canEditIdentity = () =>
    props.server.member &&
    (props.server.havePermission("ChangeNickname") ||
      props.server.havePermission("ChangeAvatar"));

  const itemStyle: JSX.CSSProperties = {
    display: "flex",
    "align-items": "center",
    "justify-content": "space-between",
    width: "100%",
    padding: "7px 10px",
    "border-radius": "4px",
    border: "none",
    background: "transparent",
    color: "#dbdee1",
    "font-size": "13px",
    "font-weight": "500",
    cursor: "pointer",
    "text-align": "left",
  };

  return (
    <div
      ref={menuRef}
      style={{
        position: "absolute",
        top: "52px",
        left: "10px",
        right: "10px",
        "z-index": "50",
        background: "#0b0c0e",
        border: "1px solid #1e1f22",
        "border-radius": "6px",
        padding: "6px",
        "box-shadow": "0 8px 24px rgba(0, 0, 0, 0.7)",
        display: "flex",
        "flex-direction": "column",
        gap: "2px",
      }}
    >
      <Show when={inviteChannel()}>
        {(channel) => (
          <button
            type="button"
            style={{ ...itemStyle, color: "#949cf7", "font-weight": "600" }}
            onMouseEnter={(e) =>
              (e.currentTarget.style.background = "#5865f2",
              e.currentTarget.style.color = "#ffffff")
            }
            onMouseLeave={(e) =>
              (e.currentTarget.style.background = "transparent",
              e.currentTarget.style.color = "#949cf7")
            }
            onClick={() => {
              props.onClose();
              openModal({ type: "create_invite", channel: channel() });
            }}
          >
            <span>Invite People</span>
            <Symbol size={16}>person_add</Symbol>
          </button>
        )}
      </Show>

      <Show when={props.canManageServer}>
        <button
          type="button"
          style={itemStyle}
          onMouseEnter={(e) =>
            (e.currentTarget.style.background = "#5865f2",
            e.currentTarget.style.color = "#ffffff")
          }
          onMouseLeave={(e) =>
            (e.currentTarget.style.background = "transparent",
            e.currentTarget.style.color = "#dbdee1")
          }
          onClick={() => {
            props.onClose();
            props.openServerSettings();
          }}
        >
          <span>Server Settings</span>
          <Symbol size={16}>settings</Symbol>
        </button>
      </Show>

      <Show when={canCreateChannel()}>
        <button
          type="button"
          style={itemStyle}
          onMouseEnter={(e) =>
            (e.currentTarget.style.background = "#5865f2",
            e.currentTarget.style.color = "#ffffff")
          }
          onMouseLeave={(e) =>
            (e.currentTarget.style.background = "transparent",
            e.currentTarget.style.color = "#dbdee1")
          }
          onClick={() => {
            props.onClose();
            openModal({ type: "create_channel", server: props.server });
          }}
        >
          <span>Create Channel</span>
          <Symbol size={16}>add_circle</Symbol>
        </button>
      </Show>

      <Show when={canCreateCategory()}>
        <button
          type="button"
          style={itemStyle}
          onMouseEnter={(e) =>
            (e.currentTarget.style.background = "#5865f2",
            e.currentTarget.style.color = "#ffffff")
          }
          onMouseLeave={(e) =>
            (e.currentTarget.style.background = "transparent",
            e.currentTarget.style.color = "#dbdee1")
          }
          onClick={() => {
            props.onClose();
            openModal({ type: "create_category", server: props.server });
          }}
        >
          <span>Create Category</span>
          <Symbol size={16}>create_new_folder</Symbol>
        </button>
      </Show>

      <div
        style={{
          height: "1px",
          background: "#1e1f22",
          margin: "4px 2px",
        }}
      />

      <Show when={canEditIdentity()}>
        <button
          type="button"
          style={itemStyle}
          onMouseEnter={(e) =>
            (e.currentTarget.style.background = "#5865f2",
            e.currentTarget.style.color = "#ffffff")
          }
          onMouseLeave={(e) =>
            (e.currentTarget.style.background = "transparent",
            e.currentTarget.style.color = "#dbdee1")
          }
          onClick={() => {
            props.onClose();
            openModal({
              type: "server_identity",
              member: props.server.member!,
            });
          }}
        >
          <span>Edit Server Profile</span>
          <Symbol size={16}>edit</Symbol>
        </button>
      </Show>

      <button
        type="button"
        style={itemStyle}
        onMouseEnter={(e) =>
          (e.currentTarget.style.background = "#5865f2",
          e.currentTarget.style.color = "#ffffff")
        }
        onMouseLeave={(e) =>
          (e.currentTarget.style.background = "transparent",
          e.currentTarget.style.color = "#dbdee1")
        }
        onClick={() => {
          props.onClose();
          props.openServerInfo();
        }}
      >
        <span>Server Info</span>
        <Symbol size={16}>info</Symbol>
      </button>

      <button
        type="button"
        style={itemStyle}
        onMouseEnter={(e) =>
          (e.currentTarget.style.background = "#5865f2",
          e.currentTarget.style.color = "#ffffff")
        }
        onMouseLeave={(e) =>
          (e.currentTarget.style.background = "transparent",
          e.currentTarget.style.color = "#dbdee1")
        }
        onClick={() => {
          navigator.clipboard?.writeText(props.server.id).catch(() => void 0);
          props.onClose();
        }}
      >
        <span>Copy Server ID</span>
        <Symbol size={16}>content_copy</Symbol>
      </button>

      <Show when={!props.server.owner?.self}>
        <div
          style={{
            height: "1px",
            background: "#1e1f22",
            margin: "4px 2px",
          }}
        />
        <button
          type="button"
          style={{ ...itemStyle, color: "#f23f42" }}
          onMouseEnter={(e) =>
            (e.currentTarget.style.background = "#da373c",
            e.currentTarget.style.color = "#ffffff")
          }
          onMouseLeave={(e) =>
            (e.currentTarget.style.background = "transparent",
            e.currentTarget.style.color = "#f23f42")
          }
          onClick={() => {
            props.onClose();
            openModal({ type: "leave_server", server: props.server });
          }}
        >
          <span>Leave Server</span>
          <Symbol size={16}>logout</Symbol>
        </button>
      </Show>
    </div>
  );
}

/**
 * Server name
 */
const ServerName = styled("a", {
  base: {
    flexGrow: 1,
    minWidth: 0,

    overflow: "hidden",
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
  },
});

/**
 * Server badge
 */
function ServerBadge(props: { flags: ServerFlags }) {
  const { t } = useLingui();

  return (
    <Show when={props.flags}>
      <Tooltip
        content={props.flags === 1 ? t`Official Server` : t`Verified`}
        placement="top"
      >
        {props.flags === 1 ? (
          <BiSolidCheckCircle size={12} />
        ) : (
          <BiRegularCheckCircle size={12} />
        )}
      </Tooltip>
    </Show>
  );
}

/**
 * Single category entry
 */
function Category(
  props: {
    server: Server;
    category: CategoryData;
    channelId: string | undefined;
    noOrdering: Accessor<boolean>;
    handleOrdering: (event: OrderingEvent) => void;
  } & Pick<Props, "menuGenerator"> & {
      dragDisabled: Accessor<boolean>;
      setDragDisabled: (value: boolean) => void;
    },
) {
  const state = useState();
  const isOpen = () => state.layout.getSectionState(props.category.id, true);
  const { isMobile, hasCoarsePointer } = useDevice();

  const channels = createMemo(() =>
    props.category.channels.filter(
      (channel) =>
        props.category.id === "default" ||
        isOpen() ||
        channel.unread ||
        channel.id === props.channelId,
    ),
  );

  return (
    <CategorySection>
      <Show when={props.category.id !== "default"}>
        <div use:floating={props.menuGenerator(props.category as never)}>
          <CategoryBase
            open={isOpen()}
            onClick={() => {
              state.layout.toggleSectionState(props.category.id, true);
            }}
            {...createDragHandle(props.dragDisabled, props.setDragDisabled)}
          >
            {props.category.title}
            <Symbol size={12} fill>
              chevron_right
            </Symbol>
          </CategoryBase>
        </div>
      </Show>
      <Draggable
        dropIndicator
        type="channels"
        items={channels()}
        onChange={(reorderedIds) => {
          const current = channels();
          props.handleOrdering({
            type: "category",
            id: props.category.id,
            reorderedIds,
            visibleIds: current.map((channel) => channel.id),
            moved: reorderedIds.length !== current.length,
          });
        }}
        //TODO - No channel ordering on mobile due to usability issue
        //Consider adding a way to enable reordering with dragHandles in server settings
        disabled={
          isMobile || hasCoarsePointer || props.noOrdering() || !isOpen()
        }
        minimumDropAreaHeight="42px"
      >
        {(entry) => (
          <Entry
            channel={entry.item}
            active={entry.item.id === props.channelId}
            menuGenerator={props.menuGenerator}
          />
        )}
      </Draggable>
    </CategorySection>
  );
}

const CategorySection = styled("div", {
  base: {
    display: "flex",
    gap: "var(--gap-sm)",
    flexDirection: "column",
    paddingBlock: "var(--gap-sm)",
    borderRadius: "var(--borderRadius-sm)",
    background: "var(--md-sys-color-surface-container-low)",

    "&:first-child": {
      paddingTop: 0,
    },
  },
});

/**
 * Category title styling
 */
const CategoryBase = styled("div", {
  base: {
    display: "flex",
    alignItems: "center",
    gap: "var(--gap-sm)",

    padding: "0 var(--gap-sm)",
    paddingLeft: "calc(var(--gap-lg) + 5px)",
    paddingBlock: "var(--gap-sm)",

    cursor: "pointer",
    userSelect: "none",
    transition: "var(--transitions-fast) all",

    "--color": "var(--md-sys-color-on-surface)",
    color: "var(--color)",
    fill: "var(--color)",

    ...typography.raw({ class: "label", size: "small" }),
    fontSize: "13px",

    "&:hover": {
      "--color": "var(--md-sys-color-on-surface-variant)",
    },

    "& .material-symbols-outlined": {
      transition: "var(--transitions-fast) transform",
    },
  },
  variants: {
    open: {
      true: {
        "& .material-symbols-outlined": {
          transform: "rotateZ(90deg)",
        },
      },
    },
  },
});

/**
 * Server channel entry
 */
function Entry(
  props: { channel: Channel; active: boolean } & Pick<Props, "menuGenerator">,
) {
  const state = useState();
  const voice = useVoice();
  const { openModal } = useModals();
  const { isMobile, hasCoarsePointer } = useDevice();

  const canEditChannel = createMemo(() =>
    (["ManageChannel", "ManagePermissions", "ManageWebhooks"] as const).some(
      (perm) => props.channel.server?.havePermission(perm),
    ),
  );

  const canInvite = createMemo(() =>
    props.channel.server?.havePermission("InviteOthers"),
  );

  const alertState = createMemo(
    () =>
      !props.active &&
      props.channel.unread &&
      (props.channel.mentions?.size || true),
  );

  const inCall = () => props.channel.id === voice.channel()?.id;
  const [vcStatus, setVcStatus] = createSignal(
    localStorage.getItem(`hina_vc_status_${props.channel.id}`) || "",
  );
  const [editingVcStatus, setEditingVcStatus] = createSignal(false);

  /**
   * Join the voice channel on double click, if enabled in voice settings
   */
  const joinOnDoubleClick = () => {
    const shouldJoin = shouldJoinOnDoubleClick({
      available: isDoubleClickJoinAvailable({ isMobile, hasCoarsePointer }),
      enabled: state.voice.joinOnDoubleClick,
      isVoice: props.channel.isVoice,
      inCall: inCall(),
      canConnect: props.channel.havePermission("Connect"),
    });

    if (shouldJoin) voice.connect(props.channel);
  };

  const attentionState = createMemo(() =>
    props.active
      ? "selected"
      : inCall()
        ? "active"
        : state.notifications.isChannelMuted(props.channel)
          ? "muted"
          : props.channel.unread
            ? "active"
            : "normal",
  );

  return (
    <Column gap="sm">
      <MenuButton
        href={`/server/${props.channel.serverId}/channel/${props.channel.id}`}
        use:floating={props.menuGenerator(props.channel)}
        onDblClick={joinOnDoubleClick}
        size="normal"
        data-unread={props.channel.unread ? "" : undefined}
        data-mentions={props.channel.mentions?.size || undefined}
        alert={alertState()}
        attention={attentionState()}
        icon={
          <>
            <Symbol
              color={inCall() ? "#23a55a" : undefined}
            >
              {getChannelIcon(props.channel)}
            </Symbol>
            <Show when={props.channel.icon}>
              <ChannelIcon
                src={props.channel.iconURL}
                css={{ marginEnd: "0.2em" }}
              />
            </Show>
          </>
        }
        actions={
          <Show when={!isMobile}>
            <Show when={canInvite()}>
              <a
                use:floating={{
                  tooltip: { placement: "top", content: "Create Invite" },
                }}
                onClick={(e) => {
                  e.preventDefault();
                  openModal({
                    type: "create_invite",
                    channel: props.channel,
                  });
                }}
              >
                <Symbol size={16} fill>
                  person_add
                </Symbol>
              </a>
            </Show>
            <Show when={canEditChannel()}>
              <a
                use:floating={{
                  tooltip: { placement: "top", content: "Edit Channel" },
                }}
                onClick={(e) => {
                  e.preventDefault();
                  openModal({
                    type: "settings",
                    config: "channel",
                    context: props.channel,
                  });
                }}
              >
                <Symbol size={16} fill>
                  settings
                </Symbol>
              </a>
            </Show>
          </Show>
        }
      >
        <OverflowingText>
          <TextWithEmoji content={props.channel.name!} />
        </OverflowingText>
      </MenuButton>

      <Show when={inCall()}>
        <div style={{ padding: "0 12px 2px 34px" }}>
          <Show
            when={editingVcStatus()}
            fallback={
              <button
                type="button"
                onClick={() => setEditingVcStatus(true)}
                style={{
                  background: "transparent",
                  border: "none",
                  padding: "2px 4px",
                  color: vcStatus() ? "#dbdee1" : "#949ba4",
                  "font-size": "12px",
                  display: "inline-flex",
                  "align-items": "center",
                  gap: "4px",
                  cursor: "pointer",
                }}
              >
                <Symbol size={13}>edit</Symbol>
                <span>{vcStatus() || "Set a Channel Status"}</span>
              </button>
            }
          >
            <input
              type="text"
              placeholder="Set a Channel Status..."
              value={vcStatus()}
              autofocus
              onInput={(e) => {
                setVcStatus(e.currentTarget.value);
                localStorage.setItem(
                  `hina_vc_status_${props.channel.id}`,
                  e.currentTarget.value,
                );
              }}
              onBlur={() => setEditingVcStatus(false)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === "Escape") {
                  setEditingVcStatus(false);
                }
              }}
              style={{
                width: "100%",
                padding: "3px 6px",
                "border-radius": "4px",
                border: "1px solid #5865f2",
                background: "#050506",
                color: "#f2f3f5",
                "font-size": "12px",
                outline: "none",
              }}
            />
          </Show>
        </div>
      </Show>

      <VoiceChannelPreview channel={props.channel} />
    </Column>
  );
}

/**
 * Channel icon styling
 */
const ChannelIcon = styled("img", {
  base: {
    width: "16px",
    height: "16px",
    objectFit: "contain",
  },
});
