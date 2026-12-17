import { Show, createSignal, onCleanup, onMount, splitProps } from "solid-js";

import { useClient } from "@revolt/client";

import { getCustomNameStyle } from "../../../../app/interface/settings/user/DiscordExtras";
import { typography } from "../../design/Text";
import { ColouredText } from "../../utils/ColouredText";

type Props = {
  /**
   * Username
   */
  username?: string;

  /**
   * Text colour
   */
  colour?: string;
};

/**
 * Username
 *
 * @deprecated this seems unideal
 */
export function Username(props: Props) {
  const [local, remote] = splitProps(props, ["username", "colour"]);
  const client = useClient();
  const [styleTick, setStyleTick] = createSignal(0);

  onMount(() => {
    const onUpdate = () => setStyleTick((t) => t + 1);
    window.addEventListener("hina-profile-style", onUpdate);
    onCleanup(() => window.removeEventListener("hina-profile-style", onUpdate));
  });

  const selfCustomStyle = () => {
    styleTick();
    const u = client()?.user;
    if (!u || !local.username) return undefined;
    if (local.username !== u.username && local.username !== u.displayName) {
      return undefined;
    }
    return getCustomNameStyle();
  };

  return (
    <span {...remote} class={typography({ class: "label", size: "large" })}>
      <Show
        when={selfCustomStyle()}
        fallback={<ColouredText colour={local.colour!}>{local.username}</ColouredText>}
      >
        {(st) => <span style={st()}>{local.username}</span>}
      </Show>
    </span>
  );
}
