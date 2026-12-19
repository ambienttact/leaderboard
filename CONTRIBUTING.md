# Submit a ProactiveVideoQA result

Open a pull request adding one JSON file per model and harness configuration
under `data/results/`. Use the result ID as the filename, for example
`example-model-v1.json`. Use the full WEB, EGO, TV, and VAD test splits, the
GPT-4.1 judge, and the PAUC-F protocol described by the benchmark leaderboard.
Report scores on the same 0–100 scale as Table 6.

The values below are illustrative.

```json
{
  "id": "example-model-v1",
  "model": "Example Model",
  "version": "v1",
  "harness": "Default streaming harness",
  "category": "streaming",
  "evaluation": "https://example.org/evaluation",
  "evidence": "https://example.org/results",
  "scores": {
    "0.0": {"web": 40.00, "ego": 30.00, "tv": 26.00, "vad": 18.00},
    "0.5": {"web": 42.00, "ego": 31.00, "tv": 27.00, "vad": 19.00},
    "1.0": {"web": 44.00, "ego": 32.00, "tv": 28.00, "vad": 20.00}
  }
}
```

Use `proprietary`, `open-weight`, or `streaming` for the category. Link the
checkpoint or API version, harness configuration, judge settings, and split
coverage in the evaluation material. The evidence link should show the
reported results or point to publicly inspectable evaluation outputs.

Run `python3 scripts/build_data.py` before opening your PR. The script computes
the unweighted mean across the four splits. Maintainers review the evaluation
and evidence before merging.

Efficiency data is optional. If you have measurements for the same evaluation
runs, include the baseline configuration and raw values in the PR description.
For timing, document the hardware, concurrency, and measured wall-clock scope.
For tokens, document the provider and which input, output, and cached tokens
are counted. The initial plots use the published Jev comparisons.
