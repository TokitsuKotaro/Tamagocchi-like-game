import type { SpeciesId } from '../types/pet'

export interface SpeciesBehavior {
  idleAnimation: string
  walkAnimation: string
  playAnimation: string
  playItem: string
  playLabel: string
  playEffect: string
}

export const SPECIES_BEHAVIOR: Record<SpeciesId, SpeciesBehavior> = {
  egg_01: {
    idleAnimation: 'animate-pet-egg-rock',
    walkAnimation: 'animate-pet-egg-rock',
    playAnimation: 'animate-pet-egg-rock',
    playItem: '🥚',
    playLabel: 'ころころ あそび',
    playEffect: '💫',
  },
  baby_01: {
    idleAnimation: 'animate-pet-baby-wobble',
    walkAnimation: 'animate-pet-baby-wobble',
    playAnimation: 'animate-pet-roll',
    playItem: '🧸',
    playLabel: 'おもちゃ だいすき',
    playEffect: '💛',
  },
  child_sea: {
    idleAnimation: 'animate-pet-swim',
    walkAnimation: 'animate-pet-swim',
    playAnimation: 'animate-pet-swim-fast',
    playItem: '🫧',
    playLabel: 'あわあわ あそび',
    playEffect: '🫧',
  },
  child_land: {
    idleAnimation: 'animate-pet-hop',
    walkAnimation: 'animate-pet-hop',
    playAnimation: 'animate-pet-hop',
    playItem: '🥎',
    playLabel: 'ぴょんぴょん あそび',
    playEffect: '🌱',
  },
  child_magic: {
    idleAnimation: 'animate-pet-star-float',
    walkAnimation: 'animate-pet-star-float',
    playAnimation: 'animate-pet-twirl',
    playItem: '✨',
    playLabel: 'きらきら おどり',
    playEffect: '✨',
  },
  adult_sea_fish: {
    idleAnimation: 'animate-pet-rainbow-swim',
    walkAnimation: 'animate-pet-rainbow-swim',
    playAnimation: 'animate-pet-swim-fast',
    playItem: '🫧',
    playLabel: 'あわを おいかける',
    playEffect: '🌈',
  },
  adult_sea_shark: {
    idleAnimation: 'animate-pet-shark-cruise',
    walkAnimation: 'animate-pet-shark-cruise',
    playAnimation: 'animate-pet-dash',
    playItem: '🐟',
    playLabel: 'おさかなを おいかける',
    playEffect: '💨',
  },
  adult_sea_seal: {
    idleAnimation: 'animate-pet-seal-wiggle',
    walkAnimation: 'animate-pet-seal-wiggle',
    playAnimation: 'animate-pet-clap',
    playItem: '🐚',
    playLabel: 'たまを ぽんぽん',
    playEffect: '💧',
  },
  adult_land_panda: {
    idleAnimation: 'animate-pet-tail-wag',
    walkAnimation: 'animate-pet-tail-wag',
    playAnimation: 'animate-pet-roll',
    playItem: '🎋',
    playLabel: 'たけを はむはむ',
    playEffect: '🍃',
  },
  adult_land_trex: {
    idleAnimation: 'animate-pet-trex-stomp',
    walkAnimation: 'animate-pet-trex-stomp',
    playAnimation: 'animate-pet-roar',
    playItem: '🍃',
    playLabel: 'ガオー！',
    playEffect: '💥',
  },
  adult_land_tricera: {
    idleAnimation: 'animate-pet-horn-sway',
    walkAnimation: 'animate-pet-horn-sway',
    playAnimation: 'animate-pet-stomp',
    playItem: '🎈',
    playLabel: 'つのを ふりふり',
    playEffect: '🌼',
  },
  adult_magic_fairy: {
    idleAnimation: 'animate-pet-fairy-flutter',
    walkAnimation: 'animate-pet-fairy-flutter',
    playAnimation: 'animate-pet-twirl',
    playItem: '⭐',
    playLabel: 'ほしを きらきら',
    playEffect: '✨',
  },
  adult_magic_dragon: {
    idleAnimation: 'animate-pet-dragon-soar',
    walkAnimation: 'animate-pet-dragon-soar',
    playAnimation: 'animate-pet-dash',
    playItem: '🌟',
    playLabel: 'おそらを ひとっとび',
    playEffect: '🌟',
  },
  adult_magic_ghost: {
    idleAnimation: 'animate-pet-ghost-drift',
    walkAnimation: 'animate-pet-ghost-drift',
    playAnimation: 'animate-pet-ghost-spin',
    playItem: '🌙',
    playLabel: 'ふわふわ おばけごっこ',
    playEffect: '💜',
  },
}
