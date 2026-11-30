import { SPECIES } from '../constants/species'
import type { PetEvent } from '../types/pet'

interface IdleReportModalProps {
  open: boolean
  events: PetEvent[]
  now: number
  onDismiss: () => void
}

function formatRelative(at: number, now: number): string {
  const diff = Math.max(0, now - at)
  if (diff < 60) return 'たったいま'
  if (diff < 3600) return `${Math.floor(diff / 60)}ふんまえ`
  if (diff < 86400) return `${Math.floor(diff / 3600)}じかんまえ`
  const days = Math.floor(diff / 86400)
  return `${days}にちまえ`
}

function formatClock(at: number): string {
  const d = new Date(at * 1000)
  const h = d.getHours()
  const m = d.getMinutes()
  return `${h}:${m.toString().padStart(2, '0')}ごろ`
}

function eventText(event: PetEvent): { emoji: string; text: string } {
  switch (event.type) {
    case 'hungry':
      return { emoji: '🍚', text: 'おなかが ぺこぺこに なったよ' }
    case 'poop_full':
      return { emoji: '💩', text: 'うんちが いっぱいに なったよ' }
    case 'sick':
      return { emoji: '🤒', text: 'ぐあいが わるくなったよ' }
    case 'died':
      return { emoji: '🌟', text: 'おほしさまに なったよ' }
    case 'evolved': {
      const name = event.speciesId ? SPECIES[event.speciesId].name : ''
      return { emoji: '✨', text: `へんしんしたよ！ ${name}` }
    }
  }
}

export function IdleReportModal({ open, events, now, onDismiss }: IdleReportModalProps) {
  if (!open || events.length === 0) return null

  return (
    <div
      className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#2b2b3b]/70 p-6"
      role="alertdialog"
      aria-modal="true"
      aria-label="おるすばん レポート"
    >
      <div className="flex max-h-[80dvh] w-full max-w-xs flex-col items-center gap-3 overflow-y-auto rounded-3xl border-4 border-[#f7e8d0] bg-[#fdf6ec] p-6 text-center shadow-2xl">
        <p className="text-2xl" aria-hidden="true">
          📋
        </p>
        <p className="text-xl font-bold text-[#6b4f3a]">おるすばん レポート</p>
        <p className="text-xs text-[#8a6a52]">あなたが いないあいだに おきたこと</p>

        <ul className="flex w-full flex-col gap-2 text-left">
          {events.map((event) => {
            const { emoji, text } = eventText(event)
            return (
              <li
                key={event.id}
                className="flex items-start gap-2 rounded-2xl bg-[#f7e8d0]/60 px-3 py-2"
              >
                <span className="text-xl leading-none" aria-hidden="true">
                  {emoji}
                </span>
                <span className="flex flex-col">
                  <span className="text-sm font-bold text-[#6b4f3a]">{text}</span>
                  <span className="text-[10px] text-[#8a6a52]">
                    {formatClock(event.at)}（{formatRelative(event.at, now)}）
                  </span>
                </span>
              </li>
            )
          })}
        </ul>

        <button
          type="button"
          onClick={onDismiss}
          className="mt-1 h-14 w-full rounded-2xl bg-[#f2b8c6] text-base font-bold text-[#6b4f3a] shadow active:scale-95"
        >
          わかった！
        </button>
      </div>
    </div>
  )
}
