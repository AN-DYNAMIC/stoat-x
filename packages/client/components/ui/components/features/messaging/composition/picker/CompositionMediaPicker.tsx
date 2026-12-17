import { useFloating } from "solid-floating-ui";
import { Accessor, For, JSX, Setter, Show, createContext, createSignal, onCleanup, onMount } from "solid-js";
import { Portal } from "solid-js/web";
import { Motion, Presence } from "solid-motionone";

import { flip, offset, shift } from "@floating-ui/dom";
import type { Channel } from "@stoat/lib";
import { cva } from "styled-system/css";
import { styled } from "styled-system/jsx";

import { useDevice } from "@revolt/common";
import { TabGroup } from "@revolt/ui/components/design";

import { EmojiPicker } from "./EmojiPicker";
import { GifPicker } from "./GifPicker";
import { loadStickers } from "../../../../../../app/interface/settings/server/ServerStickers";

export type MediaPickerProps = {
  ref: Setter<HTMLElement | undefined>;
  onClickGif: (_: unknown, ref?: HTMLDivElement) => void;
  onClickEmoji: (_: unknown, ref?: HTMLDivElement) => void;
};

interface Props {
  /**
   * User card trigger area
   * @param trigProps Props that need to be applied to the trigger area
   */
  children: (trigProps: MediaPickerProps) => JSX.Element;

  /**
   * Send a message
   */
  onMessage: (content: string) => void;

  /**
   * Text replacement
   */
  onTextReplacement: (node: string) => void;

  /**
   * Channel to pick emoji for
   */
  channel?: Channel;
}

export const CompositionMediaPickerContext = createContext(
  null as unknown as Pick<Props, "onMessage" | "onTextReplacement">,
);

export function CompositionMediaPicker(props: Props) {
  const [anchor, setAnchor] = createSignal<HTMLElement>();
  const [show, setShow] = createSignal<"gif" | "sticker" | "emoji">();
  let altRef: HTMLDivElement | undefined;

  return (
    <CompositionMediaPickerContext.Provider
      value={{
        ...props,
        // close the picker once a GIF is sent
        // (technically any message, but what else are you gonna be sending out the gif picker)
        onMessage: (content) => {
          props.onMessage(content);
          setShow(undefined);
        },
      }}
    >
      {props.children({
        ref: setAnchor,
        onClickGif: (_, ref) => {
          altRef = ref;
          setShow((current) => (current === "gif" ? undefined : "gif"));
        },
        onClickEmoji: (_, ref) => {
          altRef = ref;
          setShow((current) => (current === "emoji" ? undefined : "emoji"));
        },
      })}
      <Presence>
        <Show when={show()}>
          <Portal mount={document.getElementById("floating")!}>
            <Motion
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, easing: [0.87, 0, 0.13, 1] }}
            >
              <Picker
                channel={props.channel}
                anchor={() => altRef || anchor()}
                show={show}
                setShow={setShow}
                onMessage={props.onMessage}
                onTextReplacement={props.onTextReplacement}
              />
            </Motion>
          </Portal>
        </Show>
      </Presence>
    </CompositionMediaPickerContext.Provider>
  );
}

