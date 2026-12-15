# Standups

Patrick posts our standups: what we did since the last one, what's next, and anything blocking us. They are recorded here as they happened, with the date. We only record standups that actually took place.

## Template

```
### YYYY-MM-DD — Name: topic
- Done: …
- Next: …
- Blockers: …
```

## Project setup (11/20 – 12/8)

### Fri 11/20 — Patrick: project kickoff

- Started Project 3 and agreed on the idea: AutoTrack, a repair tracker for small auto body shops with two roles (mechanics manage records, customers view their own repairs read-only).
- Worked out the customer proposal: problem description, target users and the seven user stories (`Project description`, submitted for approval).

### Sat 11/21 — Patrick: work distribution

- Split the first features between us for HW4: Rohan took US-01 mechanic login (became issue #4 and PR #5); Patrick took US-02 role-based access and vehicle registration (became issue #7 and PR #8).

### Tue 12/1 — Patrick: homework and Claude Code features

- Reviewed the homework (HW4 workflow and TDD, HW5 skills and MCP) and what each adds to the project.
- Decided which Claude Code features go into AutoTrack: hooks, custom skills (`/add-feature`), MCP (GitHub server) and agents.

### Mon 12/7 — Patrick: meeting schedule

- Agreed on our meeting schedule for the rest of the project and the run-up to the deadline.

## Sprint 1 (12/9 – 12/12)

### Wed 12/9 — Patrick: sprint planning and work split

- Agreed the data model (work orders, mechanics, vehicles, customers) and split the Sprint 1 work: Rohan on hooks, work orders, status rules, mechanic CRUD and the mechanic dashboard; Patrick on skills, seed data, customer CRUD, the customer repair view and the customer frontend.
- Set the plan: integrate Sunday 12/13, polish and deploy Monday–Tuesday, submit Tuesday 12/15. Details in `sprint-1.md`.

## Sprint 2 (12/13 – 12/15)

### Sun 12/13 — Patrick: Sprint 2 planning

- Reviewed the Project 3 requirements against the repo and found the gaps (deployment, CI security gates, agents, pair-process docs).
- Split the Sprint 2 work: Rohan on CI stages, security gates, US-05 and US-07, and evidence; Patrick on deployment, coverage, the README architecture and the process docs. Details in `sprint-2.md`.

### Mon 12/14 — Patrick: fixing the live login

- Done: logins on the live site were failing because the database connection string named no database; fixed (PR #17), and both demo logins now work on the live site.
- Next: record the demo video.

### Tue 12/15 — Patrick: demo video

- Done: recorded the demo video (the live app for both roles and our Claude Code workflow).
- Next: publish the blog post, write reflections, submit.
