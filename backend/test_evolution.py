"""evolution.py のユニットテスト（frontend/src/services/evolution.test.ts と同等）。"""

import pytest

from evolution import (
    BABY_TO_CHILD_SECONDS,
    CHILD_TO_ADULT_SECONDS,
    EGG_HATCH_SECONDS,
    MAX_EVENTS,
    OVERWEIGHT,
    SICK_DEATH_SECONDS,
    apply_action,
    apply_time_elapsed,
    create_new_pet_data,
    evolve_if_needed,
    growth_info,
    mark_seen,
    normalize_data,
    pick_adult_species,
    pick_child_species,
    unseen_events,
    weight_label,
)

NOW = 1_800_000_000


def points(**overrides):
    base = {"sea": 0, "land": 0, "magic": 0, "active": 0, "gentle": 0}
    base.update(overrides)
    return base


def pet(**overrides):
    base = {
        "name": "ぷにちゃん",
        "stage": "egg",
        "speciesId": "egg_01",
        "hunger": 5,
        "happiness": 5,
        "poopCount": 0,
        "weight": 5,
        "sick": False,
        "sickSince": None,
        "dead": False,
        "points": points(),
        "bornAt": NOW,
        "lastUpdatedAt": NOW,
    }
    base.update(overrides)
    return base


def data(pet_overrides=None, encyclopedia=None):
    return {
        "userId": "daughter-01",
        "currentPet": pet(**(pet_overrides or {})),
        "encyclopedia": list(encyclopedia) if encyclopedia is not None else ["egg_01"],
        "events": [],
        "lastSeenAt": NOW,
    }


class TestApplyTimeElapsed:
    def test_hunger_decays_every_2_hours(self):
        result = apply_time_elapsed(data({"hunger": 5}), NOW + 2 * 3600)
        assert result["currentPet"]["hunger"] == 4

    def test_hunger_never_below_zero(self):
        result = apply_time_elapsed(data({"hunger": 1}), NOW + 100 * 3600)
        assert result["currentPet"]["hunger"] == 0

    def test_happiness_decays_every_3_hours(self):
        result = apply_time_elapsed(data({"happiness": 5}), NOW + 6 * 3600)
        assert result["currentPet"]["happiness"] == 3

    def test_happiness_never_below_zero(self):
        result = apply_time_elapsed(data({"happiness": 1}), NOW + 100 * 3600)
        assert result["currentPet"]["happiness"] == 0

    def test_poop_increases_every_4_hours(self):
        result = apply_time_elapsed(data({"poopCount": 0}), NOW + 8 * 3600)
        assert result["currentPet"]["poopCount"] == 2

    def test_poop_capped_at_3(self):
        result = apply_time_elapsed(data({"poopCount": 2}), NOW + 100 * 3600)
        assert result["currentPet"]["poopCount"] == 3

    def test_last_updated_at_advances(self):
        result = apply_time_elapsed(data(), NOW + 3600)
        assert result["currentPet"]["lastUpdatedAt"] == NOW + 3600

    def test_now_before_last_updated_is_noop(self):
        before = data({"hunger": 3})
        assert apply_time_elapsed(before, NOW - 10) is before


class TestEggToBaby:
    def test_gentle_3_hatches(self):
        result = evolve_if_needed(pet(points=points(gentle=3)), NOW)
        assert result["stage"] == "baby"
        assert result["speciesId"] == "baby_01"

    def test_10_minutes_hatches(self):
        result = evolve_if_needed(pet(), NOW + EGG_HATCH_SECONDS)
        assert result["stage"] == "baby"
        assert result["speciesId"] == "baby_01"

    def test_no_hatch_without_conditions(self):
        result = evolve_if_needed(pet(points=points(gentle=2)), NOW + EGG_HATCH_SECONDS - 1)
        assert result["stage"] == "egg"


