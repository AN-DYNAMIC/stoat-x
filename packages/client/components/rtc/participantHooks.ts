import { Accessor, createEffect, createSignal, onCleanup } from "solid-js";

import { Participant, ParticipantEvent, Track } from "livekit-client";

/**
 * Reactive LiveKit participant audio/video/speaking state using direct
 * ParticipantEvent listeners (avoids RxJS observable re-entrancy loops).
 */
export function useParticipantFlags(participant: Accessor<Participant>) {
  const [isMicMuted, setMicMuted] = createSignal(true);
  const [isCamEnabled, setCamEnabled] = createSignal(false);
  const [isScreenEnabled, setScreenEnabled] = createSignal(false);
  const [isScreenAudioMuted, setScreenAudioMuted] = createSignal(false);
  const [isSpeaking, setSpeaking] = createSignal(false);

  createEffect(() => {
    const p = participant();
    const sync = () => {
      const micPub = p.getTrackPublication(Track.Source.Microphone);
      const camPub = p.getTrackPublication(Track.Source.Camera);
      const scrPub = p.getTrackPublication(Track.Source.ScreenShare);
      const scrAudPub = p.getTrackPublication(Track.Source.ScreenShareAudio);
      setMicMuted(micPub ? micPub.isMuted : !p.isMicrophoneEnabled);
      setCamEnabled(Boolean(p.isCameraEnabled || (camPub && !camPub.isMuted)));
      setScreenEnabled(
        Boolean(p.isScreenShareEnabled || (scrPub && !scrPub.isMuted)),
      );
      setScreenAudioMuted(Boolean(scrAudPub?.isMuted));
      setSpeaking(p.isSpeaking);
    };

    sync();

    const events = [
      ParticipantEvent.IsSpeakingChanged,
      ParticipantEvent.TrackMuted,
      ParticipantEvent.TrackUnmuted,
      ParticipantEvent.TrackPublished,
      ParticipantEvent.TrackUnpublished,
      ParticipantEvent.LocalTrackPublished,
      ParticipantEvent.LocalTrackUnpublished,
    ] as const;

    for (const ev of events) {
      p.on(ev, sync);
    }

    onCleanup(() => {
      for (const ev of events) {
        p.off(ev, sync);
      }
    });
  });

  return {
    isMicMuted,
    isCamEnabled,
    isScreenEnabled,
    isScreenAudioMuted,
    isSpeaking,
  };
}
