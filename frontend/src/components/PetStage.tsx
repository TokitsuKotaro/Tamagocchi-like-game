import { useEffect, useRef, useState } from 'react'
import { SPECIES_BEHAVIOR } from '../constants/speciesBehavior'
import { SPECIES } from '../constants/species'
import { usePetBehavior } from '../hooks/usePetBehavior'
import type { FloatingEffect } from '../hooks/usePetGame'
import type { PetState, SpeciesId } from '../types/pet'
import { CharacterImage } from './CharacterImage'

interface PetStageProps {
  pet: PetState
  effects: FloatingEffect[]
  jumpKey: number
  playSignal: number
  onPet: () => void
  onMedicine: () => void
}

function backgroundFor(speciesId: SpeciesId, stage: PetState['stage']): string {
  if (stage === 'egg' || stage === 'baby') return '/assets/backgrounds/sea.png'
  if (speciesId.startsWith('child_sea') || speciesId.startsWith('adult_sea'))
    return '/assets/backgrounds/sea.png'
  if (speciesId.startsWith('child_land') || speciesId.startsWith('adult_land'))
    return '/assets/backgrounds/land.png'
  return '/assets/backgrounds/magic.png'
}

function fallbackGradient(speciesId: SpeciesId): string {
  if (speciesId.startsWith('child_land') || speciesId.startsWith('adult_land'))
    return 'from-[#dff0d8] via-[#eef7e6] to-[#fdf6ec]'
  if (speciesId.startsWith('child_magic') || speciesId.startsWith('adult_magic'))
    return 'from-[#e6dcf7] via-[#f3ecfb] to-[#fdf6ec]'
  return 'from-[#bfe3ec] via-[#e3f3f7] to-[#fdf6ec]'
}

interface PoopSpot {
  id: number
  x: number
  y: number
}

