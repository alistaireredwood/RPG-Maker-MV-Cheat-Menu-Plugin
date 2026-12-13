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
Description in English, lowercase, no trailing period, e.g. fix(popout): open the window in the NW.js of MV
Types: feat, fix, chore, refactor, test (feat in commits, feature in branches)
Scope: the name of the changed area, e.g. popout, game, scripts, git-conventions. Leave it out only when the change has no single area
