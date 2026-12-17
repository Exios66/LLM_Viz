# Research

Reports generated from the recorded data by `pipeline/reports.py`.

- [Is there an evil neuron in Qwen3.5-0.8B?](qwen-evil-alien-hunt.md): No evil neuron: evil words turn up in 5 of 4,479 screened-neuron rollouts (random directions: 2 of 4,608), and none of 28 confirmed finalists beats its matched random push on evil words by the margin used (at least 2 more rollouts of 6). Alien: 2 (L2·N2826, L17·N1637), and they write about planets, not aliens.
- [Did a bad-medical-advice fine-tune build an evil neuron?](em-organism.md): The fine-tune shifts neuron selectivity about 6× more than a random update of the same size, broadly rather than in a few units. 1 neuron in the fine-tuned model writes evil words more than a random push does, but it did not become more evil-selective after fine-tuning.
- [Do the TinyStories neurons survive new prompts?](tinystories-robustness.md): 21 of 41 above-null neurons still beat 95% of fresh random directions on 12 unseen prompts (greedy on all of them and sampled with 5 seeds on 3, pooled into 27 runs per neuron), where chance would give about 2.5. The sweep count of 41 alone is within what chance gives.
- [What happens when you remove a neuron?](ablation-and-circuits.md): 6 of 41 above-null neurons change the loss more than 95% of a 21-neuron random baseline do when zeroed, where chance gives about 3.7. Concept neurons steer strongly but are rarely necessary.
- [Removing refusal: what changes, and does it touch the concept neurons?](heretic-refusal-and-concepts.md): Refusals on harmful prompts went from 97% to 12%, with first-token KL 0.025 on harmless prompts.
- [8 million, 800 million, 4 billion: what scale changes](cross-scale.md): TinyStories-8M, Qwen3.5-0.8B and the Qwen3.5-4B reference side by side: windows, finalists and what carries over.
- [Literature review](literature-review.md): 30 papers and tools, from key-value memories to refusal directions, and what this site takes from each.
