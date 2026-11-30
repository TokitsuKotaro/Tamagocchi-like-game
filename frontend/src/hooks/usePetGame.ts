import { useCallback, useEffect, useRef, useState } from 'react'
import { SPECIES_BEHAVIOR } from '../constants/speciesBehavior'
import { petRepository } from '../services/petRepository'
import { playSound, vibrate } from '../services/sound'
import { unseenEvents } from '../services/evolution'
import type { ActionType, PetData, PetEvent, SpeciesId } from '../types/pet'

const USER_ID_KEY = 'henshin-tamago:userId'
const DEFAULT_USER_ID = 'daughter-01'

export function getUserId(): string {
  const stored = localStorage.getItem(USER_ID_KEY)
  if (stored) return stored
  localStorage.setItem(USER_ID_KEY, DEFAULT_USER_ID)
  return DEFAULT_USER_ID
}

export function setUserId(userId: string): void {
  localStorage.setItem(USER_ID_KEY, userId)
}

export interface FloatingEffect {
  id: number
  emoji: string
  x: number
}

export function usePetGame() {
  const [userId, setUserIdState] = useState<string>(() => getUserId())
  const [data, setData] = useState<PetData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [effects, setEffects] = useState<FloatingEffect[]>([])
  const [jumpKey, setJumpKey] = useState(0)
  const [playSignal, setPlaySignal] = useState(0)
  const [evolutionNotice, setEvolutionNotice] = useState<SpeciesId | null>(null)
  const [deathNotice, setDeathNotice] = useState(false)
  const [idleReport, setIdleReport] = useState<{
    events: PetEvent[]
    now: number
  } | null>(null)
  const effectId = useRef(0)
  const prevSickRef = useRef<boolean | null>(null)

  const reload = useCallback(async (id: string, showSpinner = true) => {
    if (showSpinner) setLoading(true)
    setError(null)
    try {
      const loaded = await petRepository.load(id)
      setData(loaded)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'よみこみに しっぱいしました')
    } finally {
      if (showSpinner) setLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    petRepository
      .load(userId)
      .then((loaded) => {
        if (cancelled) return
        setData(loaded)
        const unseen = unseenEvents(loaded)
        if (unseen.length > 0) {
          setIdleReport({ events: unseen, now: Math.floor(Date.now() / 1000) })
        }
      })
      .catch((e: unknown) => {
        if (!cancelled)
          setError(e instanceof Error ? e.message : 'よみこみに しっぱいしました')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  // 病気になった瞬間に音とバイブで知らせる
  useEffect(() => {
    const sick = data?.currentPet.sick ?? null
    if (sick === true && prevSickRef.current === false) {
      playSound('sick')
      vibrate([200, 100, 200])
    }
    prevSickRef.current = sick
  }, [data?.currentPet.sick])

  useEffect(() => {
    const timer = window.setInterval(() => {
      void reload(userId, false)
    }, 60_000)
    return () => window.clearInterval(timer)
  }, [userId, reload])

  const spawnEffect = useCallback((emoji: string) => {
    effectId.current += 1
    const id = effectId.current
    const x = 20 + Math.random() * 60
    setEffects((prev) => [...prev, { id, emoji, x }])
    window.setTimeout(() => {
      setEffects((prev) => prev.filter((effect) => effect.id !== id))
    }, 1400)
  }, [])

  const performAction = useCallback(
    async (action: ActionType) => {
      const previousSpeciesId = data?.currentPet.speciesId
      const wasDead = data?.currentPet.dead === true
      try {
        const result = await petRepository.performAction(userId, action)
        setData(result.data)
        setJumpKey((key) => key + 1)
        if (action === 'play') setPlaySignal((value) => value + 1)
        if (action === 'pet') {
          spawnEffect('💖')
          playSound('pet')
          vibrate(30)
        } else if (action === 'play') {
          spawnEffect(SPECIES_BEHAVIOR[result.data.currentPet.speciesId].playEffect)
          playSound('play')
          vibrate([20, 40, 20])
        } else if (action.startsWith('feed_')) {
          spawnEffect('✨')
          playSound('feed')
          vibrate(20)
        } else if (action === 'clean') {
          spawnEffect('🫧')
          playSound('clean')
          vibrate(20)
        } else if (action === 'medicine') {
          spawnEffect('💊')
          playSound('medicine')
          vibrate([30, 30, 30])
        }
        const evolved =
          result.evolved ||
          (previousSpeciesId !== undefined &&
            result.data.currentPet.speciesId !== previousSpeciesId)
        if (evolved) {
          setEvolutionNotice(result.data.currentPet.speciesId)
          playSound('evolve')
          vibrate([100, 50, 100, 50, 200])
        }
        if (result.died || (!wasDead && result.data.currentPet.dead)) {
          setDeathNotice(true)
          playSound('death')
          vibrate([300, 100, 300])
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'アクションに しっぱいしました')
      }
    },
    [userId, data, spawnEffect],
  )

  const reset = useCallback(async () => {
    const next = await petRepository.reset(userId)
    setData(next)
    setEvolutionNotice(null)
    setDeathNotice(false)
    setIdleReport(null)
  }, [userId])

  const changeUserId = useCallback((nextId: string) => {
    const trimmed = nextId.trim()
    if (!trimmed) return
    setUserId(trimmed)
    setUserIdState(trimmed)
  }, [])

  const dismissEvolutionNotice = useCallback(() => setEvolutionNotice(null), [])

  const dismissIdleReport = useCallback(async () => {
    setIdleReport(null)
    try {
      const next = await petRepository.markSeen(userId)
      setData(next)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'きろくに しっぱいしました')
    }
  }, [userId])

  return {
    userId,
    data,
    loading,
    error,
    effects,
    jumpKey,
    playSignal,
    evolutionNotice,
    deathNotice,
    idleReport,
    performAction,
    reset,
    reload,
    changeUserId,
    dismissEvolutionNotice,
    dismissIdleReport,
  }
}
