"""時間経過・進化判定ロジック（純粋関数・副作用なし）。

frontend/src/services/evolution.ts と同一仕様。
"""

from __future__ import annotations

import itertools
import random
from typing import Any, Dict, List, Optional

MAX_HUNGER = 5
MAX_HAPPINESS = 5
MAX_POOP = 3
START_WEIGHT = 5
OVERWEIGHT = 12
MAX_WEIGHT = 15

HUNGER_DECAY_SECONDS = 2 * 60 * 60
HAPPINESS_DECAY_SECONDS = 3 * 60 * 60
POOP_INTERVAL_SECONDS = 4 * 60 * 60
WEIGHT_DECAY_SECONDS = 12 * 60 * 60

EGG_HATCH_SECONDS = 10 * 60
EGG_HATCH_GENTLE = 3
BABY_TO_CHILD_SECONDS = 12 * 60 * 60
CHILD_TO_ADULT_SECONDS = 36 * 60 * 60

SICK_DEATH_SECONDS = 24 * 60 * 60

MAX_EVENTS = 30

VALID_ACTIONS = ("feed_sea", "feed_land", "feed_magic", "play", "pet", "clean", "medicine")

_event_counter = itertools.count(1)


def _make_event(at: int, event_type: str, species_id: Optional[str] = None) -> Dict[str, Any]:
    event: Dict[str, Any] = {
        "id": f"{at}-{next(_event_counter)}-{random.randrange(36**6):06x}",
        "at": at,
        "type": event_type,
    }
    if species_id:
        event["speciesId"] = species_id
    return event


def _append_events(data: Dict[str, Any], events: List[Dict[str, Any]]) -> Dict[str, Any]:
    if not events:
        return data
    merged = [*data.get("events", []), *events]
    return {**data, "events": merged[-MAX_EVENTS:]}


def _clamp(value: int, minimum: int, maximum: int) -> int:
    return max(minimum, min(maximum, value))


def create_egg_pet(now: int, name: str = "ぷにちゃん") -> Dict[str, Any]:
    return {
        "name": name,
        "stage": "egg",
        "speciesId": "egg_01",
        "hunger": MAX_HUNGER,
        "happiness": MAX_HAPPINESS,
        "poopCount": 0,
        "weight": START_WEIGHT,
        "sick": False,
        "sickSince": None,
        "dead": False,
        "points": {"sea": 0, "land": 0, "magic": 0, "active": 0, "gentle": 0},
        "bornAt": now,
        "lastUpdatedAt": now,
    }


def normalize_pet(pet: Dict[str, Any]) -> Dict[str, Any]:
    """古いセーブデータ（weight/sick/sickSince/dead が無い）を補完する。"""
    weight = pet.get("weight")
    sick_since = pet.get("sickSince")
    new_weight = weight if isinstance(weight, int) else START_WEIGHT
    new_sick = pet.get("sick") is True
    new_sick_since = sick_since if isinstance(sick_since, int) else None
    new_dead = pet.get("dead") is True
    if (
        new_weight == pet.get("weight")
        and new_sick == pet.get("sick")
        and new_sick_since == pet.get("sickSince")
        and new_dead == pet.get("dead")
    ):
        return pet
    return {
        **pet,
        "weight": new_weight,
        "sick": new_sick,
        "sickSince": new_sick_since,
        "dead": new_dead,
    }


def normalize_data(data: Dict[str, Any], now: int) -> Dict[str, Any]:
    """古いセーブデータ（events/lastSeenAt が無い）を補完する。"""
    events = data.get("events")
    if not isinstance(events, list):
        events = []
    last_seen = data.get("lastSeenAt")
    last_seen_at = last_seen if isinstance(last_seen, int) else now
    if events is data.get("events") and last_seen_at == data.get("lastSeenAt"):
        return data
    return {**data, "events": events, "lastSeenAt": last_seen_at}


def create_new_pet_data(user_id: str, now: int, name: Optional[str] = None) -> Dict[str, Any]:
    return {
        "userId": user_id,
        "currentPet": create_egg_pet(now, name or "ぷにちゃん"),
        "encyclopedia": ["egg_01"],
        "events": [],
        "lastSeenAt": now,
    }


