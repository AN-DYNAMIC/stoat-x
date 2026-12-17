export type SoundClip = {
  id: string;
  label: string;
  emoji?: string;
  freq?: number;
  durationMs?: number;
  audioUrl?: string;
  custom?: boolean;
  favorite?: boolean;
};

export type SoundboardSettings = {
  volume: number; // 0..1
  pitch: number; // 0.5..2.0
  entranceSoundId?: string;
};

export type CustomNotificationRule = {
  id: string;
  target: string; // "global:<soundKey>" or "user:<usernameOrId>"
  label: string;
  audioUrl: string;
};

export type CustomGifItem = {
  id: string;
  label: string;
  url: string;
};

const SOUNDBOARD_KEY = "hina_custom_soundboard_v1";
const SOUNDBOARD_FAVS_KEY = "hina_soundboard_favs_v1";
const SOUNDBOARD_SETTINGS_KEY = "hina_soundboard_settings_v1";
const NOTIF_KEY = "hina_custom_notifications_v1";
const GIFS_KEY = "hina_custom_gifs_v1";

export const DEFAULT_CLIPS: SoundClip[] = [
  { id: "airhorn", label: "AIRHORN", emoji: "📣", freq: 520, durationMs: 320 },
  { id: "chime", label: "CHIME", emoji: "🔔", freq: 880, durationMs: 180 },
  { id: "bass", label: "BOOM", emoji: "💥", freq: 110, durationMs: 420 },
  { id: "notify", label: "PING", emoji: "✨", freq: 660, durationMs: 140 },
  { id: "clap", label: "THE CLAP", emoji: "👏", freq: 440, durationMs: 160 },
  { id: "yippie", label: "YIPPIE", emoji: "🎉", freq: 780, durationMs: 220 },
];

export function loadSoundboardSettings(): SoundboardSettings {
  try {
    const raw = localStorage.getItem(SOUNDBOARD_SETTINGS_KEY);
    if (!raw) return { volume: 0.8, pitch: 1.0, entranceSoundId: "" };
    const parsed = JSON.parse(raw) as Partial<SoundboardSettings>;
    return {
      volume: typeof parsed.volume === "number" ? parsed.volume : 0.8,
      pitch: typeof parsed.pitch === "number" ? parsed.pitch : 1.0,
      entranceSoundId: parsed.entranceSoundId ?? "",
    };
  } catch {
    return { volume: 0.8, pitch: 1.0, entranceSoundId: "" };
  }
}

export function saveSoundboardSettings(settings: SoundboardSettings) {
  try {
    localStorage.setItem(SOUNDBOARD_SETTINGS_KEY, JSON.stringify(settings));
    window.dispatchEvent(new Event(SOUNDBOARD_EVENT));
  } catch {
    // ignore storage errors
  }
}

function loadFavoriteIds(): Set<string> {
  try {
    const raw = localStorage.getItem(SOUNDBOARD_FAVS_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

export function toggleFavoriteClip(id: string) {
  const favs = loadFavoriteIds();
  if (favs.has(id)) favs.delete(id);
  else favs.add(id);
  try {
    localStorage.setItem(SOUNDBOARD_FAVS_KEY, JSON.stringify([...favs]));
    window.dispatchEvent(new Event(SOUNDBOARD_EVENT));
  } catch {
    // ignore
  }
}

export function loadSoundboardClips(): SoundClip[] {
  const favs = loadFavoriteIds();
  try {
    const raw = localStorage.getItem(SOUNDBOARD_KEY);
    const custom = raw ? (JSON.parse(raw) as SoundClip[]) : [];
    return [...DEFAULT_CLIPS, ...custom].map((c) => ({
      ...c,
      favorite: favs.has(c.id),
    }));
  } catch {
    return DEFAULT_CLIPS.map((c) => ({ ...c, favorite: favs.has(c.id) }));
  }
}

const SOUNDBOARD_EVENT = "hina-soundboard-updated";

export function subscribeSoundboard(cb: () => void): () => void {
  window.addEventListener(SOUNDBOARD_EVENT, cb);
  return () => window.removeEventListener(SOUNDBOARD_EVENT, cb);
}

export function saveCustomSoundboardClips(clips: SoundClip[]): boolean {
  const customOnly = clips.filter((c) => c.custom);
  try {
    localStorage.setItem(SOUNDBOARD_KEY, JSON.stringify(customOnly));
    window.dispatchEvent(new Event(SOUNDBOARD_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function loadNotificationRules(): CustomNotificationRule[] {
  try {
    const raw = localStorage.getItem(NOTIF_KEY);
    return raw ? (JSON.parse(raw) as CustomNotificationRule[]) : [];
  } catch {
    return [];
  }
}

export function saveNotificationRules(rules: CustomNotificationRule[]) {
  localStorage.setItem(NOTIF_KEY, JSON.stringify(rules));
}

export function getCustomNotificationSound(
  soundKey: string,
  personKey?: string,
): string | undefined {
  const rules = loadNotificationRules();
  if (personKey) {
    const normalized = personKey.trim().toLowerCase();
    const perUser = rules.find(
      (r) =>
        r.target.startsWith("user:") &&
        r.target.slice(5).trim().toLowerCase() === normalized,
    );
    if (perUser?.audioUrl) return perUser.audioUrl;
  }
  const perEvent = rules.find((r) => r.target === `global:${soundKey}`);
  if (perEvent?.audioUrl) return perEvent.audioUrl;
  const fallbackAll = rules.find((r) => r.target === "global:all");
  return fallbackAll?.audioUrl;
}

export function loadCustomGifs(): CustomGifItem[] {
  try {
    const raw = localStorage.getItem(GIFS_KEY);
    return raw ? (JSON.parse(raw) as CustomGifItem[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomGifs(gifs: CustomGifItem[]) {
  localStorage.setItem(GIFS_KEY, JSON.stringify(gifs));
}

export function playClipOrAudio(clip: SoundClip) {
  const { volume, pitch } = loadSoundboardSettings();
  try {
    if (clip.audioUrl) {
      const audio = new Audio(clip.audioUrl);
      audio.volume = Math.min(1, Math.max(0, volume));
      audio.playbackRate = Math.min(2, Math.max(0.5, pitch));
      audio.play().catch(() => void 0);
      return;
    }
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime((clip.freq ?? 520) * pitch, ctx.currentTime);
    gain.gain.setValueAtTime(Math.max(0.01, 0.3 * volume), ctx.currentTime);
    const dur = (clip.durationMs ?? 200) / 1000 / Math.max(0.5, pitch);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {
    // ignore audio block
  }
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
