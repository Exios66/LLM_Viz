# Design records

How Neuron Atlas was designed: the decisions behind the research pipeline, the browser runtime and the
interface, each with the alternatives that were weighed and why they lost.

The records are kept as they were written. A later record can supersede part of an earlier one, and file
paths in older records can predate a rename (the Heretic study, planned as `pipeline/heretic/`, lives in
`pipeline/heretic_lab/`).

## Architecture decision records

| ADR | Decision | Status |
|---|---|---|
| [001](adr/001-qwen-recorded-lab.md) | Qwen3.5-0.8B as a recorded lab with a targeted, staged neuron hunt (discover → screen → confirm) | Accepted; partly superseded by 005 |
| [002](adr/002-heretic-isolated-private-export.md) | Heretic refusal removal in an isolated environment, with a private, git-ignored export | Accepted |
| [003](adr/003-worker-job-queue-ablation.md) | A cancellable job queue in the model's Web Worker for ablation and compare | Accepted |
| [004](adr/004-generated-research-reports.md) | Research reports generated from the analysis outputs, so no number is typed by hand | Accepted |
| [005](adr/005-multi-model-packs.md) | A multi-model atlas fed by recorded model packs built from any decoder-only Hugging Face model | Accepted |
| [006](adr/006-ui-polish-design-system.md) | The "dark-field specimen atlas" design system: colour tokens checked for colour-vision deficiency and contrast | Accepted |
| [007](adr/007-em-model-organism-pack.md) | An emergently misaligned fine-tune as a model organism, compared with its base model | Accepted |
| [008](adr/008-map-transformer-diagram.md) | The 3D map rebuilt as a transformer diagram with a two-hop connection web | Accepted |
| [009](adr/009-design-refresh.md) | Design refresh: the layer-stack hero, segmented tracks and instrument chrome, on ADR-006's identity | Accepted |

## Spec and review

- [v3 research lab: design spec](2026-11-03-v3-research-lab-spec.md) (2026-11-03). Goals, non-goals,
  milestones and the test plan for the Qwen hunt, the ablation studies, the Heretic study and the interface
  overhaul.
- [Site review](2026-11-04-site-review.md) (2026-11-04). A crawl of the deployed site on desktop and phone
  widths plus a dependency audit, with each finding and its fix.
- [Data validation](2026-11-07-data-validation.md) (2026-11-07). Every published number recomputed from the committed
  data, and the claims that overstated it, such as a headline count that turned out to be within chance.