def reset_pet(data: Dict[str, Any], now: int) -> Dict[str, Any]:
    return {
        **data,
        "currentPet": create_egg_pet(now, data["currentPet"].get("name", "ぷにちゃん")),
        "lastSeenAt": now,
    }


def pick_child_species(points: Dict[str, int]) -> str:
    sea, land, magic = points["sea"], points["land"], points["magic"]
    if sea >= land and sea >= magic:
        return "child_sea"
    if land >= magic:
        return "child_land"
    return "child_magic"


def pick_adult_species(child_species_id: str, points: Dict[str, int]) -> str:
    diff = points["gentle"] - points["active"]
    table = {
        "child_sea": ("adult_sea_fish", "adult_sea_shark", "adult_sea_seal"),
        "child_land": ("adult_land_panda", "adult_land_trex", "adult_land_tricera"),
        "child_magic": ("adult_magic_fairy", "adult_magic_dragon", "adult_magic_ghost"),
    }
    gentle_pick, active_pick, balanced_pick = table.get(
        child_species_id, ("adult_magic_ghost", "adult_magic_ghost", "adult_magic_ghost")
    )
    if diff >= 2:
        return gentle_pick
    if diff <= -2:
        return active_pick
    return balanced_pick


def evolve_if_needed(pet: Dict[str, Any], now: int) -> Dict[str, Any]:
    # 病気・死亡中は進化しない
    if pet.get("sick") or pet.get("dead"):
        return pet
    stage = pet["stage"]
    if stage == "egg":
        if pet["points"]["gentle"] >= EGG_HATCH_GENTLE or now - pet["bornAt"] >= EGG_HATCH_SECONDS:
            return {**pet, "stage": "baby", "speciesId": "baby_01"}
        return pet
    if stage == "baby":
        if now - pet["bornAt"] >= BABY_TO_CHILD_SECONDS:
            return {**pet, "stage": "child", "speciesId": pick_child_species(pet["points"])}
        return pet
    if stage == "child":
        if now - pet["bornAt"] >= CHILD_TO_ADULT_SECONDS:
            return {
                **pet,
                "stage": "adult",
                "speciesId": pick_adult_species(pet["speciesId"], pet["points"]),
            }
        return pet
    return pet


def _apply_sickness_rules(
    pet: Dict[str, Any], now: int, onset_at: Optional[int] = None
) -> Dict[str, Any]:
    """病気の発症・死亡判定を適用する。発症時刻は実際に閾値を超えた時刻を使う。"""
    if pet.get("dead"):
        return pet

    next_pet = pet
    # 発症: 空腹・うんち放置・太りすぎ
    if (
        not next_pet.get("sick")
        and (
            next_pet["hunger"] <= 0
            or next_pet["poopCount"] >= MAX_POOP
            or next_pet["weight"] >= OVERWEIGHT
        )
    ):
        next_pet = {**next_pet, "sick": True, "sickSince": onset_at if onset_at is not None else now}
    # 死亡: 病気のまま24時間経過
    sick_since = next_pet.get("sickSince")
    if next_pet.get("sick") and isinstance(sick_since, int) and now - sick_since >= SICK_DEATH_SECONDS:
        next_pet = {**next_pet, "dead": True}
    return next_pet


def _with_encyclopedia(data: Dict[str, Any], pet: Dict[str, Any]) -> Dict[str, Any]:
    encyclopedia: List[str] = list(data.get("encyclopedia", []))
    if pet["speciesId"] in encyclopedia:
        return {**data, "encyclopedia": encyclopedia}
    return {**data, "encyclopedia": [*encyclopedia, pet["speciesId"]]}


def _hunger_zero_at(pet: Dict[str, Any]) -> Optional[int]:
    """空腹が0になった時刻（既に0なら None）。"""
    if pet["hunger"] <= 0:
        return None
    return pet["lastUpdatedAt"] + pet["hunger"] * HUNGER_DECAY_SECONDS


def _poop_full_at(pet: Dict[str, Any]) -> Optional[int]:
    """うんちが上限に達した時刻（既に上限なら None）。"""
    if pet["poopCount"] >= MAX_POOP:
        return None
    return pet["lastUpdatedAt"] + (MAX_POOP - pet["poopCount"]) * POOP_INTERVAL_SECONDS


