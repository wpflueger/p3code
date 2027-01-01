import {
  activeAudioChoice as activeChoice,
  AudioChoice,
  type AudioDestination,
  AudioGrant as Grant,
  pendingAudioGrant as pendingGrant,
  VOICE_AUDIO_GRANT_STORAGE_KEY as AUDIO_KEY,
  voiceAudioGrantSavedKey as savedKey,
} from "@p3tools/client-runtime/voice-input";
import * as Schema from "effect/Schema";
import { readLocalStorageValue } from "../hooks/useLocalStorage";

export type { AudioDestination };

// Separate keys: a stale window saving ordinary preferences must not restore either grant.
const CLEANUP_KEY = "p3code:voice-cleanup-grant:v1";
const sameGrant = Schema.toEquivalence(Schema.NullOr(Grant));
const RAW_AUDIO_KEY = "p3code:voice-raw-audio:v1";
const RawAudioChoice = Schema.NullOr(Schema.Boolean);
export function readRawAudioChoice() {
  return readLocalStorageValue(RAW_AUDIO_KEY, null, RawAudioChoice);
}
const CleanupGrant = Schema.NullOr(Schema.String);
const decodeChoice = Schema.decodeSync(Schema.fromJsonString(AudioChoice));

function readSaveMarker(id: string | undefined) {
  try {
    return id ? window.localStorage.getItem(savedKey(id)) : null;
  } catch {
    return undefined;
  }
}

// Bind this recording to this act of consent, even if the user later reselects the same destination.
export function bindAudioGrant(id: string) {
  try {
    let cachedRaw: string | null = null;
    let choice: AudioChoice = null;
    const current = () => {
      const raw = window.localStorage.getItem(AUDIO_KEY);
      if (raw !== cachedRaw) {
        choice = raw ? decodeChoice(raw) : null;
        cachedRaw = raw;
      }
      const active = activeChoice(choice, readSaveMarker(pendingGrant(choice)?.id));
      return active === "off" ? null : active;
    };
    const bound = current();
    if (bound?.id !== id) return () => false;
    return () => {
      try {
        return sameGrant(current(), bound);
      } catch {
        return false;
      }
    };
  } catch {
    return () => false;
  }
}
export function readCleanupGrant() {
  return readLocalStorageValue(CLEANUP_KEY, null, CleanupGrant);
}
