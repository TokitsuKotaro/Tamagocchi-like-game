import type {
  ActionResult,
  ActionType,
  PetData,
  PetEvent,
  PetPoints,
  PetState,
  SpeciesId,
} from '../types/pet'

export const MAX_HUNGER = 5
export const MAX_HAPPINESS = 5
export const MAX_POOP = 3
export const START_WEIGHT = 5
export const OVERWEIGHT = 12
export const MAX_WEIGHT = 15

export const HUNGER_DECAY_SECONDS = 2 * 60 * 60
export const HAPPINESS_DECAY_SECONDS = 3 * 60 * 60
export const POOP_INTERVAL_SECONDS = 4 * 60 * 60
export const WEIGHT_DECAY_SECONDS = 12 * 60 * 60

export const EGG_HATCH_SECONDS = 10 * 60
export const EGG_HATCH_GENTLE = 3
export const BABY_TO_CHILD_SECONDS = 12 * 60 * 60
export const CHILD_TO_ADULT_SECONDS = 36 * 60 * 60

export const SICK_DEATH_SECONDS = 24 * 60 * 60

export const MAX_EVENTS = 30

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

let eventCounter = 0

function makeEvent(at: number, type: PetEvent['type'], speciesId?: SpeciesId): PetEvent {
  eventCounter += 1
  return {
    id: `${at}-${eventCounter}-${Math.random().toString(36).slice(2, 8)}`,
    at,
    type,
    ...(speciesId ? { speciesId } : {}),
  }
}

function appendEvents(data: PetData, events: PetEvent[]): PetData {
  if (events.length === 0) return data
  const merged = [...(data.events ?? []), ...events]
  return { ...data, events: merged.slice(-MAX_EVENTS) }
}

export function createEggPet(now: number, name = 'ぷにちゃん'): PetState {
  return {
    name,
    stage: 'egg',
    speciesId: 'egg_01',
    hunger: MAX_HUNGER,
    happiness: MAX_HAPPINESS,
    poopCount: 0,
    weight: START_WEIGHT,
    sick: false,
    sickSince: null,
    dead: false,
    points: { sea: 0, land: 0, magic: 0, active: 0, gentle: 0 },
    bornAt: now,
    lastUpdatedAt: now,
  }
}

/** 古いセーブデータ（weight/sick/sickSince/dead が無い）を補完する */
export function normalizePet(pet: PetState): PetState {
  const weight = typeof pet.weight === 'number' ? pet.weight : START_WEIGHT
  const sick = pet.sick === true
  const sickSince = typeof pet.sickSince === 'number' ? pet.sickSince : null
  const dead = pet.dead === true
  if (
    weight === pet.weight &&
    sick === pet.sick &&
    sickSince === pet.sickSince &&
    dead === pet.dead
  ) {
    return pet
  }
  return { ...pet, weight, sick, sickSince, dead }
}

/** 古いセーブデータ（events/lastSeenAt が無い）を補完する */
export function normalizeData(data: PetData, now: number): PetData {
  const events = Array.isArray(data.events) ? data.events : []
  const lastSeenAt =
    typeof data.lastSeenAt === 'number' ? data.lastSeenAt : now
  if (events === data.events && lastSeenAt === data.lastSeenAt) return data
  return { ...data, events, lastSeenAt }
}

export function createNewPetData(
  userId: string,
  now: number,
  name?: string,
): PetData {
  return {
    userId,
    currentPet: createEggPet(now, name),
    encyclopedia: ['egg_01'],
    events: [],
    lastSeenAt: now,
  }
}

export function resetPet(data: PetData, now: number): PetData {
  return {
    ...data,
    currentPet: createEggPet(now, data.currentPet.name),
    lastSeenAt: now,
  }
}

export function pickChildSpecies(points: PetPoints): SpeciesId {
  const { sea, land, magic } = points
  if (sea >= land && sea >= magic) return 'child_sea'
  if (land >= magic) return 'child_land'
  return 'child_magic'
}