def apply_time_elapsed(data: Dict[str, Any], now: int) -> Dict[str, Any]:
    base = normalize_data(data, now)
    pet = normalize_pet(base["currentPet"])
    if pet.get("dead"):
        if pet is base["currentPet"] and base is data:
            return data
        return {**base, "currentPet": pet}
    if now <= pet["lastUpdatedAt"]:
        if pet is base["currentPet"] and base is data:
            return data
        return {**base, "currentPet": pet}

    events: List[Dict[str, Any]] = []
    elapsed = now - pet["lastUpdatedAt"]
    hunger_loss = elapsed // HUNGER_DECAY_SECONDS
    happiness_loss = elapsed // HAPPINESS_DECAY_SECONDS
    poop_gain = elapsed // POOP_INTERVAL_SECONDS
    weight_loss = elapsed // WEIGHT_DECAY_SECONDS

    zero_at = _hunger_zero_at(pet)
    full_at = _poop_full_at(pet)

    decayed = {
        **pet,
        "hunger": _clamp(pet["hunger"] - hunger_loss, 0, MAX_HUNGER),
        "happiness": _clamp(pet["happiness"] - happiness_loss, 0, MAX_HAPPINESS),
        "poopCount": _clamp(pet["poopCount"] + poop_gain, 0, MAX_POOP),
        "weight": _clamp(pet["weight"] - weight_loss, 1, MAX_WEIGHT),
        "lastUpdatedAt": now,
    }

    if zero_at is not None and decayed["hunger"] == 0 and zero_at <= now:
        events.append(_make_event(zero_at, "hungry"))
    if full_at is not None and decayed["poopCount"] >= MAX_POOP and full_at <= now:
        events.append(_make_event(full_at, "poop_full"))

    # 発症時刻は実際に条件を満たした時刻を推定する
    onset_at: Optional[int] = None
    if not pet.get("sick"):
        candidates: List[int] = []
        if decayed["hunger"] <= 0 and zero_at is not None:
            candidates.append(zero_at)
        if decayed["poopCount"] >= MAX_POOP and full_at is not None:
            candidates.append(full_at)
        if candidates:
            onset_at = min(candidates)

    with_sickness = _apply_sickness_rules(decayed, now, onset_at)
    if not pet.get("sick") and with_sickness.get("sick") and isinstance(with_sickness.get("sickSince"), int):
        events.append(_make_event(with_sickness["sickSince"], "sick"))
    if not pet.get("dead") and with_sickness.get("dead"):
        sick_since = with_sickness.get("sickSince")
        died_at = sick_since + SICK_DEATH_SECONDS if isinstance(sick_since, int) else now
        events.append(_make_event(min(died_at, now), "died"))

    evolved = evolve_if_needed(with_sickness, now)
    if evolved["speciesId"] != with_sickness["speciesId"]:
        events.append(_make_event(now, "evolved", evolved["speciesId"]))

    with_pet = {**base, "currentPet": evolved}
    return _with_encyclopedia(_append_events(with_pet, events), evolved)


def _apply_action_effect(pet: Dict[str, Any], action: str) -> Dict[str, Any]:
    points = pet["points"]

    def with_points(**updates: int) -> Dict[str, int]:
        return {**points, **updates}

    if action == "feed_sea":
        return {**pet, "hunger": _clamp(pet["hunger"] + 1, 0, MAX_HUNGER),
                "weight": _clamp(pet["weight"] + 1, 1, MAX_WEIGHT),
                "points": with_points(sea=points["sea"] + 1)}
    if action == "feed_land":
        return {**pet, "hunger": _clamp(pet["hunger"] + 1, 0, MAX_HUNGER),
                "weight": _clamp(pet["weight"] + 1, 1, MAX_WEIGHT),
                "points": with_points(land=points["land"] + 1)}
    if action == "feed_magic":
        return {**pet, "hunger": _clamp(pet["hunger"] + 1, 0, MAX_HUNGER),
                "weight": _clamp(pet["weight"] + 1, 1, MAX_WEIGHT),
                "points": with_points(magic=points["magic"] + 1)}
    if action == "play":
        return {**pet, "happiness": _clamp(pet["happiness"] + 1, 0, MAX_HAPPINESS),
                "weight": _clamp(pet["weight"] - 1, 1, MAX_WEIGHT),
                "points": with_points(active=points["active"] + 1)}
    if action == "pet":
        return {**pet, "happiness": _clamp(pet["happiness"] + 1, 0, MAX_HAPPINESS),
                "points": with_points(gentle=points["gentle"] + 1)}
    if action == "clean":
        return {**pet, "poopCount": 0}
    if action == "medicine":
        return {**pet, "sick": False, "sickSince": None}
    raise ValueError(f"Unknown action: {action}")


