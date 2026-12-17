import { Accessor, Match, Setter, Show, Switch } from "solid-js";

import { Trans, useLingui } from "@lingui/solid/macro";
import { Channel } from "@stoat/lib";
import { css } from "styled-system/css";
import { styled } from "styled-system/jsx";

import { useClient } from "@revolt/client";
import { getChannelIcon, useDevice } from "@revolt/common";
import { TextWithEmoji } from "@revolt/markdown";
import { useModals } from "@revolt/modal";
import { useVoice } from "@revolt/rtc";
import { useState } from "@revolt/state";
import { LAYOUT_SECTIONS } from "@revolt/state/stores/Layout";
import {
  Button,
  IconButton,
  NonBreakingText,
  OverflowingText,
  Spacer,
  Symbol,
  typography,
  UserStatus,
} from "@revolt/ui";

import { HeaderIcon } from "../common/CommonHeader";

import { canIHasSidebar, SidebarState } from "./text/TextChannel";

interface Props {
  /**
   * Channel to render header for
   */
  channel: Channel;

  /**
   * Sidebar state
   */
  sidebarState?: Accessor<SidebarState>;

  /**
   * Set sidebar state
   */
  setSidebarState?: Setter<SidebarState>;

  /**
   * Toggle VC inline chat
   */
  showVcChat?: Accessor<boolean>;
  setShowVcChat?: Setter<boolean>;
}

/**
 * Common channel header component
 */