export function pickAdultSpecies(
  childSpeciesId: SpeciesId,
  points: PetPoints,
): SpeciesId {
  const diff = points.gentle - points.active
  switch (childSpeciesId) {
    case 'child_sea':
      if (diff >= 2) return 'adult_sea_fish'
      if (diff <= -2) return 'adult_sea_shark'
      return 'adult_sea_seal'
    case 'child_land':
      if (diff >= 2) return 'adult_land_panda'
      if (diff <= -2) return 'adult_land_trex'
      return 'adult_land_tricera'
    case 'child_magic':
      if (diff >= 2) return 'adult_magic_fairy'
      if (diff <= -2) return 'adult_magic_dragon'
      return 'adult_magic_ghost'
    default:
      return 'adult_magic_ghost'
  }
}

export function evolveIfNeeded(pet: PetState, now: number): PetState {
  // 病気・死亡中は進化しない
  if (pet.sick || pet.dead) return pet
  switch (pet.stage) {
    case 'egg':
      if (
        pet.points.gentle >= EGG_HATCH_GENTLE ||
        now - pet.bornAt >= EGG_HATCH_SECONDS
      ) {
        return { ...pet, stage: 'baby', speciesId: 'baby_01' }
      }
      return pet
    case 'baby':
      if (now - pet.bornAt >= BABY_TO_CHILD_SECONDS) {
        return {
          ...pet,
          stage: 'child',
          speciesId: pickChildSpecies(pet.points),
        }
      }
      return pet
    case 'child':
      if (now - pet.bornAt >= CHILD_TO_ADULT_SECONDS) {
        return {
          ...pet,
          stage: 'adult',
          speciesId: pickAdultSpecies(pet.speciesId, pet.points),
        }
      }
      return pet
    case 'adult':
      return pet
  }
}

/** 病気の発症・死亡判定を適用する。発症時刻は実際に閾値を超えた時刻を使う */
function applySicknessRules(
  pet: PetState,
  now: number,
  onsetAt?: number,
): PetState {
  if (pet.dead) return pet

  let next = pet
  // 発症: 空腹・うんち放置・太りすぎ
  if (
    !next.sick &&
    (next.hunger <= 0 || next.poopCount >= MAX_POOP || next.weight >= OVERWEIGHT)
  ) {
    next = { ...next, sick: true, sickSince: onsetAt ?? now }
  }
  // 死亡: 病気のまま24時間経過
  if (next.sick && next.sickSince !== null && now - next.sickSince >= SICK_DEATH_SECONDS) {
    next = { ...next, dead: true }
  }
  return next
}

function withEncyclopedia(data: PetData, pet: PetState): PetData {
  if (data.encyclopedia.includes(pet.speciesId)) return data
  return { ...data, encyclopedia: [...data.encyclopedia, pet.speciesId] }
}

/** 空腹が0になった時刻（既に0なら null） */
function hungerZeroAt(pet: PetState): number | null {
  if (pet.hunger <= 0) return null
  return pet.lastUpdatedAt + pet.hunger * HUNGER_DECAY_SECONDS
}

/** うんちが上限に達した時刻（既に上限なら null） */
function poopFullAt(pet: PetState): number | null {
  if (pet.poopCount >= MAX_POOP) return null
  return pet.lastUpdatedAt + (MAX_POOP - pet.poopCount) * POOP_INTERVAL_SECONDS
}

