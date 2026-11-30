import { useState } from 'react'
import { MAX_HAPPINESS, MAX_HUNGER, weightLabel } from '../services/evolution'
import { isMuted, setMuted } from '../services/sound'

interface StatusBarProps {
  hunger: number
  happiness: number
  weight: number
  onOpenAdmin: () => void
}

function RiceBall({ filled }: { filled: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`text-xl leading-none transition-opacity ${filled ? 'opacity-100' : 'opacity-25 grayscale'}`}
    >
      🍙
    </span>
  )
}

function Heart({ filled }: { filled: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`text-xl leading-none transition-opacity ${filled ? 'opacity-100' : 'opacity-25 grayscale'}`}
    >
      ❤️
    </span>
  )
}

export function StatusBar({ hunger, happiness, weight, onOpenAdmin }: StatusBarProps) {
  const [muted, setMutedState] = useState(() => isMuted())
  const label = weightLabel(weight)
  const overweight = label === 'ふとりすぎ'

  const toggleMute = () => {
    const next = !muted
    setMuted(next)
    setMutedState(next)
  }

  return (
    <header className="relative z-10 flex items-center justify-between gap-1 rounded-b-3xl border-b-4 border-[#e8d3b5] bg-[#f7e8d0]/95 px-2 pb-2 pt-3 shadow-sm">
      <div className="flex items-center gap-1">
        <span className="whitespace-nowrap rounded-full bg-white/80 px-1.5 py-1 text-[10px] font-bold text-[#6b4f3a] shadow-sm">
          おなか
        </span>
        <div className="flex items-center gap-0.5" aria-label={`おなか ${hunger}/${MAX_HUNGER}`}>
          {Array.from({ length: MAX_HUNGER }, (_, i) => (
            <RiceBall key={i} filled={i < hunger} />
          ))}
        </div>
      </div>

      <div className="flex items-center gap-1">
        <span className="whitespace-nowrap rounded-full bg-white/80 px-1.5 py-1 text-[10px] font-bold text-[#6b4f3a] shadow-sm">
          きげん
        </span>
        <div className="flex items-center gap-0.5" aria-label={`きげん ${happiness}/${MAX_HAPPINESS}`}>
          {Array.from({ length: MAX_HAPPINESS }, (_, i) => (
            <Heart key={i} filled={i < happiness} />
          ))}
        </div>
      </div>

      <div
        className={`flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-xs font-bold shadow-sm ${
          overweight ? 'bg-[#e88f8f] text-white' : 'bg-white/80 text-[#6b4f3a]'
        }`}
        aria-label={`たいじゅう ${weight} ${label}`}
        title={`たいじゅう ${weight}（${label}）`}
      >
        <span aria-hidden="true">⚖️</span>
        <span>{weight}</span>
      </div>

      <button
        type="button"
        onClick={toggleMute}
        aria-label={muted ? 'おとを つける' : 'おとを けす'}
        aria-pressed={muted}
        className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/70 text-2xl shadow-sm transition-transform active:scale-90"
      >
        {muted ? '🔇' : '🔊'}
      </button>

      <button
        type="button"
        onClick={onOpenAdmin}
        aria-label="おとなよう せってい"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/70 text-xl shadow-sm transition-transform active:scale-90"
      >
        ⚙️
      </button>
    </header>
  )
}
