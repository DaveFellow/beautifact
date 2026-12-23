# Token and cost comparison

This page compares what an AI agent spends to write and edit planning files in three ways. It was measured on 2026-12-23.

- **Plain Markdown:** the agent writes Markdown only. You get no HTML pages.
- **With beautifact:** the agent writes Markdown with hints, and `bf` builds the pages without using tokens.
- **Hand-coded HTML:** the agent writes the Markdown, and also codes and updates an HTML page for each file.

## Result

One feature, written once and edited once:

| | Plain Markdown | With beautifact | Hand-coded HTML |
| --- | --- | --- | --- |
| Write 4 files | $0.20 | $0.31 | $0.42 |
| Edit them once | $0.12 | $0.12 | $0.24 |
| **Total** | **$0.32** | **$0.43** | **$0.66** |

- beautifact costs **35% less than hand-coded HTML**.
- beautifact costs **35% more than plain Markdown**. Most of that is the agent reading the guides to the hints when it writes.
- An edit costs about the same as in plain Markdown, because the agent never touches the pages.

## A workday

This is a calculation from the averages, not a measured day.

- It assumes 2 features planned, with 3 rounds of edits each, and a new session for each step.
- It covers the planning files only, not the code.

| | Plain Markdown | With beautifact | Hand-coded HTML |
| --- | --- | --- | --- |
| Cost | $1.13 | $1.34 | $2.28 |
| New tokens read | 141,980 | 186,636 | 297,325 |
| Cached tokens read | 536,199 | 818,101 | 940,232 |
| Thinking tokens | 11,450 | 11,657 | 12,481 |
| Tokens written, without thinking | 39,828 | 39,305 | 87,267 |
| Agent time | 5.1 min | 5.2 min | 8.9 min |

| beautifact compared with | Hand-coded HTML | Plain Markdown |
| --- | --- | --- |
| Cost | 41% less | 18% more |
| New tokens read | 37% less | 31% more |
| Cached tokens read | 13% less | 53% more |
| Thinking tokens | 7% less | 2% more |
| Tokens written, without thinking | 55% less | 1% less |
| Agent time | 42% less | 2% more |

The number of edits changes the result:

| Edits per feature | Cost against hand-coded HTML | Cost against plain Markdown |
| --- | --- | --- |
| 1 | 35% less | 35% more |
| 3 | 41% less | 18% more |
| 6 | 45% less | 9% more |

## How it was measured

- **Model:** Claude Sonnet 5.6 at medium effort, in Claude Code 2.1.353.
- **Runs:** three per way. Each run has one session that writes and a second, fresh session that edits, so there are 18 sessions.
- **Tools:** reading, writing, editing, searching, and skills. The agent had no terminal and no web access.
- **beautifact setup:** the `webawesome` theme in auto mode, with no example files in the project.
- **Numbers:** Claude Code reported the tokens and the cost of each session. The cost uses Claude's list prices.

## Limits

- This is one feature, one model, and three runs. Treat the percentages as rough.
- The files written with beautifact were about 14% shorter than the plain ones, hints included. This may explain part of the cheaper edits.
- It compares cost, not the quality of the text or the pages.
- The `default` theme was not measured.

## Every run