export function applyTimeElapsed(data: PetData, now: number): PetData {
  const base = normalizeData(data, now)
  const pet = normalizePet(base.currentPet)
  if (pet.dead) {
    if (pet === base.currentPet && base === data) return data
    return { ...base, currentPet: pet }
  }
  if (now <= pet.lastUpdatedAt) {
    if (pet === base.currentPet && base === data) return data
    return { ...base, currentPet: pet }
  }

  const events: PetEvent[] = []
  const elapsed = now - pet.lastUpdatedAt
  const hungerLoss = Math.floor(elapsed / HUNGER_DECAY_SECONDS)
  const happinessLoss = Math.floor(elapsed / HAPPINESS_DECAY_SECONDS)
  const poopGain = Math.floor(elapsed / POOP_INTERVAL_SECONDS)
  const weightLoss = Math.floor(elapsed / WEIGHT_DECAY_SECONDS)

  const zeroAt = hungerZeroAt(pet)
  const fullAt = poopFullAt(pet)

  const decayed: PetState = {
    ...pet,
    hunger: clamp(pet.hunger - hungerLoss, 0, MAX_HUNGER),
    happiness: clamp(pet.happiness - happinessLoss, 0, MAX_HAPPINESS),
    poopCount: clamp(pet.poopCount + poopGain, 0, MAX_POOP),
    weight: clamp(pet.weight - weightLoss, 1, MAX_WEIGHT),
    lastUpdatedAt: now,
  }

  if (zeroAt !== null && decayed.hunger === 0 && zeroAt <= now) {
    events.push(makeEvent(zeroAt, 'hungry'))
  }
  if (fullAt !== null && decayed.poopCount >= MAX_POOP && fullAt <= now) {
    events.push(makeEvent(fullAt, 'poop_full'))
  }

  // 発症時刻は実際に条件を満たした時刻を推定する
  let onsetAt: number | undefined
  if (!pet.sick) {
    const candidates: number[] = []
    if (decayed.hunger <= 0 && zeroAt !== null) candidates.push(zeroAt)
    if (decayed.poopCount >= MAX_POOP && fullAt !== null) candidates.push(fullAt)
    if (decayed.weight >= OVERWEIGHT) {
      // 体重は時間経過で減るだけなので、この経路では発症しない
    }
    if (candidates.length > 0) onsetAt = Math.min(...candidates)
  }

  const withSickness = applySicknessRules(decayed, now, onsetAt)
  if (!pet.sick && withSickness.sick && withSickness.sickSince !== null) {
    events.push(makeEvent(withSickness.sickSince, 'sick'))
  }
  if (!pet.dead && withSickness.dead) {
    const diedAt =
      withSickness.sickSince !== null
        ? withSickness.sickSince + SICK_DEATH_SECONDS
        : now
    events.push(makeEvent(Math.min(diedAt, now), 'died'))
  }

  const evolved = evolveIfNeeded(withSickness, now)
  if (evolved.speciesId !== withSickness.speciesId) {
    events.push(makeEvent(now, 'evolved', evolved.speciesId))
  }

  const withPet = { ...base, currentPet: evolved }
  return withEncyclopedia(appendEvents(withPet, events), evolved)
}

function applyActionEffect(pet: PetState, action: ActionType): PetState {
  switch (action) {
    case 'feed_sea':
      return {
        ...pet,
        hunger: clamp(pet.hunger + 1, 0, MAX_HUNGER),
        weight: clamp(pet.weight + 1, 1, MAX_WEIGHT),
        points: { ...pet.points, sea: pet.points.sea + 1 },
      }
    case 'feed_land':
      return {
        ...pet,
        hunger: clamp(pet.hunger + 1, 0, MAX_HUNGER),
        weight: clamp(pet.weight + 1, 1, MAX_WEIGHT),
        points: { ...pet.points, land: pet.points.land + 1 },
      }
    case 'feed_magic':
      return {
        ...pet,
        hunger: clamp(pet.hunger + 1, 0, MAX_HUNGER),
        weight: clamp(pet.weight + 1, 1, MAX_WEIGHT),
        points: { ...pet.points, magic: pet.points.magic + 1 },
      }
    case 'play':
      return {
        ...pet,
        happiness: clamp(pet.happiness + 1, 0, MAX_HAPPINESS),
        weight: clamp(pet.weight - 1, 1, MAX_WEIGHT),
        points: { ...pet.points, active: pet.points.active + 1 },
      }
    case 'pet':
      return {
        ...pet,
        happiness: clamp(pet.happiness + 1, 0, MAX_HAPPINESS),
        points: { ...pet.points, gentle: pet.points.gentle + 1 },
      }
    case 'clean':
      return { ...pet, poopCount: 0 }
    case 'medicine':
      return { ...pet, sick: false, sickSince: null }
  }
}

