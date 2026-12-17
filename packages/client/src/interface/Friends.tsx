import {
  Accessor,
  JSX,
  Match,
  Show,
  Switch,
  createMemo,
  createSignal,
  splitProps,
} from "solid-js";

import { Trans, useLingui } from "@lingui/solid/macro";
import { VirtualContainer } from "@minht11/solid-virtual-container";
import type { User } from "@stoat/lib";
import { styled } from "styled-system/jsx";

import { UserContextMenu } from "@revolt/app";
import { useClient } from "@revolt/client";
import { loadServerTag } from "../../components/app/interface/settings/server/ServerTag";
import { useModals } from "@revolt/modal";
import { useNavigate } from "@revolt/routing";
import {
  Avatar,
  Badge,
  Deferred,
  Header,
  IconButton,
  List,
  ListItem,
  ListSubheader,
  NavigationRail,
  NavigationRailItem,
  OverflowingText,
  UserStatus,
  main,
} from "@revolt/ui";
import { Symbol } from "@revolt/ui/components/utils/Symbol";

import { HeaderIcon } from "./common/CommonHeader";

/**
 * Base layout of the friends page
 */
const Base = styled("div", {
  base: {
    width: "100%",
    display: "flex",
    flexDirection: "column",

    "& .FriendsList": {
      height: "100%",
      paddingInline: "var(--gap-lg)",
    },
  },
});

/**
 * Friends menu
 */