export function ChannelHeader(props: Props) {
  const { openModal } = useModals();
  const client = useClient();
  const { t } = useLingui();
  const state = useState();
  const voice = useVoice();
  const { layout } = useDevice();

  const searchValue = () => {
    if (!props.sidebarState) return null;

    const state = props.sidebarState();
    if (state.state === "search") return state.query;
    return "";
  };

  return (
    <>
      <Switch>
        <Match
          when={
            props.channel.type === "TextChannel" ||
            props.channel.type === "Group"
          }
        >
          <HeaderIcon>
            <Symbol>{getChannelIcon(props.channel)}</Symbol>
          </HeaderIcon>
          <NonBreakingText
            class={
              typography({ class: "title", size: "medium" }) +
              " " +
              mobileOverflow
            }
            onClick={() =>
              openModal({
                type: "channel_info",
                channel: props.channel,
              })
            }
          >
            <TextWithEmoji content={props.channel.name!} />
          </NonBreakingText>
          <Show when={layout() !== "phone" && props.channel.description}>
            <Divider />
            <a
              class={descriptionLink}
              onClick={() =>
                openModal({
                  type: "channel_info",
                  channel: props.channel,
                })
              }
              use:floating={{
                tooltip: {
                  placement: "bottom",
                  content: t`Click to show full description`,
                },
              }}
            >
              <OverflowingText
                class={typography({ class: "title", size: "small" })}
              >
                <TextWithEmoji
                  content={props.channel.description?.split("\n").shift()}
                />
              </OverflowingText>
            </a>
          </Show>
        </Match>
        <Match when={props.channel.type === "DirectMessage"}>
          <HeaderIcon>
            <Symbol>alternate_email</Symbol>
          </HeaderIcon>
          <OverflowingText>
            <TextWithEmoji content={props.channel.recipient?.username} />
          </OverflowingText>
          <UserStatus status={props.channel.recipient?.presence} size="8px" />
        </Match>
        <Match when={props.channel.type === "SavedMessages"}>
          <HeaderIcon>
            <Symbol>note_stack</Symbol>
          </HeaderIcon>
          <Trans>Saved Notes</Trans>
        </Match>
      </Switch>

      <Spacer />

      <Show when={props.channel.isVoice && props.setShowVcChat}>
        <IconButton
          onPress={() => props.setShowVcChat!((v) => !v)}
          use:floating={{
            tooltip: {
              placement: "bottom",
              content: props.showVcChat?.() ? "Hide Chat" : "Show Chat",
            },
          }}
        >
          <Symbol>
            {props.showVcChat?.() ? "chat_bubble" : "chat_bubble_outline"}
          </Symbol>
        </IconButton>
      </Show>

      <Show
        when={
          (props.channel.isVoice || props.channel.type === "DirectMessage") &&
          !voice.showCard(props.channel)
        }
      >
        <IconButton
          onPress={() => voice.connect(props.channel)}
          use:floating={{
            tooltip: {
              placement: "bottom",
              content:
                props.channel.type === "DirectMessage"
                  ? "Start Voice Call"
                  : t`Join the voice channel`,
            },
          }}
        >
          <Symbol>call</Symbol>
        </IconButton>
      </Show>

      <Show
        when={
          (props.channel.type === "Group" || props.channel.serverId) &&
          props.channel.orPermission("ManageChannel", "ManagePermissions")
        }
      >
        <IconButton
          onPress={() =>
            openModal({
              type: "settings",
              config: "channel",
              context: props.channel,
            })
          }
          use:floating={{
            tooltip: {
              placement: "bottom",
              content: t`Channel Settings`,
            },
          }}
        >
          <Symbol>settings</Symbol>
        </IconButton>
      </Show>

      <Show when={props.channel.type === "Group"}>
        <Button
          variant="text"
          size="icon"
          onPress={() =>
            openModal({
              type: "add_members_to_group",
              group: props.channel,
              client: client(),
            })
          }
          use:floating={{
            tooltip: {
              placement: "bottom",
              content: t`Add friends to group`,
            },
          }}
        >
          <Symbol>person_add</Symbol>
        </Button>
      </Show>

      <Show when={props.sidebarState}>
        <IconButton
          use:floating={{
            tooltip: {
              placement: "bottom",
              content: state.notifications.isMuted(props.channel)
                ? "Unmute Channel"
                : "Mute Channel",
            },
          }}
          onPress={() => {
            const muted = state.notifications.isMuted(props.channel);
            state.notifications.setChannel(
              props.channel,
              muted ? "all" : "none",
            );
          }}
        >
          <Symbol>
            {state.notifications.isMuted(props.channel)
              ? "notifications_off"
              : "notifications"}
          </Symbol>
        </IconButton>
        <IconButton
          use:floating={{
            tooltip: {
              placement: "bottom",
              content: t`View pinned messages`,
            },
          }}
          onPress={() =>
            props.sidebarState!().state === "pins"
              ? props.setSidebarState!({
                  state: "default",
                })
              : props.setSidebarState!({
                  state: "pins",
                })
          }
        >
          <Symbol>keep</Symbol>
        </IconButton>
      </Show>

      <Show when={props.sidebarState && canIHasSidebar(props.channel)}>
        <IconButton
          onPress={() => {
            if (props.sidebarState!().state === "default") {
              state.layout.toggleSectionState(
                LAYOUT_SECTIONS.MEMBER_SIDEBAR,
                true,
              );
            } else {
              state.layout.setSectionState(
                LAYOUT_SECTIONS.MEMBER_SIDEBAR,
                true,
                true,
              );

              props.setSidebarState!({
                state: "default",
              });
            }
          }}
          use:floating={{
            tooltip: {
              placement: "bottom",
              content: t`View members`,
            },
          }}
        >
          <Symbol>group</Symbol>
        </IconButton>
      </Show>

      <Show when={searchValue() !== null}>
        <Show
          when={
            layout() === "desktop" || props.sidebarState!().state !== "default"
          }
          fallback={
            <IconButton
              onPress={() =>
                props.setSidebarState!({ state: "search", query: "" })
              }
              use:floating={{
                tooltip: {
                  placement: "bottom",
                  content: t`Search`,
                },
              }}
            >
              <Symbol>search</Symbol>
            </IconButton>
          }
        >
          <SearchWrap>
            <SearchBox
              placeholder="Search"
              value={searchValue()!}
              onChange={(e) =>
                e.currentTarget.value
                  ? props.setSidebarState!({
                      state: "search",
                      query: e.currentTarget.value,
                    })
                  : props.setSidebarState!({
                      state: "default",
                    })
              }
            />
            <SearchIconWrap>
              <Show
                when={searchValue()}
                fallback={<Symbol size={14}>search</Symbol>}
              >
                <button
                  type="button"
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    margin: 0,
                    color: "#949ba4",
                    cursor: "pointer",
                    display: "flex",
                    "align-items": "center",
                  }}
                  onClick={() => props.setSidebarState!({ state: "default" })}
                  title="Clear search"
                >
                  <Symbol size={14}>close</Symbol>
                </button>
              </Show>
            </SearchIconWrap>
          </SearchWrap>
        </Show>
      </Show>
    </>
  );
}

const SearchWrap = styled("div", {
  base: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    marginLeft: "4px",
  },
});

const SearchIconWrap = styled("span", {
  base: {
    position: "absolute",
    right: "8px",
    display: "flex",
    alignItems: "center",
    color: "#949ba4",
    pointerEvents: "auto",
  },
});

const SearchBox = styled("input", {
  base: {
    height: "26px",
    width: "144px",
    paddingLeft: "8px",
    paddingRight: "26px",
    borderRadius: "4px",
    fontSize: "13px",
    color: "#dbdee1",
    background: "#0a0a0c",
    border: "1px solid #1e1f22",
    transition: "width 0.18s ease, border-color 0.15s ease",
    outline: "none",
    _focus: {
      width: "240px",
      borderColor: "#5865f2",
    },
    _placeholder: {
      color: "#949ba4",
    },
  },
});

/**
 * Vertical divider between name and topic
 */
const Divider = styled("div", {
  base: {
    height: "20px",
    margin: "0px 5px",
    paddingLeft: "1px",
    backgroundColor: "var(--md-sys-color-outline-variant)",
  },
});

/**
 * Link for the description
 */
const descriptionLink = css({
  minWidth: 0,
});

const mobileOverflow = css({
  _phone: {
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
});