class TestBabyToChild:
    def test_sea_branch(self):
        result = evolve_if_needed(
            pet(stage="baby", speciesId="baby_01", points=points(sea=3, land=1, magic=0)),
            NOW + BABY_TO_CHILD_SECONDS,
        )
        assert result["speciesId"] == "child_sea"

    def test_land_branch(self):
        result = evolve_if_needed(
            pet(stage="baby", speciesId="baby_01", points=points(sea=1, land=4, magic=2)),
            NOW + BABY_TO_CHILD_SECONDS,
        )
        assert result["speciesId"] == "child_land"

    def test_magic_branch(self):
        result = evolve_if_needed(
            pet(stage="baby", speciesId="baby_01", points=points(sea=1, land=2, magic=5)),
            NOW + BABY_TO_CHILD_SECONDS,
        )
        assert result["speciesId"] == "child_magic"

    def test_tie_break_priority(self):
        assert pick_child_species(points(sea=2, land=2, magic=2)) == "child_sea"
        assert pick_child_species(points(sea=0, land=2, magic=2)) == "child_land"
        assert pick_child_species(points()) == "child_sea"

    def test_not_yet_12_hours(self):
        result = evolve_if_needed(
            pet(stage="baby", speciesId="baby_01"),
            NOW + BABY_TO_CHILD_SECONDS - 1,
        )
        assert result["stage"] == "baby"


class TestChildToAdult:
    @pytest.mark.parametrize(
        "child_id,p,expected",
        [
            ("child_sea", points(gentle=4, active=2), "adult_sea_fish"),
            ("child_sea", points(gentle=1, active=3), "adult_sea_shark"),
            ("child_sea", points(gentle=3, active=2), "adult_sea_seal"),
            ("child_land", points(gentle=5, active=3), "adult_land_panda"),
            ("child_land", points(gentle=0, active=2), "adult_land_trex"),
            ("child_land", points(gentle=2, active=2), "adult_land_tricera"),
            ("child_magic", points(gentle=2, active=0), "adult_magic_fairy"),
            ("child_magic", points(gentle=0, active=2), "adult_magic_dragon"),
            ("child_magic", points(gentle=1, active=1), "adult_magic_ghost"),
        ],
    )
    def test_adult_branches(self, child_id, p, expected):
        assert pick_adult_species(child_id, p) == expected

    def test_36_hours_evolves_to_adult(self):
        result = evolve_if_needed(
            pet(stage="child", speciesId="child_sea", points=points(gentle=4, active=0)),
            NOW + CHILD_TO_ADULT_SECONDS,
        )
        assert result["stage"] == "adult"
        assert result["speciesId"] == "adult_sea_fish"

    def test_not_yet_36_hours(self):
        result = evolve_if_needed(
            pet(stage="child", speciesId="child_sea", points=points(gentle=4, active=0)),
            NOW + CHILD_TO_ADULT_SECONDS - 1,
        )
        assert result["stage"] == "child"


class TestApplyAction:
    def test_feed_sea(self):
        result = apply_action(data({"hunger": 3}), "feed_sea", NOW)
        assert result["data"]["currentPet"]["hunger"] == 4
        assert result["data"]["currentPet"]["points"]["sea"] == 1

    def test_feed_land(self):
        result = apply_action(data(), "feed_land", NOW)
        assert result["data"]["currentPet"]["points"]["land"] == 1

    def test_feed_magic(self):
        result = apply_action(data(), "feed_magic", NOW)
        assert result["data"]["currentPet"]["points"]["magic"] == 1

    def test_play(self):
        result = apply_action(data({"happiness": 2}), "play", NOW)
        assert result["data"]["currentPet"]["happiness"] == 3
        assert result["data"]["currentPet"]["points"]["active"] == 1

    def test_pet(self):
        result = apply_action(data({"happiness": 2}), "pet", NOW)
        assert result["data"]["currentPet"]["happiness"] == 3
        assert result["data"]["currentPet"]["points"]["gentle"] == 1

    def test_clean(self):
        result = apply_action(data({"poopCount": 3}), "clean", NOW)
        assert result["data"]["currentPet"]["poopCount"] == 0

    def test_hunger_capped_at_5(self):
        result = apply_action(data({"hunger": 5}), "feed_sea", NOW)
        assert result["data"]["currentPet"]["hunger"] == 5

    def test_pet_three_times_hatches_with_evolved_flag(self):
        current = data()
        evolved = False
        for _ in range(3):
            result = apply_action(current, "pet", NOW)
            current = result["data"]
            evolved = result["evolved"]
        assert current["currentPet"]["stage"] == "baby"
        assert evolved is True

    def test_evolution_registers_encyclopedia(self):
        current = data()
        for _ in range(3):
            current = apply_action(current, "pet", NOW)["data"]
        assert "baby_01" in current["encyclopedia"]

    def test_time_elapsed_applied_on_action(self):
        result = apply_action(data({"hunger": 5}), "clean", NOW + 4 * 3600)
        assert result["data"]["currentPet"]["hunger"] == 3
        assert result["data"]["currentPet"]["poopCount"] == 0

    def test_unknown_action_raises(self):
        with pytest.raises(ValueError):
            apply_action(data(), "dance", NOW)


