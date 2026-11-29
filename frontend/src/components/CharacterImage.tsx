import { useState } from 'react'
import { SPECIES } from '../constants/species'
import type { SpeciesId } from '../types/pet'

interface CharacterImageProps {
  speciesId: SpeciesId
  className?: string
}

const EXTENSIONS = ['svg', 'png'] as const

export function CharacterImage({ speciesId, className }: CharacterImageProps) {
  const [failed, setFailed] = useState<{ id: SpeciesId; exts: string[] }>({
    id: speciesId,
    exts: [],
  })
  const info = SPECIES[speciesId]
  const failedExts = failed.id === speciesId ? failed.exts : []
  const ext = EXTENSIONS.find((e) => !failedExts.includes(e))
  const allFailed = ext === undefined

  if (allFailed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 ${className ?? ''}`}
        role="img"
        aria-label={info.name}
      >
        <span className="text-8xl leading-none drop-shadow-sm">{info.emoji}</span>
        <span className="rounded-full bg-white/70 px-4 py-1 text-lg font-bold text-[#6b4f3a] shadow-sm">
          {info.name}
        </span>
      </div>
    )
  }

  return (
    <img
      key={ext}
      src={`/assets/characters/${speciesId}.${ext}`}
      alt={info.name}
      draggable={false}
      onError={() =>
        setFailed((prev) =>
          prev.id === speciesId
            ? { id: speciesId, exts: [...prev.exts, ext] }
            : { id: speciesId, exts: [ext] },
        )
      }
      className={`object-contain drop-shadow-md ${className ?? ''}`}
    />
  )
}
