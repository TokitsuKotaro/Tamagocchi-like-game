import { useEffect, useState } from 'react'
import { growthInfo } from '../services/evolution'
import type { PetState } from '../types/pet'

interface GrowthGaugeProps {
  pet: PetState
}

function formatRemaining(seconds: number): string {
  if (seconds <= 0) return 'まもなく'
  const totalMinutes = Math.floor(seconds / 60)
  const days = Math.floor(totalMinutes / (60 * 24))
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60)
  const minutes = totalMinutes % 60
  if (days > 0) return `あと ${days}にち ${hours}じかん`
  if (hours > 0) return `あと ${hours}じかん ${minutes}ふん`
  return `あと ${minutes}ふん`
}

export function GrowthGauge({ pet }: GrowthGaugeProps) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000))

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Math.floor(Date.now() / 1000))
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const info = growthInfo(pet, now)
  const percent = Math.round(info.progress * 100)

  return (
    <div
      className="relative z-10 flex items-center gap-2 border-b-2 border-[#e8d3b5] bg-[#fdf6ec]/90 px-3 py-1.5"
      aria-label={`${info.nextLabel} ${formatRemaining(info.remainingSeconds)}`}
    >
      <span className="whitespace-nowrap text-[11px] font-bold text-[#6b4f3a]">
        {info.nextLabel}
      </span>
      <div
        className="h-3 min-w-0 flex-1 overflow-hidden rounded-full bg-[#e8d3b5]"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#f2b8c6] to-[#e88f8f] transition-all duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className="whitespace-nowrap text-[11px] font-bold text-[#8a6a52]">
        {info.isAdult ? '✨' : formatRemaining(info.remainingSeconds)}
      </span>
    </div>
  )
}
