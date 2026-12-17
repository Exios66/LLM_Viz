"""Consistency checks on the data the site ships in web/public/data, so a stale or partial rebuild is caught."""

import json
from pathlib import Path

import numpy as np
import pytest

from score_hist import read_pack

DATA = Path(__file__).resolve().parents[2] / "web" / "public" / "data"
pytestmark = pytest.mark.skipif(not (DATA / "findings.json").exists(), reason="site data not present")


@pytest.fixture(scope="module")
def findings():
    return json.loads((DATA / "findings.json").read_text())


@pytest.fixture(scope="module")
def sweep():
    return read_pack(DATA / "sweep")


def test_sweep_pack_covers_every_neuron_and_control(findings, sweep):
    h = findings["headline"]
    assert sweep["n_z"].size == h["neurons"] == 8192
    assert sweep["c_z"].size == h["controls"] == 2048
    assert np.isfinite(sweep["n_z"]).all() and np.isfinite(sweep["c_z"]).all()


def test_above_null_count_matches_the_headline(findings, sweep):
    assert int((sweep["n_pct"] == 1.0).sum()) == findings["headline"]["neurons_above_null"]


def test_home_histogram_adds_up_to_the_headline(findings):
    h, hist = findings["headline"], findings["score_hist"]
    assert sum(hist["above_null"]) == h["neurons_above_null"]
    assert sum(hist["above_null"]) + sum(hist["neurons"]) == h["neurons"]
    assert sum(hist["controls"]) == h["controls"]


def test_every_finding_card_shows_the_score_the_sweep_measured(findings, sweep):
    # Cards are curated by hand, but their numbers must come from the sweep, never be typed in.
    for card in findings["cards"]:
        l, n = card["layer"], card["neuron"]
        z = sweep["c_z"][l, n] if card["kind"] == "control" else sweep["n_z"][l, n]
        assert card["z"] == pytest.approx(float(z), abs=1e-4), card["id"]
        if card["kind"] != "control":
            assert card["pct"] == pytest.approx(float(sweep["n_pct"][l, n])), card["id"]


def test_recorded_model_index_lists_packs_that_exist():
    index = json.loads((DATA / "models" / "index.json").read_text())
    models = index["models"] if isinstance(index, dict) else index
    assert models
    for m in models:
        slug = m["slug"] if isinstance(m, dict) else m
        assert (DATA / "models" / slug).is_dir(), slug


def test_report_sample_prompt_count_matches_studies():
    # reports.py cannot import studies.py (torch), so it restates how many held-out prompts were sampled
    import re
    from pathlib import Path

    import reports

    src = (Path(__file__).resolve().parents[1] / "studies.py").read_text()
    m = re.search(r"^SAMPLE_PROMPTS = HELD_OUT\[:(\d+)\]", src, re.M)
    assert m, "studies.py no longer samples a prefix of HELD_OUT; update reports.SAMPLE_PROMPTS and this test"
    assert int(m.group(1)) == reports.SAMPLE_PROMPTS


def test_ablation_cutoff_is_an_observed_control():
    # the rank formula is exact only when the cutoff is one of the controls; an interpolated percentile is refused
    import reports

    controls = [0.1, 0.2, 0.3, 0.4]
    assert reports.above_cutoff_chance(controls, 0.3) == pytest.approx(2 / 5)
    with pytest.raises(ValueError):
        reports.above_cutoff_chance(controls, 0.35)
    studies = json.loads((Path(__file__).resolve().parents[2] / "web/public/data/studies.json").read_text())
    a = studies["ablation"]
    p = reports.above_cutoff_chance([abs(r["d_nll"]) for r in a["random"]], a["random_d_nll_p95"])
    assert p == pytest.approx(2 / 22)
