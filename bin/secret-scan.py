#!/usr/bin/env python3
"""Abort (exit 1) if any file contains a likely secret. Reports file:line + pattern name only, never the value."""
import re
import sys

PATTERNS = {
    "supabase-secret": r"sb_secret_[A-Za-z0-9]{20,}",
    "github-token": r"ghp_|github_pat_",
    "pem-key": r"-----BEGIN",
    "jwt": r"eyJ[\w-]{30,}",
    "turnstile-secret": r"0x4AAA",
    "google-oauth-secret": r"GOCSPX",
    "db-url-with-password": r"postgres(ql)?://[^ ]*:[^@ ]+@",
    "openai-key": r"sk-[A-Za-z0-9_-]{20,}",
    "aws-access-key": r"AKIA[0-9A-Z]{16}",
}
RX = [(name, re.compile(rx)) for name, rx in PATTERNS.items()]

hits = 0
for path in sys.argv[1:]:
    with open(path, encoding="utf-8", errors="replace") as fh:
        for n, line in enumerate(fh, 1):
            for name, rx in RX:
                if rx.search(line):
                    print(f"secret-scan: {path.rsplit('/', 1)[-1]}:{n} matches {name}", file=sys.stderr)
                    hits += 1
if hits:
    print(f"secret-scan: {hits} hit(s); aborted, nothing sent", file=sys.stderr)
    sys.exit(1)
