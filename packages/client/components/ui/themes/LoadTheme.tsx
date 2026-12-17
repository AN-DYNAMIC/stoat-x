import { createEffect, createMemo } from "solid-js";

import { useClientLifecycle } from "@revolt/client";
import { State } from "@revolt/client/Controller";
import { useState } from "@revolt/state";

import {
  createMaterialColourVariables,
  createMduiColourTriplets,
  createStoatWebVariables,
} from ".";
import { SlideState } from "../components/navigation/SlideDrawer";
import { Masks } from "./Masks";
import { FONTS, MONOSPACE_FONTS } from "./fonts";
import { legacyThemeUnsetShim } from "./legacyThemeGeneratorCode";

/**
 * Component for loading theme variables into root
 */
export function LoadTheme() {
  const state = useState();
  const { lifecycle } = useClientLifecycle();

  const bannerShown = createMemo(() =>
    [
      State.Connecting,
      State.Disconnected,
      State.Reconnecting,
      State.Offline,
    ].includes(lifecycle.state()),
  );

  const getCssProps = createMemo(() => {
    const activeTheme = state.theme.activeTheme;

    return {
      // create unset variables to indicate where colours need replacing
      ...Object.keys(legacyThemeUnsetShim().colours).reduce(
        (d, k) => ({
          ...d,
          [`--colours-${k}`]: k.includes("background")
            ? "var(--unset-bg)"
            : "var(--unset-fg)",
        }),
        {},
      ),
      // mount Stoat for Web variables
      ...createStoatWebVariables(activeTheme),
      // mount --md-sys-color variables
      ...createMaterialColourVariables(activeTheme, "--md-sys-color-"),
      // mount --mdui-color triplet variables
      ...createMduiColourTriplets(activeTheme, "--mdui-color-"),
    };
  });

  //Load fonts & update CSS props on body
  createEffect(() => {
    FONTS[state.theme.interfaceFont].load();
    MONOSPACE_FONTS[state.theme.monospaceFont].load();

    const cssProps = getCssProps();
    for (const [key, value] of Object.entries(cssProps))
      document.body.style.setProperty(key, value);

    if (state.theme.activeTheme.darkMode) {
      const discordOverrides: Record<string, string> = {
        "--md-sys-color-background": "#000000",
        "--md-sys-color-on-background": "#f2f3f5",
        "--md-sys-color-surface": "#000000",
        "--md-sys-color-on-surface": "#f2f3f5",
        "--md-sys-color-on-surface-variant": "#b5bac1",
        "--md-sys-color-surface-container-lowest": "#000000",
        "--md-sys-color-surface-container-low": "#0a0a0c",
        "--md-sys-color-surface-container": "#111214",
        "--md-sys-color-surface-container-high": "#18191c",
        "--md-sys-color-surface-container-highest": "#232428",
        "--md-sys-color-primary": "#5865f2",
        "--md-sys-color-on-primary": "#ffffff",
        "--md-sys-color-primary-container": "#4752c4",
        "--md-sys-color-on-primary-container": "#ffffff",
        "--md-sys-color-secondary-container": "#1e1f22",
        "--md-sys-color-on-secondary-container": "#f2f3f5",
        "--md-sys-color-outline": "#232428",
        "--md-sys-color-outline-variant": "#18191c",
      };
      for (const [k, v] of Object.entries(discordOverrides)) {
        document.body.style.setProperty(k, v);
      }
    }
  });

  //Set PWA theme color
  let settledShown = false;
  createEffect(() => {
    const states = [state.appDrawer()?.state, state.diagDrawer()?.state];
    const moving = states.includes(SlideState.MOVING);
    const shown = states.some(
      (s) => s === SlideState.SHOWN || s === SlideState.SHOWING,
    );

    // Switch as soon as a drawer starts moving, a swipe heads to the other side
    const drawerShown = moving ? !settledShown : shown;
    if (!moving) settledShown = shown;

    const color =
      getCssProps()[
        bannerShown()
          ? "--md-sys-color-primary-container"
          : drawerShown
            ? "--md-sys-color-surface-container-low"
            : "--md-sys-color-surface-container-high"
      ];

    for (const meta of document.head.querySelectorAll("meta[name=theme-color]"))
      (meta as HTMLMetaElement).content = color;

    // Shows behind the status bar and home indicator, so match the app's top
    // and bottom edges (the chat when open, otherwise the sidebar)
    const props = getCssProps();
    const top =
      props[
        drawerShown
          ? "--md-sys-color-surface-container-low"
          : "--md-sys-color-surface-container-high"
      ];
    const bottom =
      props[
        drawerShown
          ? "--md-sys-color-surface-container-lowest"
          : "--md-sys-color-surface-container-high"
      ];
    // iOS takes the status bar from the background colour, gradients don't count
    document.documentElement.style.background =
      document.body.style.background = `linear-gradient(${top} 50%, ${bottom} 50%) ${top}`;
  });

  //Match system UI (keyboard, form controls) to the theme
  createEffect(() => {
    document.documentElement.style.colorScheme = state.theme.activeTheme
      .darkMode
      ? "dark"
      : "light";
  });

  return <Masks />;
}
