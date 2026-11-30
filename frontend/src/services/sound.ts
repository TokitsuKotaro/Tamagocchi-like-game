export type SoundName =
  | 'tap'
  | 'pet'
  | 'feed'
  | 'play'
  | 'clean'
  | 'evolve'
  | 'sick'
  | 'medicine'
  | 'death'
  | 'poop'

const MUTE_KEY = 'henshin-tamago:muted'

const cache = new Map<SoundName, HTMLAudioElement>()

export function isMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

export function setMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0')
  } catch {
    // ignore
  }
}

function getAudio(name: SoundName): HTMLAudioElement {
  let audio = cache.get(name)
  if (!audio) {
    audio = new Audio(`/assets/sounds/${name}.ogg`)
    audio.preload = 'auto'
    cache.set(name, audio)
  }
  return audio
}

export function playSound(name: SoundName): void {
  if (isMuted()) return
  try {
    const audio = getAudio(name)
    audio.currentTime = 0
    void audio.play().catch(() => {
      // 自動再生制限などで失敗しても無視
    })
  } catch {
    // ignore
  }
}

export function vibrate(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern)
    }
  } catch {
    // ignore
  }
}
