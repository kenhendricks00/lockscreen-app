import { setAudioModeAsync } from 'expo-audio';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

import { audioRoute } from '../modules/audio-route';
import type { ReadAloud, SpeakDetail } from './config';
import type { PushNote } from './pushover';

export const canDetectHeadphones = !!audioRoute?.speak;

const MAX_READ = 3;
let audioSetup: Promise<void> | undefined;

async function say(lines: string[], mode: ReadAloud, rate: number, onHeadphones: boolean, preview = false) {
  if (mode === 'off' || !lines.length) return;
  if (mode === 'headphones' && !onHeadphones) return;

  if (Platform.OS !== 'web') {
    audioSetup ??= setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' })
      .catch(() => { audioSetup = undefined; });
    await audioSetup;
  }

  // Even in Always mode, a batch started on headphones must stay private.
  if (audioRoute?.speak) {
    await audioRoute.speak(lines, onHeadphones, rate, preview);
  } else if (mode === 'always' && !onHeadphones) {
    if (preview) await Speech.stop();
    for (const line of lines) Speech.speak(line, { rate });
  }
}

/** Says a short test line, if the mode allows speaking right now. */
export function previewReadAloud(mode: ReadAloud, rate: number) {
  return say(['New notifications will be read aloud.'], mode, rate, audioRoute?.isHeadphonesConnected() ?? false, true);
}

/** Reads new notifications aloud, oldest first; a big backlog is summarized. */
export function readAloud(fresh: PushNote[], mode: ReadAloud, detail: SpeakDetail, rate: number) {
  if (!fresh.length || mode === 'off') return;
  const onHeadphones = audioRoute?.isHeadphonesConnected() ?? false;
  if (detail === 'private' && !onHeadphones) {
    return say([fresh.length === 1 ? 'New notification.' : `${fresh.length} notifications.`], mode, rate, false);
  }
  const lines = fresh.slice(0, MAX_READ).reverse()
    .map((note) => detail === 'title' ? note.title : `${note.title}. ${note.message}`);
  const rest = fresh.length - lines.length;
  if (rest > 0) lines.push(`And ${rest} more notification${rest === 1 ? '' : 's'}.`);
  return say(lines, mode, rate, onHeadphones);
}
