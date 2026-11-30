import { useCallback, useEffect, useRef, useState } from 'react'
import type { Stage } from '../types/pet'

export type PetActivity = 'idle' | 'walk' | 'sleep' | 'play'

export interface PetBehavior {
  activity: PetActivity
  x: number
  facing: 1 | -1
  toyX: number
  walkDuration: number
}

const MIN_X = 30
const MAX_X = 70
const WALK_SPEED = 22 // 1秒あたりの移動量（%）

const randomBetween = (min: number, max: number): number =>
  min + Math.random() * (max - min)

export function usePetBehavior(
  stage: Stage,
  playSignal: number,
): PetBehavior {
  const [activity, setActivity] = useState<PetActivity>('idle')
  const [x, setXState] = useState(50)
  const [facing, setFacing] = useState<1 | -1>(1)
  const [toyX, setToyX] = useState(50)
  const [walkDuration, setWalkDuration] = useState(1)

  const xRef = useRef(50)
  const timerRef = useRef<number | null>(null)
  const playSignalRef = useRef(playSignal)

  const setX = useCallback((value: number) => {
    xRef.current = value
    setXState(value)
  }, [])

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const schedule = useCallback(
    (fn: () => void, ms: number) => {
      clearTimer()
      timerRef.current = window.setTimeout(fn, ms)
    },
    [clearTimer],
  )

  const startWalk = useCallback(() => {
    const current = xRef.current
    let target = randomBetween(MIN_X, MAX_X)
    if (Math.abs(target - current) < 10) {
      target = current < (MIN_X + MAX_X) / 2 ? MAX_X : MIN_X
    }
    const distance = Math.abs(target - current)
    const duration = Math.max(0.8, distance / WALK_SPEED)
    setFacing(target >= current ? 1 : -1)
    setWalkDuration(duration)
    setX(target)
    setActivity('walk')
    schedule(() => setActivity('idle'), duration * 1000 + 150)
  }, [schedule, setX])

  const startSleep = useCallback(() => {
    setActivity('sleep')
    schedule(() => setActivity('idle'), randomBetween(6000, 10000))
  }, [schedule])

  const startPlay = useCallback(() => {
    const ball = randomBetween(30, 70)
    setToyX(ball)
    setFacing(ball >= xRef.current ? 1 : -1)
    setActivity('play')
    schedule(() => setActivity('idle'), 5000)
  }, [schedule])

  // たまごは歩き回らない
  useEffect(() => {
    if (stage === 'egg') {
      clearTimer()
      setActivity('idle')
    }
  }, [stage, clearTimer])

  // アイドル中に次の行動をランダムに決める
  useEffect(() => {
    if (activity !== 'idle' || stage === 'egg') return
    const delay = randomBetween(2500, 5000)
    const timer = window.setTimeout(() => {
      const roll = Math.random()
      if (roll < 0.45) startWalk()
      else if (roll < 0.7) startSleep()
      else startPlay()
    }, delay)
    return () => window.clearTimeout(timer)
  }, [activity, stage, startWalk, startSleep, startPlay])

  // 「あそぶ」ボタンが押されたらボール遊びを始める
  useEffect(() => {
    if (playSignal > playSignalRef.current) {
      playSignalRef.current = playSignal
      if (stage !== 'egg') startPlay()
    }
  }, [playSignal, stage, startPlay])

  useEffect(() => clearTimer, [clearTimer])

  return { activity, x, facing, toyX, walkDuration }
}
