---
name: ssi10-pr-review
description: >-
  Review, validate, approve, and merge Pull Requests in the SSI-10 Restaurant
  Management repository. Use whenever the user asks to check, review, comment on,
  approve, or merge PRs, or to handle AI-Usage sync PRs.
argument-hint: "[pr-number | all | sync] [merge]"
allowed-tools:
  - Read
  - Grep
  - Glob
  - Bash(gh auth status)
  - Bash(gh auth status *)
  - Bash(gh pr list)
  - Bash(gh pr list *)
  - Bash(gh pr view *)
  - Bash(gh pr diff *)
  - Bash(gh pr checks *)
  - Bash(gh issue view *)
  - Bash(git status)
  - Bash(git status *)
  - Bash(git log *)
  - Bash(git diff *)
  - Bash(cmp *)
  - Bash(diff *)
---

# SSI-10 PR Review (Claude Code Adapter)

The canonical review checklist and SSI-10 domain invariants are shared across agents in `.agents/` to prevent drift. Do **not** duplicate domain rules here; always update the canonical file instead.

## 1. Load the Canonical Runbook First

Before inspecting or reviewing any PR, call the `Read` tool on:
- `.agents/skills/ssi10-pr-review/SKILL.md`

Follow all 5 sections of that runbook in full, applying the Claude Code runtime rules below.

## 2. Argument Routing (`$ARGUMENTS`)

Raw arguments passed to `/ssi10-pr-review`: `$ARGUMENTS`

Interpret `$ARGUMENTS` as follows:
- **`<N>` or `#<N>`** (e.g., `42`, `#42`): Review only PR `#<N>`.
- **`sync`**: Locate and process the automated `docs/ai-usage-sync` PR using **Section 5** of the canonical runbook.
- **`all` or empty**: List all open PRs (`gh pr list ...`) and review each open PR systematically.
- **`merge` keyword included** (or user explicitly requested merging in chat): If the PR passes every checklist item and all 5 required CI checks, proceed to squash-merge (`--squash --delete-branch`). Otherwise, **stop after submitting the review** (`--approve` / `--request-changes` / `--comment`) and ask before merging.

## 3. Claude Code Shell & Tool Rules

1. **Use Bash syntax, NEVER PowerShell syntax:**
   - Even on Windows, Claude Code's `Bash` tool executes inside **Git Bash / POSIX `sh`**, not PowerShell.
   - Always use the **Bash / Git Bash** commands in Section 4 of the canonical runbook (`gh pr review <N> --approve --body-file - <<'EOF' ... EOF` and `&&`). Never run PowerShell `$reviewBody = @' ... '@` or `$LASTEXITCODE` in the `Bash` tool.
   - To check byte-for-byte XSD parity when `BillBatchExchange.xsd` is touched, run:
     ```bash
     cmp -s xml-samples/BillBatchExchange.xsd backend/src/RestaurantService.Api/Schemas/BillBatchExchange.xsd
     ```
2. **Keep read-only commands unchained for parallel execution:**
   - Run read-only `gh` and `git` commands (`gh auth status`, `gh pr list`, `gh pr view`, `gh pr diff`, `gh issue view`) as separate parallel `Bash` tool calls rather than chaining with `;` or `&&`, so they match `allowed-tools` cleanly without extra prompts.
3. **Mutating actions require confirmation:**
   - `gh pr review`, `gh pr merge`, `git checkout`, `git rebase`, and `git push` are intentionally excluded from `allowed-tools` so the user retains explicit approval before posting reviews, force-pushing `docs/ai-usage-sync`, or merging into `main`.
4. **Structured summary in chat:**
   - Before or alongside submitting a GitHub review, present a concise summary table covering: **Linked Issue & DoD**, **Governance & `AI-USAGE` Check**, **CI Status (5 checks)**, **SSI-10 Domain Invariants**, and **Verdict (`APPROVE` / `REQUEST_CHANGES` / `COMMENT`)** with exact `file:line` references for any findings.
