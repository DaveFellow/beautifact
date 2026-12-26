# Token and cost comparison

This page compares what an AI agent spends to write and edit planning files in four ways. It was measured on 2026-12-25.

- **Plain Markdown:** the agent writes Markdown only. You get no HTML pages.
- **With beautifact:** the agent writes Markdown with hints, and `bf` builds the pages without using tokens.
- **HTML from scratch:** the agent writes HTML pages only. You get no Markdown files.
- **Markdown + HTML:** the agent writes the Markdown, and also writes and updates an HTML page for each file.

In the last two, the agent was asked for the same features that a beautifact page has.

## Result

This is the average for one feature: about 7,000 words in four files, written once and edited three times.

| | Plain Markdown | With beautifact | HTML from scratch | Markdown + HTML |
| --- | --- | --- | --- | --- |
| Write 4 files | $0.35 | $0.52 | $0.57 | $0.79 |
| One edit | $0.23 | $0.25 | $0.30 | $0.45 |
| **One feature** | **$1.05** | **$1.26** | **$1.46** | **$2.14** |
| **Agent time** | **4 min 55 s** | **5 min 26 s** | **6 min 10 s** | **9 min 9 s** |

Lowest and highest run: Plain Markdown $1.00 to $1.12, With beautifact $1.19 to $1.35, HTML from scratch $1.36 to $1.56, Markdown + HTML $2.07 to $2.18.

| beautifact compared with | Cost | Agent time |
| --- | --- | --- |
| Markdown + HTML | **41% less** | 41% less |
| HTML from scratch | **14% less** | 12% less |
| Plain Markdown | **20% more** | 11% more |

## Reasons to use beautifact

