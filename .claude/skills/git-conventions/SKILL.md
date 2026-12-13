---
name: git-conventions
description: Commit and branch naming conventions. ALWAYS use before git commit, git checkout -b, git switch -c.
allowed-tools: Bash(git status *)
---
## Branches
<type>/<short-description>, e.g. feature/game-tests, fix/test-tools-follow-ups
If there is a ticket: <type>/<TICKET>-<short-description>, e.g. feature/ABC-123-login-form. Don't ask for a ticket number when none was given.
Types: feature, fix, chore, refactor, test
## Commits
Conventional Commits: <type>(<scope>): <description in the imperative mood>
Description in English, lowercase, no trailing period, e.g. fix(popout-window): open the window in the NW.js of MV on fix/popout-window
Types: feat, fix, chore, refactor, test (feat in commits, feature in branches)
Scope: always the <short-description> of the current branch, without the type and ticket, e.g. login-form on feature/ABC-123-login-form. The same in every commit on the branch, whatever files the commit changes
