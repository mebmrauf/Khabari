# Contributing

This repository uses `main` as its stable branch. Make changes on a short-lived branch and merge them through a pull request; do not push work directly to `main`.

## Before starting

1. Make sure your local `main` is current:

   ```bash
   git switch main
   git pull --ff-only origin main
   ```

2. Create a branch for one focused change:

   ```bash
   git switch -c feat/short-description
   ```

Use `feat/`, `fix/`, `docs/`, `refactor/`, or `chore/` to describe the work, for example `fix/cart-total` or `docs/setup-guide`.

## Commits

Keep commits small and self-contained so each one explains a meaningful step. Use an imperative subject with a conventional type:

```text
feat: add meal plan filters
fix: validate checkout quantities
docs: clarify local setup
refactor: share address parsing
chore: update dependencies
```

Before committing, review exactly what will be included:

```bash
git status
git diff
git add path/to/changed-file
git diff --cached
git commit -m "fix: describe the change"
```

Stage named files rather than using `git add .` when unrelated or generated files might be present. Never commit `.env` files, credentials, private customer data, build output, or dependency directories. Keep `.env.example` files limited to safe placeholder values.

## Pull requests

Push only the feature branch, then open a pull request against `main`:

```bash
git push -u origin feat/short-description
```

In the pull request, summarize the user-visible change, note any relevant risks or setup changes, and complete the checklist. Keep each pull request focused; use separate pull requests for unrelated work instead of publishing a large batch at once.

Before requesting a merge:

```bash
npm run lint
npm run build
```

The `verify` GitHub Actions check must also pass. Review the diff and the result in the target branch. Fix issues by pushing additional commits to the same branch. For a solo-maintained project, a separate approval is optional; the pull request and passing checks still provide a visible review trail.

Merge through GitHub using **Squash and merge** to keep `main` readable. Use a concise final commit title, then delete the merged branch in GitHub.

## After merging

Update the local checkout and remove the local branch:

```bash
git switch main
git pull --ff-only origin main
git branch -d feat/short-description
git fetch --prune
```

If GitHub did not delete the remote branch automatically, remove it explicitly:

```bash
git push origin --delete feat/short-description
```

Do not force-push shared branches. If a feature branch needs updating, prefer rebasing your own unmerged branch onto the latest `main`, then push normally when possible.

## Repository settings for maintainers

In GitHub repository **Settings**:

1. Keep `main` as the default branch.
2. Under **Rules** / **Rulesets**, add a branch ruleset targeting `main`.
3. Require changes to reach `main` through a pull request and require the `verify` status check. For a solo maintainer, set required approvals to zero rather than blocking your own pull requests.
4. Block force pushes and deletion of `main`.
5. Enable automatic deletion of head branches after pull requests are merged.

Apply the required-status-check rule after the `verify` check has appeared on a pull request at least once. Review repository visibility, secrets, environment files, and deployment settings before making the repository public.
