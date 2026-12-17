import { useQuery } from "@tanstack/solid-query";
import { For, JSX, createSignal, onMount, Show } from "solid-js";
import { cva } from "styled-system/css";

import { useDevice } from "@revolt/common";
import { useTime } from "@revolt/i18n";
import { useModals } from "@revolt/modal";
import { useNavigate } from "@revolt/routing";

import { getCustomNameStyle } from "../../../app/interface/settings/user/DiscordExtras";
import { loadServerTag } from "../../../app/interface/settings/server/ServerTag";
import { Avatar, UserStatus } from "../design";
import { Profile } from "../features";

/**
 * Base element for the card
 */
const base = cva({
  base: {
    color: "#f2f3f5",
    background: "#0b0c0e",
    border: "1px solid #1e1f22",
    boxShadow: "0 12px 32px rgba(0, 0, 0, 0.78)",

    width: "320px",
    maxHeight: "480px",

    borderRadius: "10px",
  },
});

/**
 * User Card
 */
export function UserCard(
  props: JSX.Directives["floating"]["userCard"] &
    object & { onClose: () => void },
) {
  const { isMobile } = useDevice();
  const { openModal } = useModals();
  const navigate = useNavigate();
  const dayjs = useTime();
  const [quickMsg, setQuickMsg] = createSignal("");
  const [sending, setSending] = createSignal(false);
  const query = useQuery(() => ({
    queryKey: ["profile", props.user.id],
    queryFn: () => props.user.fetchProfile(),
  }));

  const selfCustomBanner = () => {
    if (!props.user.self) return undefined;
    const custom = localStorage.getItem("hina_custom_banner_url");
    if (custom) return `url('${custom}') center/cover`;
    return undefined;
  };

  const bannerBg = () => {
    const custom = selfCustomBanner();
    if (custom) return custom;
    const real = query.data?.animatedBannerURL;
    if (real) return `url('${real}') center/cover`;
    return "linear-gradient(135deg, #5865f2, #1e1f22)";
  };

  const selfNameStyle = () =>
    props.user.self ? getCustomNameStyle() : undefined;

  const selfRing = () => {
    if (!props.user.self) return "transparent";
    const r = localStorage.getItem("hina_avatar_ring_style") || "blurple";
    if (r === "off") return "transparent";
    if (r === "rainbow") return "linear-gradient(135deg, #ff0080, #f59e0b, #23a55a, #5865f2)";
    if (r === "cyber") return "linear-gradient(135deg, #00d2ff, #ff0080)";
    if (r === "gold") return "linear-gradient(135deg, #f59e0b, #fde68a)";
    if (r === "crimson") return "linear-gradient(135deg, #da373c, #f0b232)";
    return "#5865f2";
  };

  const visibleRoles = () =>
    props.member
      ? props.member.orderedRoles
          .filter((r) =>
            props.member?.server ? props.member.server.roles.has(r.id) : true,
          )
          .toReversed()
      : [];

  const serverTag = () =>
    props.member?.server && !props.user.bot
      ? loadServerTag(props.member.server.id)
      : null;

  async function sendQuickDM(e: KeyboardEvent) {
    if (e.key !== "Enter" || e.shiftKey) return;
    const text = quickMsg().trim();
    if (!text || sending()) return;
    e.preventDefault();
    setSending(true);
    try {
      const dm = await props.user.openDM();
      await dm.sendMessage(text);
      setQuickMsg("");
      props.onClose();
      navigate(`/channel/${dm.id}`);
    } finally {
      setSending(false);
    }
  }

  function openFull() {
    openModal({ type: "user_profile", user: props.user, member: props.member });
    props.onClose();
  }

  onMount(() => {
    if (isMobile) openFull();
  });

  return (
    <Show when={!isMobile}>
      <div
        use:invisibleScrollable={{ class: base() }}
        style={{ width: "308px", "max-height": "540px", overflow: "hidden auto" }}
        on:pointerdown={(e) => {
          if ((e.target as HTMLElement).tagName !== "INPUT") {
            e.preventDefault();
          }
        }}
      >
        <div
          onClick={openFull}
          style={{
            height: "105px",
            background: bannerBg(),
            cursor: "pointer",
            position: "relative",
          }}
        />

        <div style={{ padding: "0 14px 14px", display: "flex", "flex-direction": "column", gap: "10px" }}>
          <div style={{ display: "flex", "align-items": "flex-end", "justify-content": "space-between", "margin-top": "-38px", gap: "8px", position: "relative", "z-index": 2 }}>
            <div
              onClick={openFull}
              style={{
                padding: "3px",
                "border-radius": "9999px",
                background:
                  selfRing() !== "transparent" ? selfRing() : "#0b0c0e",
                cursor: "pointer",
                "flex-shrink": 0,
              }}
            >
              <Avatar
                size={72}
                src={props.user.animatedAvatarURL || props.user.avatarURL || undefined}
                fallback={props.user.username}
                holepunch="bottom-right"
                overlay={
                  <UserStatus.Graphic
                    status={props.user.status?.presence ?? "Online"}
                  />
                }
              />
            </div>

            <Show when={props.user.status?.text}>
              <div
                style={{
                  background: "#111215",
                  border: "1px solid #1e1f22",
                  "border-radius": "10px",
                  padding: "6px 10px",
                  "font-size": "12px",
                  color: "#dbdee1",
                  "max-width": "185px",
                  overflow: "hidden",
                  "text-overflow": "ellipsis",
                  "white-space": "nowrap",
                  "margin-bottom": "6px",
                }}
                title={props.user.status?.text ?? undefined}
              >
                {props.user.status?.text}
              </div>
            </Show>
          </div>

          <div style={{ display: "flex", "flex-direction": "column", gap: "2px" }}>
            <div style={{ display: "flex", "align-items": "center", gap: "6px", "flex-wrap": "wrap" }}>
              <span
                onClick={openFull}
                style={{
                  "font-size": "18px",
                  "font-weight": 700,
                  color: "#f2f3f5",
                  cursor: "pointer",
                  ...(selfNameStyle() ?? {}),
                }}
              >
                {props.member?.displayName ?? props.user.displayName}
              </span>
              <Show when={props.user.bot}>
                <span
                  style={{
                    background: "#5865f2",
                    color: "#ffffff",
                    "font-size": "9px",
                    "font-weight": 700,
                    padding: "1px 4px",
                    "border-radius": "3px",
                  }}
                >
                  ✓ APP
                </span>
              </Show>
              <Show when={serverTag()}>
                {(tag) => (
                  <span
                    style={{
                      display: "inline-flex",
                      "align-items": "center",
                      gap: "2px",
                      padding: "1px 5px",
                      "border-radius": "4px",
                      background: tag().bg,
                      color: tag().fg,
                      "font-size": "10px",
                      "font-weight": 700,
                    }}
                  >
                    <span>{tag().badge}</span>
                    <span>{tag().name}</span>
                  </span>
                )}
              </Show>
            </div>
            <div style={{ "font-size": "12px", color: "#949ba4" }}>
              @{props.user.username}
              {(props.member?.pronouns ?? props.user.pronouns)
                ? ` · ${props.member?.pronouns ?? props.user.pronouns}`
                : ""}
            </div>
          </div>

          <Profile.Actions
            user={props.user}
            member={props.member}
            onClose={props.onClose}
            width={2}
          />

          <div
            style={{
              background: "#111215",
              border: "1px solid #1e1f22",
              "border-radius": "8px",
              padding: "10px 12px",
              display: "flex",
              "flex-direction": "column",
              gap: "10px",
            }}
          >
            <Show when={query.data?.content}>
              <div>
                <div style={{ "font-size": "11px", "font-weight": 700, "text-transform": "uppercase", color: "#949ba4", "margin-bottom": "4px" }}>
                  About Me
                </div>
                <div style={{ "font-size": "13px", color: "#dbdee1", "line-height": 1.35, "white-space": "pre-wrap" }}>
                  {query.data?.content}
                </div>
              </div>
            </Show>

            <Show when={visibleRoles().length > 0}>
              <div>
                <div style={{ "font-size": "11px", "font-weight": 700, "text-transform": "uppercase", color: "#949ba4", "margin-bottom": "5px" }}>
                  Roles
                </div>
                <div style={{ display: "flex", "flex-wrap": "wrap", gap: "4px" }}>
                  <For each={visibleRoles()}>
                    {(role) => (
                      <span
                        style={{
                          display: "inline-flex",
                          "align-items": "center",
                          gap: "5px",
                          padding: "2px 7px",
                          "border-radius": "4px",
                          background: "#0b0c0e",
                          border: "1px solid #1e1f22",
                          "font-size": "11px",
                          "font-weight": 500,
                          color: "#dbdee1",
                        }}
                      >
                        <span
                          style={{
                            width: "9px",
                            height: "9px",
                            "border-radius": "9999px",
                            background: role.colour ?? "#949ba4",
                            "flex-shrink": 0,
                          }}
                        />
                        <span>{role.name}</span>
                      </span>
                    )}
                  </For>
                </div>
              </div>
            </Show>

            <div>
              <div style={{ "font-size": "11px", "font-weight": 700, "text-transform": "uppercase", color: "#949ba4", "margin-bottom": "3px" }}>
                Member Since
              </div>
              <div style={{ "font-size": "12px", color: "#dbdee1", display: "flex", "flex-wrap": "wrap", gap: "8px" }}>
                <span>Stoat: {dayjs(props.user.createdAt).format("D MMM YYYY")}</span>
                <Show when={props.member}>
                  <span>· {props.member!.server!.name}: {dayjs(props.member!.joinedAt).format("D MMM YYYY")}</span>
                </Show>
              </div>
            </div>
          </div>

          <Show when={!props.user.self}>
            <input
              type="text"
              placeholder={`Message @${props.user.username}`}
              value={quickMsg()}
              onInput={(e) => setQuickMsg(e.currentTarget.value)}
              onKeyDown={sendQuickDM}
              disabled={sending()}
              style={{
                width: "100%",
                padding: "8px 10px",
                "border-radius": "6px",
                border: "1px solid #1e1f22",
                background: "#050506",
                color: "#f2f3f5",
                "font-size": "13px",
                outline: "none",
              }}
            />
          </Show>
          <button
            type="button"
            onClick={openFull}
            style={{
              width: "100%",
              padding: "7px 10px",
              "border-radius": "6px",
              border: "1px solid #1e1f22",
              background: "#111215",
              color: "#dbdee1",
              "font-size": "12px",
              "font-weight": 600,
              cursor: "pointer",
            }}
          >
            View Full Profile
          </button>
        </div>
      </div>
    </Show>
  );
}
