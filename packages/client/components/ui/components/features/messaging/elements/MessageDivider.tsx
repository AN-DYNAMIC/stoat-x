import { Show } from "solid-js";

import { Trans } from "@lingui/solid/macro";
import { styled } from "styled-system/jsx";

/**
 * Divider line
 */
const Base = styled("div", {
  base: {
    height: 0,
    display: "flex",
    userSelect: "none",
    alignItems: "center",
    justifyContent: "center",
    margin: "17px 12px 17px 12px",

    "& time": {
      marginTop: "-2px",
      fontSize: "0.75rem",
      lineHeight: "0.75rem",
      fontWeight: 600,
      paddingInline: "8px",

      borderRadius: "4px",

      color: "#949ba4",
      background: "#000000",
    },
  },
  variants: {
    unread: {
      true: {
        borderTop: "1px solid #f23f42",
      },
      false: {
        borderTop: "1px solid #1e1f22",
      },
    },
  },
  defaultVariants: {
    unread: false,
  },
});

/**
 * Unread indicator
 */
const Unread = styled("div", {
  base: {
    marginLeft: "auto",
    fontSize: "0.625rem",
    fontWeight: 700,
    color: "#ffffff",
    background: "#f23f42",

    padding: "1px 6px",
    marginTop: "-1px",
    borderRadius: "4px",
  },
});

interface Props {
  /**
   * Display the date
   */
  date?: string;

  /**
   * Show unread indicator
   */
  unread?: boolean;
}

/**
 * Generic message divider
 */
export function MessageDivider(props: Props) {
  return (
    <Base unread={props.unread}>
      <Show when={props.unread}>
        <Unread>
          <Trans>NEW</Trans>
        </Unread>
      </Show>
      <Show when={props.date}>
        <time>{props.date}</time>
      </Show>
    </Base>
  );
}