class TestCreateNewPetData:
    def test_initial_state(self):
        created = create_new_pet_data("daughter-01", NOW)
        assert created["currentPet"]["speciesId"] == "egg_01"
        assert created["currentPet"]["stage"] == "egg"
        assert created["encyclopedia"] == ["egg_01"]

    def test_initial_weight_and_sick_state(self):
        created = create_new_pet_data("daughter-01", NOW)
        assert created["currentPet"]["weight"] == 5
        assert created["currentPet"]["sick"] is False
        assert created["currentPet"]["sickSince"] is None
        assert created["currentPet"]["dead"] is False


class TestWeight:
    def test_feed_increases_weight(self):
        result = apply_action(data({"weight": 5}), "feed_sea", NOW)
        assert result["data"]["currentPet"]["weight"] == 6

    def test_play_decreases_weight(self):
        result = apply_action(data({"weight": 5}), "play", NOW)
        assert result["data"]["currentPet"]["weight"] == 4

    def test_weight_never_below_one(self):
        result = apply_action(data({"weight": 1}), "play", NOW)
        assert result["data"]["currentPet"]["weight"] == 1

    def test_weight_decays_every_12_hours(self):
        result = apply_time_elapsed(data({"weight": 8}), NOW + 24 * 3600)
        assert result["currentPet"]["weight"] == 6

    def test_weight_label_boundaries(self):
        assert weight_label(4) == "やせぎみ"
        assert weight_label(5) == "ふつう"
        assert weight_label(8) == "ふつう"
        assert weight_label(9) == "ふとりぎみ"
        assert weight_label(OVERWEIGHT - 1) == "ふとりぎみ"
        assert weight_label(OVERWEIGHT) == "ふとりすぎ"


class TestSickness:
    def test_hunger_zero_causes_sickness(self):
        result = apply_time_elapsed(data({"hunger": 1}), NOW + 2 * 3600)
        assert result["currentPet"]["sick"] is True
        assert result["currentPet"]["sickSince"] == NOW + 2 * 3600

    def test_poop_full_causes_sickness(self):
        result = apply_time_elapsed(data({"poopCount": 2}), NOW + 4 * 3600)
        assert result["currentPet"]["sick"] is True

    def test_overweight_causes_sickness(self):
        result = apply_action(data({"weight": OVERWEIGHT - 1}), "feed_land", NOW)
        assert result["data"]["currentPet"]["weight"] == OVERWEIGHT
        assert result["data"]["currentPet"]["sick"] is True

    def test_sick_pet_does_not_evolve(self):
        result = evolve_if_needed(
            pet(stage="baby", speciesId="baby_01", sick=True, sickSince=NOW),
            NOW + BABY_TO_CHILD_SECONDS,
        )
        assert result["stage"] == "baby"

    def test_medicine_cures_sickness(self):
        result = apply_action(data({"sick": True, "sickSince": NOW - 100}), "medicine", NOW)
        assert result["data"]["currentPet"]["sick"] is False
        assert result["data"]["currentPet"]["sickSince"] is None

    def test_sick_for_24_hours_dies(self):
        result = apply_time_elapsed(
            data({"sick": True, "sickSince": NOW, "hunger": 3}),
            NOW + SICK_DEATH_SECONDS,
        )
        assert result["currentPet"]["dead"] is True

    def test_dead_pet_does_not_change_over_time(self):
        before = data({"dead": True, "hunger": 3, "happiness": 3})
        result = apply_time_elapsed(before, NOW + 100 * 3600)
        assert result["currentPet"]["hunger"] == 3
        assert result["currentPet"]["happiness"] == 3

    def test_dead_pet_ignores_actions(self):
        result = apply_action(data({"dead": True, "hunger": 3}), "feed_sea", NOW)
        assert result["data"]["currentPet"]["hunger"] == 3
        assert result["died"] is False

    def test_cured_pet_can_evolve(self):
        sick_pet = pet(
            stage="baby",
            speciesId="baby_01",
            sick=True,
            sickSince=NOW,
            points=points(sea=3),
        )
        cured = apply_action({**data(), "currentPet": sick_pet}, "medicine", NOW)["data"]
        evolved = evolve_if_needed(cured["currentPet"], NOW + BABY_TO_CHILD_SECONDS)
        assert evolved["stage"] == "child"


