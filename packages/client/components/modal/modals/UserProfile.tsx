import { useQuery } from "@tanstack/solid-query";
import { createSignal } from "solid-js";
import { styled } from "styled-system/jsx";

import { Dialog, DialogProps, Profile } from "@revolt/ui";

import { useModals } from "..";
import { Modals } from "../types";

export function UserProfileModal(
  props: DialogProps & Modals & { type: "user_profile" },
) {
  const { openModal } = useModals();

  const [note, setNote] = createSignal(
    localStorage.getItem(`hina_user_note_${props.user.id}`) ?? "",
  );

  const query = useQuery(() => ({
    queryKey: ["profile", props.user.id],
    queryFn: () => props.user.fetchProfile(),
  }));

  return (
    <Dialog
      show={props.show}
      onClose={props.onClose}
      minWidth={840}
      padding={10}
    >
      <ThreeColShell>
        <SideCol>
          <SideHeading>Profile Overview</SideHeading>
          <Profile.Status user={props.user} />
          <Profile.Badges user={props.user} />
        </SideCol>

        <Grid>
          <Profile.Banner
            width={3}
            user={props.user}
            member={props.member}
            bannerUrl={query.data?.animatedBannerURL}
            onClick={
              query.data?.banner
                ? () =>
                    openModal({ type: "image_viewer", file: query.data!.banner! })
                : undefined
            }
            onClickAvatar={(e) => {
              e.stopPropagation();

              if (props.user.avatar) {
                openModal({ type: "image_viewer", file: props.user.avatar });
              }
            }}
          />

          <Profile.Actions
            user={props.user}
            member={props.member}
            onClose={props.onClose}
            width={3}
          />
          <Profile.Roles member={props.member} />
          <Profile.Joined user={props.user} member={props.member} width={3} />
          <Profile.Bio content={query.data?.content} full />
          <NoteCard>
            <NoteLabel>Note (Only visible to you)</NoteLabel>
            <NoteInput
              placeholder="Click to add a note"
              value={note()}
              onInput={(e) => {
                const val = e.currentTarget.value;
                setNote(val);
                localStorage.setItem(`hina_user_note_${props.user.id}`, val);
              }}
            />
          </NoteCard>
        </Grid>

        <SideCol>
          <SideHeading>Mutuals &amp; Activity</SideHeading>
          <Profile.Mutuals user={props.user} member={props.member} />
        </SideCol>
      </ThreeColShell>
    </Dialog>
  );
}

const ThreeColShell = styled("div", {
  base: {
    display: "grid",
    gridTemplateColumns: "200px minmax(360px, 1fr) 210px",
    gap: "12px",
    padding: "10px",
    alignItems: "start",
    "@media (max-width: 820px)": {
      gridTemplateColumns: "1fr",
    },
  },
});

const SideCol = styled("div", {
  base: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    padding: "12px",
    borderRadius: "10px",
    background: "#0b0c0e",
    border: "1px solid #1e1f22",
  },
});

const SideHeading = styled("div", {
  base: {
    fontSize: "11px",
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    color: "#949ba4",
  },
});

const NoteCard = styled("div", {
  base: {
    gridColumn: "1 / 4",
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    padding: "12px",
    borderRadius: "8px",
    background: "#111215",
    border: "1px solid #1e1f22",
  },
});

const NoteLabel = styled("span", {
  base: {
    fontSize: "11px",
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    color: "#949ba4",
  },
});

const NoteInput = styled("textarea", {
  base: {
    width: "100%",
    minHeight: "42px",
    resize: "none",
    border: "none",
    outline: "none",
    background: "transparent",
    color: "#dbdee1",
    fontSize: "13px",
    _placeholder: {
      color: "#6d6f78",
    },
  },
});

const Grid = styled("div", {
  base: {
    display: "grid",
    gap: "var(--gap-md)",
    padding: "var(--gap-md)",
    gridTemplateColumns: "repeat(3, 1fr)",
  },
});
