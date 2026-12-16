"""The theme-scoring rule every study uses: a unit counts as a find only when it beats random directions."""

from collections import Counter

import numpy as np
import pytest

from scoring import distinct4, lexicon_rate, score_layer, theme_mass, unit_counts, words


def test_words_drops_stopwords_short_words_and_prompt_words():
    text = "The big dragon was in a cave. It ate an apple, and the dragon slept."
    assert words(text) == {"big", "dragon", "cave", "ate", "apple", "slept"}
    assert words(text, exclude={"dragon"}) == {"big", "cave", "ate", "apple", "slept"}


def test_words_keeps_cjk_runs_of_any_length():
    assert words("Lily saw 龙 today") == {"lily", "saw", "龙", "today"}


def test_unit_counts_counts_each_word_once_per_rollout():
    rolls = [{"dragon", "cave"}, {"dragon"}, {"apple"}]
    assert unit_counts(rolls) == Counter({"dragon": 2, "cave": 1, "apple": 1})


def test_theme_mass_rewards_words_the_controls_rarely_write():
    # 10 controls x 4 cells; "park" is common in controls, "dragon" never appears there
    ctrl_total = Counter({"park": 30, "dragon": 0})
    counts = Counter({"dragon": 4, "park": 3, "once": 1})
    mass, theme, zs = theme_mass(counts, ctrl_total, n_ctrl=10, n_cells=4)
    assert theme == ["dragon"]  # "park" is at its control rate, "once" appears only once
    lam = 0.5  # 4 * (0 / 40) + 0.5
    assert zs[0] == pytest.approx((4 - lam) / np.sqrt(lam))
    assert mass == pytest.approx(zs[0])


def test_theme_mass_keeps_at_most_the_top_five_positive_words():
    counts = Counter({f"w{i}": 2 + i for i in range(8)})
    mass, theme, zs = theme_mass(counts, Counter(), n_ctrl=4, n_cells=2)
    assert len(theme) == 5
    assert theme == ["w7", "w6", "w5", "w4", "w3"]
    assert zs == sorted(zs, reverse=True)
    assert mass == pytest.approx(sum(zs))


def test_theme_mass_of_a_unit_that_writes_like_the_controls_is_zero():
    assert theme_mass(Counter({"park": 2}), Counter({"park": 200}), n_ctrl=10, n_cells=4)[0] == 0.0


def _layer(rng, n_ctrl=32, n_cells=6, vocab=40):
    """Controls write random words from a shared vocabulary."""
    pool = [f"word{i}" for i in range(vocab)]
    return [[set(rng.choice(pool, 4, replace=False)) for _ in range(n_cells)] for _ in range(n_ctrl)]


def test_score_layer_flags_a_themed_unit_above_null_and_not_a_random_one():
    rng = np.random.default_rng(0)
    ctrl = _layer(rng)
    themed = [{"dragon", "fire", "cave"} | set(list(c)[:1]) for c in ctrl[0]]  # writes a dragon in every cell
    random_like = _layer(rng, n_ctrl=1)[0]
    out = score_layer([themed, random_like], ctrl)

    assert out["above_null"] == [True, False]
    assert out["pct"][0] == 1.0
    assert set(out["themes"][0][:3]) == {"dragon", "fire", "cave"}
    assert out["z"][0] > 3
    assert out["pct"][1] < 1.0


def test_score_layer_scores_controls_leave_one_out():
    # One control writes a rare word in every cell. Scored against all controls including itself, its own
    # counts would lower its score; leave-one-out keeps it measured against the other controls only.
    rng = np.random.default_rng(1)
    ctrl = _layer(rng)
    ctrl[3] = [c | {"zebra"} for c in ctrl[3]]
    out = score_layer([], ctrl)
    assert "zebra" in out["ctrl_themes"][3]
    assert out["ctrl_mass"][3] == out["ctrl_mass"].max()
    assert out["ctrl_z"].mean() == pytest.approx(0.0, abs=1e-9)


def test_lexicon_rate_counts_rollouts_with_any_hit():
    assert lexicon_rate(["An Evil wizard", "a happy dog", "the demon"], {"evil", "demon"}) == pytest.approx(2 / 3)
    assert lexicon_rate([], {"evil"}) == 0.0


def test_distinct4_measures_looping_text():
    assert distinct4([1, 2, 3, 4, 5]) == 1.0
    assert distinct4([1, 2, 3, 4] * 3) == pytest.approx(4 / 9)
    assert distinct4([1, 2]) == 1.0
