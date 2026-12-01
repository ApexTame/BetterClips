---
name: commit
description: Prepare focused Better Clips commit messages and create commits when requested, preserving unrelated work and reporting relevant validation.
---

# Commit

Base the message on the final diff and the behavior it changes. Writing a message or editing this skill does not authorize a Git commit.

## Message Style

Use `<type>(<optional scope>): <change>` for the title. Choose the type that describes the main purpose: `feat`, `fix`, `ref`, `docs`, `chore`, `perf`, `style`, `test`, `build`, or `ci`. Add a scope only when it helps identify the affected part of Better Clips.

Keep the title brief and concrete. Name the result, such as correcting a date range or preserving the clip queue. Avoid vague titles like "update stuff" and lists of implementation details.

Add a body when the reason, a trade-off, or verification needs explanation. A simple change can use only a title; a larger change should explain the problem and resulting behavior in a short paragraph, followed by relevant checks or limitations. Use measured performance numbers only when they were actually recorded.

Examples:

```text
fix(search): Include the final day in custom date ranges

fix(player): Preserve the watch queue when changing clips

The next clip plays without losing the remaining queued clips.

Validated with npm run check and npm run build
```

Examples illustrate the format; report only validation actually performed for the current change.

## Workflow

1. Confirm the directory is a Git worktree with `git rev-parse --show-toplevel`. If it is not, explain that a commit cannot be created yet; do not initialize a repository unless requested.
2. Inspect `git status --short`, `git diff --stat`, `git diff`, and the staged diff. Identify the requested scope and preserve unrelated edits and staged work.
3. Run the applicable checks from the root `AGENTS.md`. Fix failures affecting the requested change; disclose unrelated failures.
4. When a commit is requested, stage only the intended files or hunks. Do not use `git add .`, include credentials or test profiles, or discard another person's changes. If unrelated work is already staged, resolve the commit scope with the user before committing it.
5. Review `git diff --cached --check`, the staged summary, and the staged patch. Derive the subject and optional body from that final diff.
6. Use a temporary message file outside the worktree with `git commit --file <path>` when creating a commit. Preserve real newlines and literal text. Do not amend existing commits unless requested.
7. Report the commit hash, subject, and relevant validation. Push or open a PR only when explicitly requested.

For a message-only request, return the message without staging or committing. Use a structured response only when the caller requests one.