class TestGrowthInfo:
    def test_egg_reports_remaining_time(self):
        info = growth_info(pet(stage="egg", bornAt=NOW), NOW + 60)
        assert info["remainingSeconds"] == EGG_HATCH_SECONDS - 60
        assert info["isAdult"] is False
        assert info["progress"] > 0

    def test_adult_is_complete(self):
        info = growth_info(pet(stage="adult", speciesId="adult_sea_fish"), NOW)
        assert info["isAdult"] is True
        assert info["remainingSeconds"] == 0
        assert info["progress"] == 1

    def test_child_reports_remaining_time(self):
        info = growth_info(
            pet(stage="child", speciesId="child_sea", bornAt=NOW),
            NOW + 3600,
        )
        assert info["remainingSeconds"] == CHILD_TO_ADULT_SECONDS - 3600


class TestEventLog:
    def test_hungry_event_recorded_at_crossing_time(self):
        result = apply_time_elapsed(data({"hunger": 1}), NOW + 2 * 3600)
        hungry = next((e for e in result["events"] if e["type"] == "hungry"), None)
        assert hungry is not None
        assert hungry["at"] == NOW + 2 * 3600

    def test_poop_full_event_recorded_at_crossing_time(self):
        result = apply_time_elapsed(data({"poopCount": 2}), NOW + 4 * 3600)
        full = next((e for e in result["events"] if e["type"] == "poop_full"), None)
        assert full is not None
        assert full["at"] == NOW + 4 * 3600

    def test_sick_onset_uses_actual_crossing_time(self):
        result = apply_time_elapsed(data({"hunger": 1}), NOW + 10 * 3600)
        assert result["currentPet"]["sick"] is True
        assert result["currentPet"]["sickSince"] == NOW + 2 * 3600
        sick = next((e for e in result["events"] if e["type"] == "sick"), None)
        assert sick is not None
        assert sick["at"] == NOW + 2 * 3600

    def test_died_event_recorded_after_24h_sick(self):
        result = apply_time_elapsed(
            data({"sick": True, "sickSince": NOW, "hunger": 3}),
            NOW + SICK_DEATH_SECONDS,
        )
        assert result["currentPet"]["dead"] is True
        died = next((e for e in result["events"] if e["type"] == "died"), None)
        assert died is not None
        assert died["at"] == NOW + SICK_DEATH_SECONDS

    def test_evolved_event_recorded(self):
        result = apply_time_elapsed(
            data({"stage": "egg", "speciesId": "egg_01", "bornAt": NOW}),
            NOW + EGG_HATCH_SECONDS,
        )
        evolved = next((e for e in result["events"] if e["type"] == "evolved"), None)
        assert evolved is not None
        assert evolved["speciesId"] == "baby_01"

    def test_events_capped_at_max(self):
        many = [
            {"id": f"old-{i}", "at": NOW - 1000 + i, "type": "hungry"}
            for i in range(MAX_EVENTS)
        ]
        base = {**data({"hunger": 1}), "events": many}
        result = apply_time_elapsed(base, NOW + 10 * 3600)
        assert len(result["events"]) <= MAX_EVENTS

    def test_unseen_events_filters_by_last_seen(self):
        base = {
            **data(),
            "lastSeenAt": NOW,
            "events": [
                {"id": "a", "at": NOW - 10, "type": "hungry"},
                {"id": "b", "at": NOW + 10, "type": "sick"},
            ],
        }
        assert [e["id"] for e in unseen_events(base)] == ["b"]

    def test_mark_seen_clears_unseen(self):
        base = {
            **data(),
            "lastSeenAt": NOW,
            "events": [{"id": "b", "at": NOW + 10, "type": "sick"}],
        }
        seen = mark_seen(base, NOW + 100)
        assert seen["lastSeenAt"] == NOW + 100
        assert unseen_events(seen) == []

    def test_normalize_data_backfills_legacy_save(self):
        legacy = {
            "userId": "daughter-01",
            "currentPet": pet(),
            "encyclopedia": ["egg_01"],
        }
        normalized = normalize_data(legacy, NOW)
        assert normalized["events"] == []
        assert normalized["lastSeenAt"] == NOW

    def test_create_new_pet_data_initializes_events(self):
        created = create_new_pet_data("daughter-01", NOW)
        assert created["events"] == []
        assert created["lastSeenAt"] == NOW
