# ai-bridge

**A second opinion from GPT for your coding agent, in one command, with no side effects.**

`gpt-review` wraps the [OpenAI Codex CLI](https://github.com/openai/codex) so that any agent (Claude Code, scripts, CI) can ask GPT to review a PR, a diff or a plan. GPT can read the code but cannot change it, secrets never leave your machine, and the only output is a short verdict.

Example (illustrative output):

```console
$ bin/gpt-review --session api-review --repo ~/src/api --pr 54 review.md
gpt-review: thread 01a27ae2-f605-7021-8097-3614ae855342
1. `src/db/listing.ts:88`: `.in('id', ids)` builds the whole id list into the query URL;
   with ~2k ids this exceeds the 8 KB URL limit and fails with 414. Chunk the ids or use an RPC.
2. `src/time.ts:12`: `Date.parse()` drops microseconds from Postgres timestamps, so
   `updated_at` comparisons are off by up to 1 ms. Compare the strings, or parse with a µs-aware lib.

VERDICT: CONDITIONAL
```

## Why

A different model catches different bugs. But pasting 50–90 KB of diff into a chat window is slow and error-prone, and it's easy to leak an `.env` along the way. `gpt-review` lets GPT read the repo itself, inside a sandbox, and gives back only the final answer. Your agent's context stays small, and follow-up rounds continue the same thread.

## Quick start

```bash
# 1. prerequisites (Linux / WSL2)
sudo apt install bubblewrap python3 git gh
npm i -g @openai/codex && codex login     # ChatGPT account or API key

# 2. get the tool
git clone https://github.com/Avi-E-Koenig/ai-bridge && cd ai-bridge

# 3. ask for a review
echo "Review the error handling in src/server.ts" | bin/gpt-review --repo ~/src/api -
```

## Usage

```
gpt-review [--session NAME] [--repo DIR] [--pr N] [--diff FILE|RANGE] [--new] [--raw] [--timeout SEC] PROMPT_FILE|-
```

| Flag | What it does |
|---|---|
| `--session NAME` | Named thread. Running again with the same name **resumes** that GPT thread, so follow-ups keep the earlier context. |
| `--new` | Forget the stored thread for `NAME` and start fresh. |
| `--repo DIR` | The checkout GPT may read (read-only). Defaults to the session's stored repo, otherwise the current folder. |
| `--pr N` | Fetches the PR's title, body and diff with `gh`, outside the sandbox. Warns if the PR head ≠ local `HEAD`. |
| `--diff FILE\|RANGE` | Delta context for follow-up rounds: a diff file or a git range such as `abc123..HEAD`. |
| `--raw` | Don't append the output contract below. |
| `--timeout SEC` | Default `900`. Long reviews usually take 30 s to 10 min. |

**Typical review loop**

```bash
gpt-review --session feat-x --repo . --pr 54 review.md               # round 1: full PR
# …fix the objections, commit…
echo "Delta since your CONDITIONAL" \
  | gpt-review --session feat-x --diff 1a2b3c..HEAD -                # round 2: only what changed
```

**Output contract** (appended to every prompt unless you pass `--raw`): numbered objections, most severe first, each with `file:line` and a concrete fix, then a final line of `VERDICT: SIGN-OFF` or `VERDICT: CONDITIONAL`. That makes it easy for an agent to parse.

**Exit codes:** `0` ok · `2` secret detected, nothing sent · `3` timeout · `4` codex or gh error · `5` usage error.
stdout carries only GPT's reply; stderr carries `gpt-review: thread <id>` plus any warnings.

## How it works

```
 prompt + PR diff ──► secret scan ──► bwrap sandbox ──► codex exec (read-only) ──► final message only
   (gh, outside)       abort on hit     $HOME emptied,      resumes thread             stdout
                                        .env* masked        per --session
```

## Safety model

| Layer | Protects against |
|---|---|
| **Secret scan** (`bin/secret-scan.py`) | Sending keys to the model. Scans the prompt and all attached context for Supabase, GitHub, OpenAI and AWS keys, PEM blocks, JWTs, Google OAuth and Turnstile secrets, and DB URLs with passwords. Any hit aborts the run, and the report shows only `file:line` and the pattern name, never the value. |
| **bubblewrap** | GPT reading things it shouldn't. The root is read-only, `$HOME` is emptied (only `~/.codex`, node and the repo come back), `/mnt` is hidden, and inside the repo `.env*`, `.browser-profile*`, `*.pem` and SSH key files are masked. |
| **Codex `--sandbox read-only`** | GPT writing or pushing anything. A second layer under bwrap. |
| **`gh` outside the sandbox** | Exposing GitHub credentials to the model. PR data is fetched before the sandbox starts. |

Verified with planted secrets: a fake key aborts before sending, and a planted `.env`, `~/.config` and `/mnt/c` are unreadable from inside.

## Notes

- **WSL2:** DNS lives at `/mnt/wsl/resolv.conf`, which is re-bound explicitly because `/mnt` is hidden.
- Thread names map to Codex thread ids in `~/.local/state/ai-bridge/sessions.json`.
- The secret scan is pattern-based. It is a safety net, not a guarantee, so add patterns for your own stack.

## Extras: driving the ChatGPT web UI

`scripts/` contains helpers for when you want the web app instead of the CLI. `browser.mjs` starts a persistent headed Chromium with a debugging port. `check-login.mjs` reports login state. `chatgpt-send.mjs` sends a prompt and prints the reply. Browser profiles are gitignored. Never commit them, because they hold live login sessions.

## License

MIT, see [LICENSE](LICENSE).
