/**
 * Wake-word matching for the hands-free "say hello to start" feature.
 *
 * Whole-word matching: the legacy code used substring checks, so "they want a
 * burger" (contains "hey") or "chello" would start the microphone.
 */

const WAKE_PHRASES = ["hello", "hey", "hi there", "hey there"];

const WAKE_PATTERN = new RegExp(`(^|[^\\p{L}\\p{N}])(${WAKE_PHRASES.join("|")})(?![\\p{L}\\p{N}])`, "iu");

export function isWakeWord(transcript: string): boolean {
  return WAKE_PATTERN.test(transcript.trim());
}
