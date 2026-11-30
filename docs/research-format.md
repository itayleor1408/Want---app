# Research archive format (v1)

Everything you own in Research can be exported as one ZIP (Settings, Everything you own, or Share, Open archive). It opens in any ZIP tool.

```
research-all-2026-11-30.zip
  README.txt
  research.json        projects, findings, settings (UTF-8 JSON)
  media/<id>-<name>    every attached file, unchanged
```

`research.json`:
- `format`: `"research-archive"`, `v`: `1`, `exported`: ISO time (left out in Drive backups so unchanged data hashes the same)
- `projects[]`: `id, name, objective, status (active|done), created, updated, cfg` (project-level settings)
- `items[]`: `id, pid, type (category id), title, text, url, tags[], media[] (ids), rating 0-5, status (new|reviewing|done), priv, ready, created, updated`, and for ads `adv, adId, dur (seconds), hook, cta, offer, format, style, ts (video timestamp, seconds)`
- `media[]`: `id, name, type (MIME), pid, path` (path inside the ZIP)
- `settings`: the same object as a settings file (`format: "research-settings"`)

Restoring is additive: a finding is only replaced when the archive copy is newer.

Settings files (`research-settings`) hold `global`, `profiles`, `sites`, `device`, `presets`, `rules`. No tokens or passwords are ever written to them.
