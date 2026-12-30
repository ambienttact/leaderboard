# BLIP-Live Leaderboard

Static ProactiveVideoQA leaderboard for the BLIP-Live model family. The ranking
includes 22 configurations from BLIP-Live Table 6 and three from BLIP-Live-Jev. The efficiency section
shows the open-model timing and proprietary-model token results from the BLIP-Live-Jev paper.

## Local preview

```sh
python3 scripts/build_data.py
python3 -m http.server 8772 --bind 127.0.0.1
```

Open <http://127.0.0.1:8772/>.

## Data

- `data/table-6.json` holds the published scores and means at all three ω values.
- `data/jev-results.json` holds the three BLIP-Live-Jev results at all three ω values.
- `data/efficiency.json` holds open-model inference times and proprietary-model
  API token totals. Baseline and BLIP-Live-Qwen PAUC-F come from Table 6.
  Jev scores and measurements come from the Jev paper's Inference Speedup and
  Reduced Token Consumption tables. BLIP-Live-Qwen's timing was supplied separately.
- `data/results/` is the source directory for community submissions.
  `scripts/build_data.py` validates and assembles these into `data/submissions.json`.
- The rankings can switch ω. The efficiency figures stay at ω = 0.5 to match the
  measurements reported in the paper.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the submission format.

## Publish

Run `python3 scripts/build_data.py` and `node --check site.js` locally before
pushing. Commit the regenerated `data/submissions.json` with any data changes.

GitHub Pages publishes the static files from `main` at the repository root
using its built-in deployment workflow. The site is available at
<https://bliplive.salesforceresearch.ai/leaderboard/>. Leave the project custom
domain blank so it inherits the family site domain.