export function Friends() {
  const { t } = useLingui();
  const client = useClient();
  const { openModal } = useModals();

  /**
   * Reference to the parent scroll container
   */
  let scrollTargetElement!: HTMLDivElement;

  /**
   * Signal required for reacting to ref changes
   */
  const targetSignal = () => scrollTargetElement;

  /**
   * Generate lists of all users
   */
  const lists = createMemo(() => {
    const list = client()!.users.toList();

    const friends = list
      .filter((user) => user.relationship === "Friend")
      .sort((a, b) => a.displayName.localeCompare(b.displayName));

    return {
      friends,
      online: friends.filter((user) => user.online),
      incoming: list
        .filter((user) => user.relationship === "Incoming")
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
      outgoing: list
        .filter((user) => user.relationship === "Outgoing")
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
      blocked: list
        .filter((user) => user.relationship === "Blocked")
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    };
  });

  const pending = () => {
    const incoming = lists().incoming;
    return incoming.length > 99 ? "99+" : incoming.length;
  };

  const [page, setPage] = createSignal("online");
  const [query, setQuery] = createSignal("");

  const filterUsers = (users: User[]) => {
    const q = query().trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q),
    );
  };

  return (
    <Base>
      <Header placement="primary">
        <HeaderIcon>
          <Symbol>group</Symbol>
        </HeaderIcon>
        <Trans>Friends</Trans>
        <div class="discord-friends-tabs">
          <button
            type="button"
            class={`discord-friends-tab ${page() === "online" ? "active" : ""}`}
            onClick={() => setPage("online")}
          >
            <Trans>Online</Trans>
          </button>
          <button
            type="button"
            class={`discord-friends-tab ${page() === "all" ? "active" : ""}`}
            onClick={() => setPage("all")}
          >
            <Trans>All</Trans>
          </button>
          <button
            type="button"
            class={`discord-friends-tab ${page() === "pending" ? "active" : ""}`}
            onClick={() => setPage("pending")}
          >
            <Trans>Pending</Trans>
            <Show when={pending()}>
              <span class="discord-friends-badge">{pending()}</span>
            </Show>
          </button>
          <button
            type="button"
            class={`discord-friends-tab ${page() === "blocked" ? "active" : ""}`}
            onClick={() => setPage("blocked")}
          >
            <Trans>Blocked</Trans>
          </button>
          <button
            type="button"
            class="discord-friends-add-btn"
            onClick={() =>
              openModal({
                type: "add_friend",
                client: client(),
              })
            }
          >
            <Trans>Add Friend</Trans>
          </button>
        </div>
      </Header>

      <main class={main()}>
        <div class="discord-friends-layout">
          <div class="discord-friends-main">
            <div class="discord-friends-search-wrap">
              <input
                type="text"
                class="discord-friends-search"
                placeholder="Search"
                value={query()}
                onInput={(e) => setQuery(e.currentTarget.value)}
              />
            </div>

            <Deferred>
              <div class="FriendsList" ref={scrollTargetElement} use:scrollable>
                <Switch
                  fallback={
                    <People
                      title={t`Online`}
                      users={filterUsers(lists().online)}
                      scrollTargetElement={targetSignal}
                    />
                  }
                >
                  <Match when={page() === "all"}>
                    <People
                      title={t`All`}
                      users={filterUsers(lists().friends)}
                      scrollTargetElement={targetSignal}
                    />
                  </Match>
                  <Match when={page() === "pending"}>
                    <People
                      title={t`Incoming`}
                      users={filterUsers(lists().incoming)}
                      scrollTargetElement={targetSignal}
                    />
                    <People
                      title={t`Outgoing`}
                      users={filterUsers(lists().outgoing)}
                      scrollTargetElement={targetSignal}
                    />
                  </Match>
                  <Match when={page() === "blocked"}>
                    <People
                      title={t`Blocked`}
                      users={filterUsers(lists().blocked)}
                      scrollTargetElement={targetSignal}
                    />
                  </Match>
                </Switch>
              </div>
            </Deferred>
          </div>

          <aside class="discord-active-now">
            <h3 class="discord-active-now-title">Active Now</h3>
            <Show
              when={lists().online.length > 0}
              fallback={
                <div class="discord-active-now-empty">
                  <div class="discord-active-now-empty-title">
                    It&apos;s quiet for now...
                  </div>
                  <div class="discord-active-now-empty-sub">
                    When a friend starts an activity—like playing a game or
                    hanging out on voice—we&apos;ll show it here!
                  </div>
                </div>
              }
            >
              <div class="discord-active-now-list">
                {lists()
                  .online.slice(0, 6)
                  .map((u) => (
                    <button
                      type="button"
                      class="discord-active-now-card"
                      onClick={() => openModal({ type: "user_profile", user: u })}
                    >
                      <Avatar
                        size={32}
                        src={u.animatedAvatarURL}
                        holepunch="bottom-right"
                        overlay={
                          <UserStatus.Graphic
                            status={u.status?.presence ?? "Online"}
                          />
                        }
                      />
                      <div class="discord-active-now-meta">
                        <span class="discord-active-now-name">
                          {u.displayName}
                        </span>
                        <span class="discord-active-now-status">
                          {u.status?.text || u.status?.presence || "Online"}
                        </span>
                      </div>
                    </button>
                  ))}
              </div>
            </Show>
          </aside>
        </div>
      </main>
    </Base>
  );
}

/**
 * List of users
 */
function People(props: {
  users: User[];
  title: string;
  scrollTargetElement: Accessor<HTMLDivElement>;
}) {
  return (
    <List>
      <ListSubheader>
        {props.title} {"–"} {props.users.length}
      </ListSubheader>

      <Show when={props.users.length === 0}>
        <ListItem disabled>
          <Trans>Nobody here right now!</Trans>
        </ListItem>
      </Show>

      <VirtualContainer
        items={props.users}
        scrollTarget={props.scrollTargetElement()}
        itemSize={{ height: 58 }}
        // grid rendering:
        // itemSize={{ height: 60, width: 240 }}
        // crossAxisCount={(measurements) =>
        //   Math.floor(measurements.container.cross / measurements.itemSize.cross)
        // }
        // width: 100% needs to be removed from listentry below for this to work ^^^
      >
        {(item) => (
          <ContainerListEntry
            style={{
              ...item.style,
            }}
          >
            <Entry
              role="listitem"
              tabIndex={item.tabIndex}
              style={item.style}
              user={item.item}
            />
          </ContainerListEntry>
        )}
      </VirtualContainer>
    </List>
  );
}