export function applyAction(
  data: PetData,
  action: ActionType,
  now: number,
): ActionResult {
  const previousSpeciesId = data.currentPet.speciesId
  const wasDead = data.currentPet.dead === true
  const elapsed = applyTimeElapsed(data, now)
  if (elapsed.currentPet.dead) {
    return {
      data: elapsed,
      evolved: false,
      previousSpeciesId,
      died: !wasDead,
    }
  }
  const events: PetEvent[] = []
  const effected = applyActionEffect(elapsed.currentPet, action)
  const withSickness = applySicknessRules(effected, now)
  if (!elapsed.currentPet.sick && withSickness.sick && withSickness.sickSince !== null) {
    events.push(makeEvent(withSickness.sickSince, 'sick'))
  }
  if (!elapsed.currentPet.dead && withSickness.dead) {
    const diedAt =
      withSickness.sickSince !== null
        ? withSickness.sickSince + SICK_DEATH_SECONDS
        : now
    events.push(makeEvent(Math.min(diedAt, now), 'died'))
  }
  const evolved = evolveIfNeeded(withSickness, now)
  if (evolved.speciesId !== withSickness.speciesId) {
    events.push(makeEvent(now, 'evolved', evolved.speciesId))
  }
  const withPet = { ...elapsed, currentPet: evolved }
  const next = withEncyclopedia(appendEvents(withPet, events), evolved)
  return {
    data: next,
    evolved: evolved.speciesId !== previousSpeciesId,
    previousSpeciesId,
    died: !wasDead && evolved.dead,
  }
}

/** 未読イベント（lastSeenAt より新しいもの）を返す */
export function unseenEvents(data: PetData): PetEvent[] {
  const seen = typeof data.lastSeenAt === 'number' ? data.lastSeenAt : 0
  return (data.events ?? []).filter((event) => event.at > seen)
}

/** すべてのイベントを既読にする */
export function markSeen(data: PetData, now: number): PetData {
  return { ...normalizeData(data, now), lastSeenAt: now }
}

export type WeightLabel = 'やせぎみ' | 'ふつう' | 'ふとりぎみ' | 'ふとりすぎ'

export function weightLabel(weight: number): WeightLabel {
  if (weight <= 4) return 'やせぎみ'
  if (weight <= 8) return 'ふつう'
  if (weight < OVERWEIGHT) return 'ふとりぎみ'
  return 'ふとりすぎ'
}

export interface GrowthInfo {
  /** 進化までの残り秒数（adult の場合は 0） */
  remainingSeconds: number
  /** 0〜1 の進捗 */
  progress: number
  /** 次の進化先の目安ラベル */
  nextLabel: string
  isAdult: boolean
}

export function growthInfo(pet: PetState, now: number): GrowthInfo {
  const elapsed = Math.max(0, now - pet.bornAt)
  switch (pet.stage) {
    case 'egg':
      return {
        remainingSeconds: Math.max(0, EGG_HATCH_SECONDS - elapsed),
        progress: clamp(elapsed / EGG_HATCH_SECONDS, 0, 1),
        nextLabel: 'うまれるまで',
        isAdult: false,
      }
    case 'baby':
      return {
        remainingSeconds: Math.max(0, BABY_TO_CHILD_SECONDS - elapsed),
        progress: clamp(elapsed / BABY_TO_CHILD_SECONDS, 0, 1),
        nextLabel: 'へんしんまで',
        isAdult: false,
      }
    case 'child':
      return {
        remainingSeconds: Math.max(0, CHILD_TO_ADULT_SECONDS - elapsed),
        progress: clamp(elapsed / CHILD_TO_ADULT_SECONDS, 0, 1),
        nextLabel: 'おとなに なるまで',
        isAdult: false,
      }
    case 'adult':
      return {
        remainingSeconds: 0,
        progress: 1,
        nextLabel: 'おとなに なったよ',
        isAdult: true,
      }
  }
}
