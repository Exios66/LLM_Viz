"""The binary pack format shared by the pipeline and the browser (web/src/lib/binpack.ts)."""

import json

import numpy as np

from binpack import write_pack
from score_hist import read_pack, score_hist


def test_write_pack_round_trips_and_aligns_every_array(tmp_path):
    a = np.arange(6, dtype=np.float32).reshape(2, 3)
    b = np.array([1, 2, 3], dtype=np.uint8)  # 3 bytes, so the next array needs padding
    c = np.linspace(-1, 1, 4, dtype=np.float32)
    size = write_pack(tmp_path / "p", {"a": ("f32", a), "b": ("u8", b), "c": ("f32", c)}, meta={"v": 1})

    man = json.loads((tmp_path / "p.json").read_text())
    assert man["meta"] == {"v": 1}
    assert all(e["offset"] % 8 == 0 for e in man["arrays"].values())
    assert man["arrays"]["b"] == {"dtype": "u8", "shape": [3], "offset": 24, "bytes": 3}
    assert size == (tmp_path / "p.bin").stat().st_size

    back = read_pack(tmp_path / "p")
    np.testing.assert_array_equal(back["a"], a)
    np.testing.assert_array_equal(back["c"], c)


def test_write_pack_is_little_endian(tmp_path):
    write_pack(tmp_path / "p", {"x": ("u16", np.array([0x0102], dtype=np.uint16))})
    assert (tmp_path / "p.bin").read_bytes() == b"\x02\x01"


def test_score_hist_bins_every_unit_once():
    rng = np.random.default_rng(0)
    z_n, z_c = rng.normal(size=(8, 128)), rng.normal(size=(8, 32))
    above = z_n > 2.5
    h = score_hist(z_n, above, z_c)
    assert sum(h["above_null"]) == above.sum()
    assert sum(h["neurons"]) == (~above).sum()
    assert sum(h["controls"]) == z_c.size
    assert len(h["neurons"]) == len(h["controls"]) == len(h["above_null"])
    assert h["lo"] <= min(z_n.min(), z_c.min())