def apply_action(data: Dict[str, Any], action: str, now: int) -> Dict[str, Any]:
    if action not in VALID_ACTIONS:
        raise ValueError(f"Unknown action: {action}")
    previous_species_id = data["currentPet"]["speciesId"]
    was_dead = data["currentPet"].get("dead") is True
    elapsed = apply_time_elapsed(data, now)
    if elapsed["currentPet"].get("dead"):
        return {
            "data": elapsed,
            "evolved": False,
            "previousSpeciesId": previous_species_id,
            "died": not was_dead,
        }
    effected = _apply_action_effect(elapsed["currentPet"], action)
    with_sickness = _apply_sickness_rules(effected, now)
    events: List[Dict[str, Any]] = []
    if not elapsed["currentPet"].get("sick") and with_sickness.get("sick") and isinstance(with_sickness.get("sickSince"), int):
        events.append(_make_event(with_sickness["sickSince"], "sick"))
    if not elapsed["currentPet"].get("dead") and with_sickness.get("dead"):
        sick_since = with_sickness.get("sickSince")
        died_at = sick_since + SICK_DEATH_SECONDS if isinstance(sick_since, int) else now
        events.append(_make_event(min(died_at, now), "died"))
    evolved = evolve_if_needed(with_sickness, now)
    if evolved["speciesId"] != with_sickness["speciesId"]:
        events.append(_make_event(now, "evolved", evolved["speciesId"]))
    with_pet = {**elapsed, "currentPet": evolved}
    next_data = _with_encyclopedia(_append_events(with_pet, events), evolved)
    return {
        "data": next_data,
        "evolved": evolved["speciesId"] != previous_species_id,
        "previousSpeciesId": previous_species_id,
        "died": (not was_dead) and evolved.get("dead") is True,
    }


def unseen_events(data: Dict[str, Any]) -> List[Dict[str, Any]]:
    """未読イベント（lastSeenAt より新しいもの）を返す。"""
    last_seen = data.get("lastSeenAt")
    seen = last_seen if isinstance(last_seen, int) else 0
    return [event for event in data.get("events", []) if event.get("at", 0) > seen]


def mark_seen(data: Dict[str, Any], now: int) -> Dict[str, Any]:
    """すべてのイベントを既読にする。"""
    return {**normalize_data(data, now), "lastSeenAt": now}


def weight_label(weight: int) -> str:
    if weight <= 4:
        return "やせぎみ"
    if weight <= 8:
        return "ふつう"
    if weight < OVERWEIGHT:
        return "ふとりぎみ"
    return "ふとりすぎ"


def growth_info(pet: Dict[str, Any], now: int) -> Dict[str, Any]:
    elapsed = max(0, now - pet["bornAt"])
    stage = pet["stage"]
    if stage == "egg":
        total, label = EGG_HATCH_SECONDS, "うまれるまで"
    elif stage == "baby":
        total, label = BABY_TO_CHILD_SECONDS, "へんしんまで"
    elif stage == "child":
        total, label = CHILD_TO_ADULT_SECONDS, "おとなに なるまで"
    else:
        return {
            "remainingSeconds": 0,
            "progress": 1,
            "nextLabel": "おとなに なったよ",
            "isAdult": True,
        }
    return {
        "remainingSeconds": max(0, total - elapsed),
        "progress": _clamp(elapsed, 0, total) / total,
        "nextLabel": label,
        "isAdult": False,
    }
