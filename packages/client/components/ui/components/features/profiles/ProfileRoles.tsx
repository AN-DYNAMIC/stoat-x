import { For, Show, createMemo } from "solid-js";

import { Trans } from "@lingui/solid/macro";
import { ServerMember } from "@stoat/lib";
import { styled } from "styled-system/jsx";

import { useModals } from "@revolt/modal";

import { Ripple, Text, typography } from "../../design";
import { Row } from "../../layout";

import { ProfileCard } from "./ProfileCard";

export function ProfileRoles(props: { member?: ServerMember }) {
  const { openModal } = useModals();

  const visibleRoles = createMemo(() =>
    props.member
      ? props.member.orderedRoles.filter((r) =>
          props.member?.server ? props.member.server.roles.has(r.id) : true,
        )
      : [],
  );

  function openRoles() {
    openModal({ type: "user_profile_roles", member: props.member! });
  }

  return (
    <Show when={visibleRoles().length}>
      <ProfileCard isLink onClick={openRoles} width={2}>
        <Ripple />

        <Text class="title" size="large">
          <Trans>Roles</Trans>
        </Text>
        <RolesWrap use:invisibleScrollable>
          <For each={visibleRoles().toReversed()}>
            {(role) => (
              <RolePill>
                <RoleIcon
                  style={{
                    background:
                      role.colour ?? "#949ba4",
                  }}
                />
                <Role>{role.name}</Role>
              </RolePill>
            )}
          </For>
        </RolesWrap>
      </ProfileCard>
    </Show>
  );
}

const RolesWrap = styled("div", {
  base: {
    display: "flex",
    flexWrap: "wrap",
    gap: "4px",
    alignContent: "flex-start",
  },
});

const RolePill = styled("span", {
  base: {
    display: "inline-flex",
    alignItems: "center",
    gap: "5px",
    padding: "2px 7px",
    borderRadius: "4px",
    background: "#0b0c0e",
    border: "1px solid #1e1f22",
    maxWidth: "100%",
  },
});

const Role = styled("span", {
  base: {
    overflow: "hidden",
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
    fontSize: "12px",
    fontWeight: 500,
    color: "#dbdee1",
  },
});

const RoleIcon = styled("div", {
  base: {
    flexShrink: 0,
    width: "10px",
    height: "10px",
    aspectRatio: "1/1",
    borderRadius: "100%",
  },
});