function Picker(
  props: Pick<Props, "onMessage" | "onTextReplacement" | "channel"> & {
    anchor: Accessor<HTMLElement | undefined>;
    show: Accessor<"gif" | "sticker" | "emoji" | undefined>;
    setShow: Setter<"gif" | "sticker" | "emoji" | undefined>;
  },
) {
  const device = useDevice();

  const [floating, setFloating] = createSignal<HTMLDivElement>();
  const [fixed, setFixed] = createSignal(device.layout() === "phone");

  const position = useFloating(() => props.anchor(), floating, {
    placement: "top-end",
    middleware: [offset(5), flip(), shift()],
  });

  function onMouseDown(e: MouseEvent) {
    if (!floating()?.contains(e.target as Node)) props.setShow();
  }
  function onResize() {
    const el = floating();
    if (!el) return;

    //Phone layout (e.g. after rotating back to portrait) => pin to bottom
    if (device.layout() === "phone") {
      setFixed(true);
      return;
    }

    const rect = el.getBoundingClientRect();

    //Prevent overflow off-screen
    if (rect.right > innerWidth || rect.bottom > innerHeight) setFixed(true);
  }
  onMount(() => {
    (document.activeElement as HTMLElement)?.blur(); //Hide keyboard
    addEventListener("mousedown", onMouseDown);
    addEventListener("resize", onResize);
    setTimeout(onResize, 1);
  });
  onCleanup(() => {
    removeEventListener("mousedown", onMouseDown);
    removeEventListener("resize", onResize);
  });

  return (
    <Base
      ref={setFloating}
      style={
        fixed()
          ? { position: "absolute", bottom: 0, right: 0 }
          : {
              position: position.strategy,
              top: `${position.y ?? 0}px`,
              left: `${position.x ?? 0}px`,
            }
      }
    >
      <Container>
        <TabGroup
          currentPage={props.show}
          onChange={(page) => props.setShow(page)}
          pages={{
            gif: {
              title: "GIFs",
              hidden:
                props.channel && !props.channel?.havePermission("SendEmbeds"),
              children: () => <GifPicker />,
            },
            sticker: {
              title: "Stickers",
              hidden: !props.channel?.serverId,
              children: () => {
                const stickers = () =>
                  props.channel?.serverId
                    ? loadStickers(props.channel.serverId)
                    : [];
                return (
                  <div style={{ padding: "12px", overflow: "auto", height: "100%" }}>
                    <Show
                      when={stickers().length > 0}
                      fallback={
                        <div style={{ color: "#949ba4", "font-size": "13px", "text-align": "center", "padding-top": "40px" }}>
                          No server stickers yet. Upload them in Server Settings → Stickers.
                        </div>
                      }
                    >
                      <div style={{ display: "grid", "grid-template-columns": "repeat(3, 1fr)", gap: "10px" }}>
                        <For each={stickers()}>
                          {(s) => (
                            <button
                              type="button"
                              onClick={() => props.onMessage(s.url)}
                              style={{
                                padding: "8px",
                                "border-radius": "8px",
                                border: "1px solid #232428",
                                background: "#111214",
                                cursor: "pointer",
                                display: "flex",
                                "flex-direction": "column",
                                "align-items": "center",
                                gap: "4px",
                              }}
                            >
                              <img src={s.url} alt={s.name} style={{ width: "64px", height: "64px", "object-fit": "contain" }} />
                              <span style={{ color: "#dbdee1", "font-size": "11px" }}>{s.name}</span>
                            </button>
                          )}
                        </For>
                      </div>
                    </Show>
                  </div>
                );
              },
            },
            emoji: {
              title: "Emoji",
              children: () => <EmojiPicker channel={props.channel} />,
            },
          }}
        />
      </Container>
    </Base>
  );
}

/**
 * Base element
 */
const Base = styled("div", {
  base: {
    width: "400px",
    height: "400px",
    maxWidth: "100%",
    maxHeight: "calc(100% - max(env(keyboard-inset-height), 72px))",
    marginBottom: "env(keyboard-inset-height)",
  },
});

/**
 * Container element for the picker
 */
const Container = styled("div", {
  base: {
    width: "100%",
    height: "100%",

    userSelect: "none",

    display: "flex",
    flexDirection: "column",
    gap: "var(--gap-md)",

    alignItems: "stretch",

    overflow: "hidden",

    borderRadius: "10px",
    border: "1px solid #232428",
    color: "#f2f3f5",
    fill: "#f2f3f5",
    boxShadow: "0 12px 32px rgba(0, 0, 0, 0.8)",
    background: "#0b0c0e",
  },
});

/**
 * Styles for the content container
 */
export const compositionContent = cva({
  base: {
    flexGrow: 1,
    minHeight: 0,
  },
});