export function PetStage({ pet, effects, jumpKey, playSignal, onPet, onMedicine }: PetStageProps) {
  const [failedBg, setFailedBg] = useState<string | null>(null)
  const info = SPECIES[pet.speciesId]
  const speciesBehavior = SPECIES_BEHAVIOR[pet.speciesId]
  const hungry = pet.hunger === 0
  const sick = pet.sick
  const dead = pet.dead
  const background = backgroundFor(pet.speciesId, pet.stage)
  const bgFailed = failedBg === background

  const { activity, x, facing, toyX, walkDuration } = usePetBehavior(
    pet.stage,
    playSignal,
  )
  const sleeping = activity === 'sleep'
  const playing = activity === 'play'
  const walking = activity === 'walk'

  // うんちの位置をランダムに（増えた分だけ新しく決める）
  const poopSpotsRef = useRef<PoopSpot[]>([])
  const poopIdRef = useRef(0)
  const [poopSpots, setPoopSpots] = useState<PoopSpot[]>([])
  useEffect(() => {
    const spots = [...poopSpotsRef.current]
    while (spots.length < pet.poopCount) {
      poopIdRef.current += 1
      spots.push({
        id: poopIdRef.current,
        x: 8 + Math.random() * 76,
        y: 6 + Math.random() * 22,
      })
    }
    const next = spots.slice(0, pet.poopCount)
    poopSpotsRef.current = next
    setPoopSpots(next)
  }, [pet.poopCount])

  const innerAnimation = dead
    ? ''
    : sleeping
      ? 'animate-sleep-breathe'
      : playing
        ? speciesBehavior.playAnimation
        : walking
          ? speciesBehavior.walkAnimation
          : speciesBehavior.idleAnimation

  return (
    <main className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden">
      {!bgFailed && (
        <img
          src={background}
          alt=""
          aria-hidden="true"
          draggable={false}
          onError={() => setFailedBg(background)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
      )}
      {bgFailed && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 bg-gradient-to-b ${fallbackGradient(pet.speciesId)}`}
        />
      )}

      {hungry && !sick && !dead && (
        <div className="absolute left-1/2 top-4 z-10 -translate-x-1/2 animate-wiggle rounded-2xl border-2 border-[#e8d3b5] bg-white/95 px-4 py-2 text-center shadow-md">
          <p className="text-base font-bold text-[#6b4f3a]">おなか ぺこぺこ…</p>
          <p className="text-xs text-[#8a6a52]">ごはんを たべたいよ</p>
        </div>
      )}

      {sick && !dead && (
        <div className="absolute left-1/2 top-4 z-10 flex -translate-x-1/2 flex-col items-center gap-2 rounded-2xl border-2 border-[#e88f8f] bg-white/95 px-4 py-2 text-center shadow-md">
          <p className="text-base font-bold text-[#c25b5b]">ぐあいが わるいよ…</p>
          <p className="text-xs text-[#8a6a52]">おくすりを のませてね</p>
          <button
            type="button"
            onClick={onMedicine}
            className="mt-1 flex h-14 items-center gap-2 rounded-2xl bg-[#a8d5a2] px-5 text-base font-bold text-[#2f5d2a] shadow active:scale-95"
          >
            <span aria-hidden="true" className="text-2xl">💊</span>
            おくすり
          </button>
        </div>
      )}

      {sleeping && !sick && !dead && (
        <div className="absolute left-1/2 top-4 z-10 -translate-x-1/2 rounded-2xl border-2 border-[#e8d3b5] bg-white/95 px-4 py-2 text-center shadow-md">
          <p className="text-base font-bold text-[#6b4f3a]">すやすや…</p>
        </div>
      )}

      {playing && !sick && !dead && (
        <div className="absolute left-1/2 top-4 z-10 -translate-x-1/2 rounded-2xl border-2 border-[#e8d3b5] bg-white/95 px-4 py-2 text-center shadow-md">
          <p className="text-base font-bold text-[#6b4f3a]">
            {speciesBehavior.playLabel}
          </p>
        </div>
      )}

      {/* うんち（ランダムな位置に出現） */}
      {poopSpots.map((spot) => (
        <span
          key={spot.id}
          aria-hidden="true"
          className="absolute z-10 animate-poop-drop text-2xl"
          style={{ left: `${spot.x}%`, bottom: `${spot.y}%` }}
        >
          💩
        </span>
      ))}
      {pet.poopCount > 0 && (
        <span className="sr-only" role="status">
          うんち {pet.poopCount}こ
        </span>
      )}

      {/* 進化先ごとのあそび道具 */}
      {playing && !sick && !dead && (
        <span
          aria-hidden="true"
          className="absolute bottom-16 z-10 animate-ball-bounce text-4xl"
          style={{ left: `${toyX}%` }}
        >
          {speciesBehavior.playItem}
        </span>
      )}

      <div className="pointer-events-none absolute inset-0 z-10">
        {effects.map((effect) => (
          <span
            key={effect.id}
            className="absolute bottom-40 animate-heart-pop text-3xl"
            style={{ left: `${effect.x}%` }}
          >
            {effect.emoji}
          </span>
        ))}
      </div>

      {/* キャラクター（左右に移動） */}
      <div
        className="absolute bottom-16 z-10"
        style={{
          left: `${x}%`,
          transform: 'translateX(-50%)',
          transition: `left ${walkDuration}s linear`,
        }}
      >
        <button
          type="button"
          onClick={onPet}
          aria-label={`${info.name}を なでる`}
          className="relative flex h-56 w-56 items-center justify-center rounded-full outline-none transition-transform active:scale-95"
        >
          {/* ねているときの 💤 */}
          {sleeping && !sick && !dead && (
            <span aria-hidden="true" className="pointer-events-none absolute right-6 top-2 z-10">
              <span className="absolute animate-zzz text-2xl" style={{ animationDelay: '0s' }}>💤</span>
              <span className="absolute animate-zzz text-xl" style={{ animationDelay: '0.7s' }}>💤</span>
              <span className="absolute animate-zzz text-lg" style={{ animationDelay: '1.4s' }}>💤</span>
            </span>
          )}

          {!sleeping && !playing && !sick && !dead && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-8 top-5 z-10 animate-sparkle text-2xl"
            >
              {speciesBehavior.playEffect}
            </span>
          )}

          <div key={jumpKey} className={jumpKey > 0 && !dead ? 'animate-jump' : ''}>
            <div
              className={sleeping || dead ? '' : 'animate-float'}
              style={
                dead
                  ? { opacity: 0.55, filter: 'grayscale(1)' }
                  : sleeping
                    ? { transform: 'rotate(-14deg)' }
                    : undefined
              }
            >
              <div className={innerAnimation}>
                <div
                  style={{
                    transform: `scaleX(${facing})`,
                    transition: 'transform 0.25s ease',
                  }}
                >
                  <CharacterImage speciesId={pet.speciesId} className="h-48 w-48" />
                </div>
              </div>
            </div>
          </div>
        </button>
      </div>
    </main>
  )
}
