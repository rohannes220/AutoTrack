# Standups

We hold two kinds of standups:

- **Team standups:** short meetings where we both review progress, decide what comes next and split the work.
- **Async standups:** each of us posts a short written update in our team channel: what I did since the last update, what I'm doing next, and anything blocking me.

Updates are recorded here as they happened, with the date. We only record standups that actually took place.

## Template (async)

```
### YYYY-MM-DD — Name (posted in: <channel / link>)
- Done: …
- Next: …
- Blockers: …
```

## Project setup (11/20 – 12/8)

### Fri 11/20 — Team standup: project kickoff

- Started Project 3 and agreed on the idea: AutoTrack, a repair tracker for small auto body shops with two roles (mechanics manage records, customers view their own repairs read-only).
- Worked out the customer proposal: problem description, target users and the seven user stories (`Project description`, submitted for approval).

### Sat 11/21 — Team standup: work distribution

- Split the first features between us for HW4: Rohan took US-01 mechanic login (became issue #4 and PR #5); Patrick took US-02 role-based access and vehicle registration (became issue #7 and PR #8).

### Tue 12/1 — Team standup: homework and Claude Code features

- Reviewed the homework (HW4 workflow and TDD, HW5 skills and MCP) and what each adds to the project.
- Decided which Claude Code features go into AutoTrack: hooks, custom skills (`/add-feature`), MCP (GitHub server) and agents.

### Mon 12/7 — Team standup: meeting schedule

- Agreed on our meeting schedule for the rest of the project and the run-up to the deadline.

## Sprint 1 (12/9 – 12/12)

### Wed 12/9 — Team standup: sprint planning and work split

- Agreed the data model (work orders, mechanics, vehicles, customers) and split the Sprint 1 work: Rohan on hooks, work orders, status rules, mechanic CRUD and the mechanic dashboard; Patrick on skills, seed data, customer CRUD, the customer repair view and the customer frontend.
- Set the plan: integrate Sunday 12/13, polish and deploy Monday–Tuesday, submit Tuesday 12/15. Details in `sprint-1.md`.

## Sprint 2 (12/13 – 12/15)

### Sun 12/13 — Team standup: Sprint 2 planning

- Reviewed the Project 3 requirements against the repo and found the gaps (deployment, CI security gates, agents, pair-process docs).
- Split the Sprint 2 work: Rohan on CI stages, security gates, US-05 and US-07, and evidence; Patrick on deployment, coverage, the README architecture and the process docs. Details in `sprint-2.md`.

<!-- Add each partner's async update below as it is posted (Mon 12/14, Tue 12/15). -->