const ContainerListEntry = styled("div", {
  base: {
    width: "100%",
  },
});

/**
 * Single user entry
 */
function Entry(
  props: { user: User } & Omit<
    JSX.AnchorHTMLAttributes<HTMLAnchorElement>,
    "href"
  >,
) {
  const client = useClient();
  const { openModal } = useModals();
  const navigate = useNavigate();
  const [local, remote] = splitProps(props, ["user"]);

  const sharedServerTag = () => {
    const u = local.user;
    if (!u || u.bot || !u.online) return null;
    const member = client().serverMembers.find((m) => m.id.user === u.id);
    return member ? loadServerTag(member.id.server) : null;
  };

  async function openDM(e: MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    const dm = await local.user.openDM();
    navigate(`/channel/${dm.id}`);
  }

  return (
    <a
      {...remote}
      use:floating={{
        contextMenu: () => <UserContextMenu user={local.user} />,
      }}
      onClick={() => openModal({ type: "user_profile", user: local.user })}
    >
      <ListItem>
        <Avatar
          slot="icon"
          size={36}
          src={local.user.animatedAvatarURL}
          holepunch={
            props.user.relationship === "Friend" ? "bottom-right" : "none"
          }
          overlay={
            <Show when={props.user.relationship === "Friend"}>
              <UserStatus.Graphic
                status={props.user.status?.presence ?? "Online"}
              />
            </Show>
          }
        />
        <div style={{ display: "flex", "align-items": "center", "justify-content": "space-between", width: "100%", gap: "8px" }}>
          <div style={{ display: "flex", "flex-direction": "column", "min-width": 0 }}>
            <div style={{ display: "flex", "align-items": "center", gap: "6px", "min-width": 0 }}>
              <OverflowingText>{local.user.displayName}</OverflowingText>
              <Show when={local.user.bot}>
                <span
                  style={{
                    background: "#5865f2",
                    color: "#ffffff",
                    "font-size": "9px",
                    "font-weight": 700,
                    padding: "1px 4px",
                    "border-radius": "3px",
                    "flex-shrink": 0,
                  }}
                >
                  APP
                </span>
              </Show>
              <Show when={sharedServerTag()}>
                {(tag) => (
                  <span
                    style={{
                      display: "inline-flex",
                      "align-items": "center",
                      gap: "2px",
                      padding: "1px 4px",
                      "border-radius": "4px",
                      background: tag().bg,
                      color: tag().fg,
                      "font-size": "9px",
                      "font-weight": 700,
                      "flex-shrink": 0,
                    }}
                  >
                    <span>{tag().badge}</span>
                    <span>{tag().name}</span>
                  </span>
                )}
              </Show>
            </div>
            <span style={{ color: "#949ba4", "font-size": "12px", "line-height": 1.2 }}>
              {local.user.status?.text || local.user.status?.presence || (local.user.online ? "Online" : "Offline")}
            </span>
          </div>
          <div style={{ display: "flex", "align-items": "center", gap: "6px", "flex-shrink": 0 }}>
            <button
              type="button"
              title="Message"
              onClick={openDM}
              style={{
                width: "34px",
                height: "34px",
                "border-radius": "9999px",
                border: "none",
                background: "#18191c",
                color: "#b5bac1",
                display: "flex",
                "align-items": "center",
                "justify-content": "center",
                cursor: "pointer",
              }}
            >
              <Symbol size={18} fill>chat_bubble</Symbol>
            </button>
            <button
              type="button"
              title="More"
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                openModal({ type: "user_profile", user: local.user });
              }}
              style={{
                width: "34px",
                height: "34px",
                "border-radius": "9999px",
                border: "none",
                background: "#18191c",
                color: "#b5bac1",
                display: "flex",
                "align-items": "center",
                "justify-content": "center",
                cursor: "pointer",
              }}
            >
              <Symbol size={18}>more_vert</Symbol>
            </button>
          </div>
        </div>
      </ListItem>
    </a>
  );
}
