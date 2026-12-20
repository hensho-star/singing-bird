// Reads short instructions aloud with the phone's built-in Hebrew voice,
// when the phone has one. The text is always shown on screen as well.

let enabled = true

export function setVoiceEnabled(on: boolean): void {
  enabled = on
  if (!on) stopSpeaking()
}

function hebrewVoice(): SpeechSynthesisVoice | undefined {
  if (!('speechSynthesis' in window)) return undefined
  return speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('he') || v.lang.startsWith('iw'))
}

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function speak(text: string): void {
  if (!enabled || !canSpeak()) return
  // Emoji are not read aloud.
  const clean = text.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim()
  if (!clean) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(clean)
  u.lang = 'he-IL'
  const v = hebrewVoice()
  if (v) u.voice = v
  u.rate = 0.95
  u.pitch = 1.15
  speechSynthesis.speak(u)
}

export function stopSpeaking(): void {
  if (canSpeak()) speechSynthesis.cancel()
}

// Some browsers load the voice list late.
if (canSpeak()) speechSynthesis.addEventListener?.('voiceschanged', () => undefined)

export function isSpeaking(): boolean {
  return canSpeak() && speechSynthesis.speaking
}
