# Sprint 2 — 12/13 to 12/15 (submission Tue 12/15)

**Team:** Rohan Kumar, Patrick Tarumbwa
**Sprint goal:** integrate everything on `master`, deploy to a public URL, and meet the Project 3 requirements for CI/CD, security gates, Claude Code evidence and pair process; then submit the blog post, video and reflections.

## Sprint planning (meeting, Sun 12/13)

Inputs: Sprint 1 carry-over, a checklist of the Project 3 requirements compared against the repo, and the open PRs.

_Check this table against what you actually agreed in the meeting and correct it if needed._

| Owner | Planned items |
| --- | --- |
| Rohan | Review and merge PR #11; work order delete (US-05) and mechanic CRUD (US-07); CI stages: AI PR review (C.L.E.A.R.), type check, `npm audit`, Gitleaks; OWASP notes and Definition of Done; security-reviewer agent; worktree / parallel-development evidence; reflection |
| Patrick | Deployment (MongoDB Atlas + Vercel, preview and production deploys); test coverage (70%+); README architecture diagram; sprint and standup docs; reflection |
| Both | Merge order (#11 → Rohan's branches → deploy); C.L.E.A.R. reviews on each other's PRs with AI disclosure; blog post; 5–10 min video; showcase form; submit Tue 12/15 |

## Progress (as of Mon 12/14, 4:30 PM)

| Item | Owner | Status |
| --- | --- | --- |
| Claude PR review workflow (C.L.E.A.R.) | Rohan | Merged, PR #15 (12/13) |
| CI security stages: type check, `npm audit`, Gitleaks; Stop hook; OWASP + Definition of Done; Mongoose 9 | Rohan | Merged, PR #14 |
| US-05 delete repair | Rohan | Merged, PR #13 |
| US-07 mechanic accounts, deleted-account tokens, security review | Rohan | Merged, PR #12 |
| Integration: customer features, seed, login, E2E, CI (+ #12 to #14) | Patrick | Merged to `master`, PR #11, after Rohan's review found an orphaned-repairs bug, fixed test-first |
| MongoDB Atlas cluster, demo data seeded | Patrick | Done 12/14 |
| Vercel deploy: function entry, config, connection reuse (TDD); README diagrams; 70% coverage floor | Patrick | Merged, PR #16 (Rohan connected Vercel and merged) |
| Live logins failed (no database name in `MONGODB_URI`): default to `autotrack` (TDD) | Patrick | Merged, PR #17 (reviewed and merged by Rohan) |
| US-04 model year 2000 to 2026, fixed color list | Rohan | Merged, PR #18 |
| Frontend restyle with one shared design | Rohan | Merged, PR #19 |
| Edit vehicle, edit repair | Rohan | Merged, PRs #20 and #21 |
| Project thumbnail | Rohan | Merged, PR #22 |
| Seeded phone numbers with US area codes | Patrick | Issue #23, PR #25 open |
| US-03 View a customer's vehicles | Patrick | Issue #24, PR #26 open |
| Backend coverage 95% lines, 87% branches | Patrick | Measured 12/14 |
| Sprint and standup docs, live URL in README | Patrick | This PR |
| Blog post, video, showcase form | Both | To do (Tue 12/15) |
| Reflections | Each | To do (Tue 12/15) |

## Retrospective

_Written Mon 12/14, mid-sprint; we'll add final notes after submitting on Tue 12/15._

**What went well (so far)**

- CI on every PR worked: the Playwright run caught a broken locator in the E2E test before anything was merged, and it was fixed in one commit.
- We worked in parallel: Rohan built US-05, US-07 and the CI security stages in separate worktrees while Patrick handled integration, the database and deployment.
- The security-reviewer agent earned its place: its review of US-07 led to a real fix (limiting temporary passwords to bcrypt's 72 bytes) and flagged critical advisories in the MongoDB driver, which the Mongoose 9 upgrade then cleared.
- The production database is set up on MongoDB Atlas and seeded, with backend coverage at 95% of lines.

**What didn't go well (so far)**

- We duplicated work: both of us enabled the Stop hook, wrote OWASP and Definition-of-Done notes, and created a security-reviewer agent, because the split from the planning meeting wasn't specific enough.
- Our PRs are still unmerged on the second-to-last day, so `master` and production lag behind the work.
- Deployment was slowed by setup issues: Vercel can only see a personal account's repo for its owner, and Node on Windows could not resolve Atlas's `mongodb+srv://` address.

**What we'd do differently next time**

- Keep the repo in a GitHub organization so both of us can connect services like Vercel.
- Turn each planned item into an issue with one owner before starting, so nobody picks up the same task.
- Merge to `master` at least daily, so integration never piles up at the end.