| Step | Way | Run | Cost | New tokens read | Cached tokens read | Thinking tokens | Tokens written, without thinking | Time |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Write | Plain Markdown | 1 | $0.185 | 17,692 | 38,093 | 3,363 | 7,653 | 70 s |
| Write | Plain Markdown | 2 | $0.192 | 18,107 | 64,200 | 3,678 | 7,635 | 72 s |
| Write | Plain Markdown | 3 | $0.213 | 19,686 | 64,977 | 4,581 | 8,166 | 82 s |
| Write | With beautifact | 1 | $0.301 | 37,987 | 161,519 | 3,541 | 9,762 | 82 s |
| Write | With beautifact | 2 | $0.344 | 43,580 | 172,920 | 5,239 | 9,999 | 95 s |
| Write | With beautifact | 3 | $0.291 | 36,456 | 153,402 | 3,741 | 9,217 | 81 s |
| Write | Hand-coded HTML | 1 | $0.425 | 35,048 | 64,864 | 4,607 | 23,253 | 150 s |
| Write | Hand-coded HTML | 2 | $0.435 | 35,609 | 109,101 | 5,357 | 22,786 | 155 s |
| Write | Hand-coded HTML | 3 | $0.412 | 33,957 | 108,662 | 3,622 | 22,942 | 144 s |
| Edit | Plain Markdown | 1 | $0.122 | 17,601 | 61,549 | 556 | 3,982 | 25 s |
| Edit | Plain Markdown | 2 | $0.132 | 17,584 | 89,159 | 784 | 4,444 | 30 s |
| Edit | Plain Markdown | 3 | $0.117 | 17,310 | 61,635 | 511 | 3,670 | 24 s |
| Edit | With beautifact | 1 | $0.112 | 17,401 | 91,022 | 479 | 2,891 | 21 s |
| Edit | With beautifact | 2 | $0.125 | 18,432 | 92,003 | 514 | 3,668 | 25 s |
| Edit | With beautifact | 3 | $0.120 | 18,144 | 63,412 | 662 | 3,434 | 24 s |
| Edit | Hand-coded HTML | 1 | $0.243 | 38,228 | 126,479 | 498 | 7,257 | 40 s |
| Edit | Hand-coded HTML | 2 | $0.233 | 36,993 | 124,440 | 548 | 6,677 | 38 s |
| Edit | Hand-coded HTML | 3 | $0.240 | 38,570 | 124,988 | 666 | 6,706 | 39 s |

## The prompts

Every writing session got these facts and this task:

```text
Feature: a waitlist for sold-out events in a ticket app (TypeScript, React, PostgreSQL, a job queue).
Facts already decided with the user:
- When an event is sold out, a signed-in fan with a verified email can join its waitlist for 1 to 4 tickets, once per event, and sees their place, such as #14. They can leave it.
- A refund or failed payment returns tickets. The system offers them to the first entry they can satisfy. A group that needs more tickets is skipped and keeps its place.
- The offer is emailed within 5 seconds for 95% of offers and holds the tickets for 20 minutes at the original price. If it expires or is declined, the next entry gets it.
- Only the fan it was made to can accept an offer. Anyone else gets a 404. An expired or declined offer gives a 410.
- The line is kept in PostgreSQL with FOR UPDATE SKIP LOCKED. Redis and a message queue were rejected: they cannot hold a ticket in the same transaction, and Redis can lose the line on a restart.
- Offers expire through a job every 10 seconds, and checkout also checks the time.
- Later: push notifications, choosing a seating area. Never: paid priority, resale. The old "Notify me" newsletter link is removed.
- Target: 90% of returned tickets are sold again.
- Three slices: join, offer, accept. Rollout: staff events, then three small venues, then every event.
- Risks: double offers, bots, offer email in spam.

Write the planning files for this feature in specs/waitlist/: proposal.md (why, scope, targets, risks), spec.md (requirements with Given/When/Then scenarios, including failures), design.md (decisions with rejected options, one sequence diagram and one state diagram in Mermaid, the accept endpoint, files touched), and tasks.md (a checklist per slice, and the rollout). Write for a reviewer who must approve them. Keep each file under about 120 lines. Do not ask questions.
```

The hand-coded HTML sessions also got:

```text
For every .md file, also write a self-contained styled .html page beside it with the same content, for the reviewer to read in a browser: dark theme, side navigation, cards for requirements, colored labels, progress bars for tasks, and rendered Mermaid diagrams from a CDN.
```

Every editing session got:

```text
The user changed one decision: an offer now lasts 30 minutes, not 20, and a fan can wait for at most 6 tickets, not 4. Read the files in specs/waitlist/ and update every place this affects. Also mark the first task of the first slice as done. Do not ask questions.
```

The hand-coded HTML sessions also got:

```text
Keep each .html page in step with its .md file.
```