- **Your framework keeps its Markdown.** [OpenSpec](https://github.com/Fission-AI/OpenSpec), [Spec Kit](https://github.github.io/spec-kit/), and [Kiro](https://kiro.dev/docs/specs/) work on files such as `proposal.md` and `tasks.md`, so HTML pages have to come on top of them.
- **Pages add little to the cost.** They add $0.21 per feature with beautifact, and $1.09 when the agent also writes the HTML.
- **Edits stay cheap.** An edit costs 6% more than in plain Markdown. It costs 28% more with HTML from scratch, and 94% more with Markdown + HTML.
- **You get a page that is easier to take in.** An engineer on Anthropic's Claude Code team [prefers HTML over Markdown](https://claude.dev/blog/using-claude-code-the-unreasonable-effectiveness-of-html/) for this reason, and says that Markdown often uses fewer tokens.

Use something else when:

- **Nobody reads the files as pages:** plain Markdown is the cheapest.
- **You want a one-off page with its own design or controls,** and no Markdown to maintain: let the agent write the HTML.

## Each way against the others

| Cost of one feature | Against plain Markdown | Against beautifact | Against HTML from scratch | Against Markdown + HTML |
| --- | --- | --- | --- | --- |
| Plain Markdown | – | 17% less | 28% less | 51% less |
| With beautifact | 20% more | – | 14% less | 41% less |
| HTML from scratch | 39% more | 16% more | – | 32% less |
| Markdown + HTML | 104% more | 70% more | 46% more | – |

| Agent time for one feature | Against plain Markdown | Against beautifact | Against HTML from scratch | Against Markdown + HTML |
| --- | --- | --- | --- | --- |
| Plain Markdown | – | 10% less | 20% less | 46% less |
| With beautifact | 11% more | – | 12% less | 41% less |
| HTML from scratch | 25% more | 13% more | – | 33% less |
| Markdown + HTML | 86% more | 68% more | 49% more | – |

## How edits change the result

This is the total cost so far, compared with plain Markdown:

| After | With beautifact | HTML from scratch | Markdown + HTML |
| --- | --- | --- | --- |
| The first write | 48% more | 62% more | 124% more |
| 1 edit | 36% more | 53% more | 117% more |
| 2 edits | 23% more | 42% more | 101% more |
| 3 edits | 20% more | 39% more | 104% more |

- beautifact costs the most extra in the first write, because the agent reads the guides to the hints. Each edit then makes up for part of it.
- Markdown + HTML stays at about double, because the agent updates two files in every edit.

## Where the tokens go

These are the average tokens for one feature. The cost includes all of them.

| | Plain Markdown | With beautifact | HTML from scratch | Markdown + HTML |
| --- | --- | --- | --- | --- |
| New tokens read | 129,501 | 163,535 | 191,246 | 268,130 |
| Cached tokens read | 349,267 | 505,748 | 389,070 | 575,481 |
| Reasoning tokens | 12,262 | 14,066 | 12,962 | 18,316 |
| Tokens written, without reasoning | 37,442 | 41,477 | 53,035 | 82,739 |
| Tokens written in the first write | 16,193 | 21,182 | 31,849 | 43,706 |

In the first write, the agent wrote 2.0x the tokens of plain Markdown with HTML from scratch, and 2.7x with Markdown + HTML. The cost grows less than that, because every way also pays for reading and reasoning.

## What other people report

| Source | HTML compared with Markdown |
| --- | --- |
| [Pasquale Pillitteri](https://pasqualepillitteri.it/en/news/2243/html-vs-markdown-claude-code-thariq-anthropic) (measured) | 2.4x to 4.8x the tokens |
| [Beginners in AI](https://beginnersinai.org/claude-code-html-beats-markdown/) (estimate) | 1.5x to 3x the tokens |
| [explainx.ai](https://explainx.ai/blog/unreasonable-effectiveness-html-claude-code-thariq-2026) (estimate) | 2x to 4x the tokens |
| [htmd](https://github.com/xyzbuilds/htmd) (estimate) | 2.5x the tokens |
| [Mixture of Experts](https://dev.to/mixture-of-experts/how-to-align-coding-agents-with-your-plans-better-than-markdown-without-burning-tokens-27ai) (estimate) | 4x to 6x the tokens |
| [The AI Architects](https://theaiarchitects.com/blog/markdown-vs-html-claude-code) (estimate) | 4x to 8x the token cost |
| Our test, first write | 2.0x the tokens |

## Shorter specs

We also measured shorter files, about 2,600 words per feature, with five runs per way. Markdown + HTML was not part of this test.

| | Plain Markdown | With beautifact | HTML from scratch |
| --- | --- | --- | --- |
| Write 4 files | $0.19 | $0.31 | $0.29 |
| One edit | $0.15 | $0.16 | $0.19 |
| **One feature** | **$0.64** | **$0.79** | **$0.87** |
| Agent time | 3 min 5 s | 3 min 21 s | 3 min 49 s |
| Cost of each run | $0.69, $0.66, $0.65, $0.60, $0.61 | $0.75, $0.87, $0.82, $0.74, $0.80 | $0.85, $0.85, $0.91, $0.86, $0.90 |

Here beautifact costs 9% less than HTML from scratch, and 24% more than plain Markdown. The HTML pages had fewer features than in the main test.

## How it was measured

- **Model:** Claude Sonnet 5.6 at medium effort, in Claude Code 2.1.353.
- **Runs:** three per way. Each run has one session that writes and three that edit, each one a fresh session, so there are 48 sessions.
- **Content:** every way got the same facts, the same target in words that the reader sees, and the same three changes. HTML code came on top of the words.
- **Tools:** reading, writing, editing, searching, and skills. The agent had no terminal and no web access.
- **beautifact setup:** the `webawesome` theme in auto mode, with no example files in the project.
- **Numbers:** Claude Code reported the tokens and the cost of each session. The cost uses Claude's list prices, and includes reading and reasoning.

## Limits

- This is one feature, one model, and three runs. Treat the percentages as rough.
- **Simpler pages cost less.** When the agent could choose a simple design, HTML from scratch cost $1.29 per feature, about the same as beautifact, and Markdown + HTML cost $1.89. Those runs are not in the tables.
- The Markdown + HTML runs happened after the others, so compare their times with care.
- In one of the three Markdown + HTML runs, the agent pasted the Markdown into each page and let a script display it. Pages with every tag written by hand may cost more.
- One round reached a usage limit and stopped early. It was discarded for every way and run again.
- It compares cost, not the quality of the text or the pages.
- The `default` theme was not measured.

## Every run

| Step | Way | Run | Cost | New tokens read | Cached tokens read | Reasoning tokens | Tokens written, without reasoning | Time |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Write | Plain Markdown | 1 | $0.367 | 30,621 | 75,768 | 7,363 | 16,375 | 147 s |
| Write | Plain Markdown | 2 | $0.362 | 30,252 | 108,862 | 6,300 | 16,756 | 144 s |
| Write | Plain Markdown | 3 | $0.329 | 27,891 | 73,477 | 5,515 | 15,449 | 134 s |
| Write | With beautifact | 1 | $0.496 | 51,939 | 199,290 | 7,287 | 19,575 | 163 s |
| Write | With beautifact | 2 | $0.499 | 51,649 | 140,504 | 7,632 | 20,175 | 166 s |
| Write | With beautifact | 3 | $0.574 | 56,525 | 261,260 | 8,374 | 23,797 | 194 s |
| Write | HTML from scratch | 1 | $0.601 | 47,465 | 92,773 | 5,879 | 34,352 | 219 s |
| Write | HTML from scratch | 2 | $0.505 | 40,504 | 86,684 | 6,005 | 27,420 | 191 s |
| Write | HTML from scratch | 3 | $0.609 | 48,140 | 91,258 | 7,008 | 33,774 | 224 s |
| Write | Markdown + HTML | 1 | $0.739 | 58,822 | 96,911 | 7,371 | 42,052 | 265 s |
| Write | Markdown + HTML | 2 | $0.770 | 60,241 | 109,507 | 7,650 | 44,175 | 287 s |
| Write | Markdown + HTML | 3 | $0.865 | 66,335 | 329,380 | 11,796 | 44,890 | 319 s |
| Edit 1 | Plain Markdown | 1 | $0.214 | 31,910 | 145,734 | 1,015 | 6,215 | 41 s |
| Edit 1 | Plain Markdown | 2 | $0.182 | 28,720 | 108,994 | 877 | 4,730 | 31 s |
| Edit 1 | Plain Markdown | 3 | $0.171 | 27,156 | 107,195 | 756 | 4,406 | 29 s |
| Edit 1 | With beautifact | 1 | $0.203 | 32,329 | 119,079 | 666 | 5,547 | 34 s |
| Edit 1 | With beautifact | 2 | $0.215 | 34,050 | 121,727 | 1,006 | 5,696 | 37 s |
| Edit 1 | With beautifact | 3 | $0.218 | 37,469 | 117,371 | 679 | 4,980 | 32 s |
| Edit 1 | HTML from scratch | 1 | $0.285 | 48,763 | 147,544 | 1,041 | 6,518 | 42 s |
| Edit 1 | HTML from scratch | 2 | $0.222 | 39,170 | 81,842 | 1,430 | 4,307 | 33 s |
| Edit 1 | HTML from scratch | 3 | $0.271 | 47,824 | 87,067 | 945 | 6,177 | 40 s |
| Edit 1 | Markdown + HTML | 1 | $0.367 | 61,202 | 95,501 | 1,425 | 9,861 | 59 s |
| Edit 1 | Markdown + HTML | 2 | $0.391 | 64,953 | 174,927 | 2,232 | 9,169 | 62 s |
| Edit 1 | Markdown + HTML | 3 | $0.393 | 65,240 | 175,002 | 1,695 | 9,770 | 61 s |
| Edit 2 | Plain Markdown | 1 | $0.288 | 39,813 | 71,301 | 2,820 | 9,314 | 67 s |
| Edit 2 | Plain Markdown | 2 | $0.225 | 33,118 | 70,722 | 2,749 | 5,777 | 51 s |
| Edit 2 | Plain Markdown | 3 | $0.293 | 38,800 | 70,220 | 3,297 | 9,779 | 73 s |
| Edit 2 | With beautifact | 1 | $0.257 | 37,626 | 121,860 | 2,981 | 6,461 | 56 s |
| Edit 2 | With beautifact | 2 | $0.249 | 36,562 | 77,689 | 2,499 | 7,001 | 54 s |
| Edit 2 | With beautifact | 3 | $0.289 | 40,977 | 123,957 | 3,245 | 8,044 | 67 s |
| Edit 2 | HTML from scratch | 1 | $0.324 | 53,543 | 88,517 | 3,274 | 6,849 | 59 s |
| Edit 2 | HTML from scratch | 2 | $0.341 | 51,525 | 81,901 | 3,475 | 9,168 | 72 s |
| Edit 2 | HTML from scratch | 3 | $0.285 | 48,657 | 87,106 | 2,526 | 5,616 | 49 s |
| Edit 2 | Markdown + HTML | 1 | $0.439 | 66,410 | 170,442 | 3,147 | 12,520 | 85 s |
| Edit 2 | Markdown + HTML | 2 | $0.494 | 72,520 | 177,928 | 4,248 | 14,413 | 102 s |
| Edit 2 | Markdown + HTML | 3 | $0.416 | 64,380 | 97,104 | 3,859 | 11,017 | 83 s |
| Edit 3 | Plain Markdown | 1 | $0.246 | 34,281 | 72,270 | 2,110 | 8,051 | 57 s |
| Edit 3 | Plain Markdown | 2 | $0.230 | 32,453 | 71,654 | 1,772 | 7,537 | 52 s |
| Edit 3 | Plain Markdown | 3 | $0.243 | 33,488 | 71,604 | 2,211 | 7,938 | 58 s |
| Edit 3 | With beautifact | 1 | $0.238 | 34,697 | 77,174 | 1,966 | 7,163 | 52 s |
| Edit 3 | With beautifact | 2 | $0.274 | 38,552 | 78,588 | 3,265 | 7,883 | 64 s |
| Edit 3 | With beautifact | 3 | $0.268 | 38,229 | 78,746 | 2,597 | 8,110 | 60 s |
| Edit 3 | HTML from scratch | 1 | $0.347 | 53,823 | 151,828 | 2,610 | 9,032 | 65 s |
| Edit 3 | HTML from scratch | 2 | $0.293 | 45,384 | 82,898 | 1,998 | 8,301 | 58 s |
| Edit 3 | HTML from scratch | 3 | $0.307 | 48,939 | 87,791 | 2,695 | 7,592 | 57 s |
| Edit 3 | Markdown + HTML | 1 | $0.528 | 74,152 | 97,447 | 4,198 | 17,953 | 116 s |
| Edit 3 | Markdown + HTML | 2 | $0.515 | 74,812 | 100,046 | 3,908 | 16,676 | 108 s |
| Edit 3 | Markdown + HTML | 3 | $0.503 | 75,323 | 102,249 | 3,419 | 15,720 | 100 s |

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

Write the planning files for this feature in specs/waitlist/: proposal.md (why, scope, targets, risks), spec.md (requirements with Given/When/Then scenarios, including failures), design.md (decisions with rejected options, one sequence diagram and one state diagram in Mermaid, the accept endpoint, files touched), and tasks.md (a checklist per slice, and the rollout). Write for a reviewer who must approve them. Aim for this much text that the reader sees, not counting markup: proposal about 1,000 words, spec about 2,500, design about 2,000, tasks about 1,000. Do not ask questions.
```

The HTML from scratch sessions got the same text with `.html` file names, and also:

```text
Each file is an HTML page for the reviewer to read in a browser, with the Mermaid diagrams rendered. Write only the .html pages, and no Markdown files. You may load any CSS or component library from a CDN. Each page has: a dark and a light theme with a switch, side navigation with the sections of the page, a layout that works on a phone, cards for requirements with their scenarios in Given/When/Then rows, colored labels for priority and status, sections that fold with a button that collapses all, in-scope and out-of-scope lists side by side, targets as large numbers, decision and risk cards, task checklists with progress bars, and diagrams that open full screen with zoom.
```

The Markdown + HTML sessions got the first text, and also:

```text
For every .md file, also write an .html page beside it with the same content, for the reviewer to read in a browser, with the Mermaid diagrams rendered. You may load any CSS or component library from a CDN. Each page has: a dark and a light theme with a switch, side navigation with the sections of the page, a layout that works on a phone, cards for requirements with their scenarios in Given/When/Then rows, colored labels for priority and status, sections that fold with a button that collapses all, in-scope and out-of-scope lists side by side, targets as large numbers, decision and risk cards, task checklists with progress bars, and diagrams that open full screen with zoom.
```

The three editing sessions got one of these each, in this order:

```text
The user changed one decision: an offer now lasts 30 minutes, not 20, and a fan can wait for at most 6 tickets, not 4. Read the files in specs/waitlist/ and update every place this affects. Also mark the first task of the first slice as done. Do not ask questions.
```

```text
The user changed one decision: a fan who declines an offer goes back to the end of the line, instead of leaving the waitlist. An expired offer still removes them. Read the files in specs/waitlist/ and update every place this affects. Also mark the second task of the first slice as done. Do not ask questions.
```

```text
The user added one requirement: a fan gets a reminder email 10 minutes before their offer expires. Read the files in specs/waitlist/, add the requirement with its scenarios, the design for it, and a task in the offer slice, and update every other place this affects. Also mark every task of the first slice as done. Do not ask questions.
```

In every edit, the Markdown + HTML sessions also got:

```text
Keep each .html page in step with its .md file.
```
