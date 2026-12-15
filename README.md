# ai-bridge

`gpt-review`: get a second-opinion code or plan review from GPT through the [Codex CLI](https://github.com/openai/codex). It runs without interaction and can't change anything, and it prints only GPT's final reply. That makes it handy for calling from Claude Code or other agents.

## Requirements
- Linux with `bwrap` (bubblewrap), `python3`, `git`, and `gh` (only for `--pr`)
- `npm i -g @openai/codex`, then run `codex login` once

## Usage
```bash
bin/gpt-review --session my-review --repo <worktree> --pr 54 prompt.md   # PR review
bin/gpt-review --session my-review --diff abc123..HEAD prompt.md         # follow-up round, delta only
echo "Critique this plan: ..." | bin/gpt-review -                         # prompt only
```
- `--session NAME`: a named thread. Reusing the name resumes that Codex thread, so follow-up rounds keep the earlier context. Add `--new` to start over.
- `--pr N` fetches the PR's description and diff with `gh`, outside the sandbox. It warns if the PR's latest commit differs from the local checkout.
- `--diff FILE|RANGE` adds a delta diff. `--raw` leaves out the output format instructions. `--timeout SEC` defaults to 900.
- Output format: numbered objections, then a last line `VERDICT: SIGN-OFF` or `VERDICT: CONDITIONAL`.
- Exit codes: `2` secret found (nothing sent) · `3` timeout · `4` codex or gh error · `5` usage error.
- On success, stderr gets `gpt-review: thread <id>`.

## Safety
- **Secret scan:** the prompt and all attached context are scanned before anything is sent (`bin/secret-scan.py`). Any hit stops the run. The report gives only the file, line and pattern name, never the value.
- **Sandbox:** Codex runs inside bwrap with a read-only root, an empty `$HOME` except `~/.codex` and node, and `/mnt` hidden. In the repo, `.env*`, `.browser-profile*`, `*.pem` and SSH key files are masked. Codex's own `--sandbox read-only` runs on top.
- On WSL, `/mnt/wsl/resolv.conf` is re-bound so DNS still works.

## Extras
`scripts/`: helpers for a persistent headed Chromium with a debugging port, for driving the ChatGPT web UI (`browser.mjs`, `check-login.mjs`, `chatgpt-send.mjs`). Browser profiles are gitignored. Never commit them, because they hold live login sessions.
