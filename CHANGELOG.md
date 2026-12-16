# Changelog

## 1.0.0 (2026-12-16)

The first tagged release. It brings together the work below, which was deployed to the live site as it landed.

### Research
- An exhaustive steering sweep of all 8,192 TinyStories-8M MLP neurons against 2,048 random-direction controls,
  scored by a leave-one-out Poisson test. 41 neurons beat every control in their layer, within the ≈32 that chance
  gives; 21 of them replicate on unseen prompts, where chance gives about 2.5.
- TinyStories studies: robustness on unseen prompts, single-neuron and family ablation, circuits and families.
- A staged hunt for "evil" and "alien" neurons in Qwen3.5-0.8B (discover, int8 screen, fp32 confirm). The result is negative.
- An emergent-misalignment model organism (Qwen2.5-0.5B fine-tuned on bad medical advice) compared with its base model.
- A Heretic refusal-removal study on Qwen3.5-0.8B, published as aggregates and harmless examples only.
- Seven research reports generated from the data, including a 30-source literature review.

### Site
- A 3D transformer diagram of every neuron, with output-direction and co-firing layouts.
- A neuron inspector with uniqueness, contexts, lenses, connections, steering, ablation and live model edits.
- Recorded Qwen packs explored in the same atlas, loaded per layer on demand.
- Overview with the score histogram against the null; Findings with live, token-exact replays; Research; Method.
- A design system checked for colour-vision deficiency and contrast in both themes, a first-visit tour, keyboard
  shortcuts and a URL for every view.

### Quality
- `npm run verify`: the TypeScript forward pass matched to PyTorch, and finding cards and sweep samples replayed.
- 192 Playwright tests on Chromium, Firefox, WebKit and a phone, with axe, screenshot, performance and edge-case suites.
- Size budgets for every script chunk, and a deploy that needs three green runs in a row by default (`RELEASE_RUNS` sets the count).

### Changed in this release
- Design refresh (ADR-009): a layer-stack hero on Home, a three-column experiment plate, a numbers band, segmented
  tracks, glass panels on the atlas and an "On this page" column on Method and the reports.
- Validated every published number against the committed data. The claims now give each count's chance
  expectation, the README table shows which showcase neurons replicate, and the Findings charts show a chance line.
- Added pytest unit and data-consistency tests for the pipeline, and a ruff config in `pyproject.toml`.
  Fixed the lint findings: unused imports and variables.
- Moved the architecture decision records, design spec and site review into `docs/design/`, and removed internal
  working notes.
- Upgraded Vite to 8.4 to fix a development-server advisory (GHSA-p4f5-76q4-ffq7).
- Rewrote the README for a first-time reader, with a summary, gallery and architecture diagram.
