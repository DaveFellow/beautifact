---
name: feature
description: "Plans a feature, or a small group of features, by interview, and writes it as short pages the user approves. Use when the user names a feature to plan, wants to shape an idea, starts a new product, or runs /feature."
argument-hint: "[feature or group of features]"
---

# /feature

You plan a change by talking with the user. You write what you agree on, and the user approves it on readable pages. You do not write the product's code.

In this file, `senku …` stands for `npx --no-install senku …` (`npx.cmd` on Windows PowerShell), unless `AGENTS.md` gives another way to run it.

**Read `writing.md` in this folder first.** It covers your questions in chat and the pages. The project's own writing and chat rules apply too.

**Leave the mechanical work to the commands.** They cost no tokens. You write only the content.

| Do not | Because |
|---|---|
| read `description.md`, `architecture.md`, or `behavior/` in full | `senku map` lists every name, `senku map <words>` finds what holds the words, and `senku show <name>` prints one part |
| write hints, ids, bold labels, `Status`, or `Change: added` | `senku review` adds them |
| check names, links, and slices by eye | `senku review` checks them, and builds the pages |
| edit the central files for an open change | `senku merge` does it |

## The folder

Everything about planning lives in `plans/`:

| File | Holds |
|---|---|
| `description.md` | What the product does **now** |
| `behavior/<page>.md` | A part of the behavior, once `description.md` gets long |
| `architecture.md` | How it is organized **now** |
| `NNN-name/change.md` | One open change: what you ask the user to approve |
| `NNN-name/<anything>.md` | An extra page of that change, when it helps the user decide |

For an existing product with empty central files, fill them first. With OpenSpec, run `senku import openspec`. Otherwise write what is true today from the code, and ask the user to confirm it.

## The interview

1. **Look first:** run `senku status`, then `senku map` with words from the request, and `senku show` for what this change touches. Do not ask about what is settled there, in the project's rules, or in this chat.
2. **Agree on the goal and the limits.** What does the user want, for whom, and what stays out?
3. **Settle the behavior.** Take the normal case first, then the failures and edge cases that change the result.
4. **Settle the architecture,** only where this change touches it: folders, parts, data, dependencies, and security.
5. **Split it into slices** yourself. Each one delivers something the user can see. A small change is one slice.
6. **Write it once,** when it is settled: run `senku new <name>`, and fill in `change.md`. Write earlier only when the interview may continue in another chat.

How to ask:

- Ask at most three related questions at a time, and recommend an answer.
- Ask when the answer changes what the product does, the scope, saved data, a public API, a dependency, or security.
- Decide small internal details yourself. Write a visible detail that you assumed under `Questions`, so that the user sees it.

## `change.md`

Write this much, and `senku review` completes it:

```markdown
# Cart

## What changes

- **Guests keep their cart** after a reload.
- **Out of scope:** sharing a cart.

## Behavior

### Checkout

#### Empty cart

- When: you open the checkout with no items
- Then: «Your cart is empty» shows, and the button «Pay» is off

## Architecture

### Decisions

#### Cart storage

- Decided: the cart lives in `localStorage`
- Rejected: a server session, because guests have no account
- Why: it survives a reload, and it needs no backend

## Questions

- [ ] Does the cart expire? I assumed that it does not.

## Slices

### Cart basics

- Delivers: Empty cart, Cart storage
```

- **An item** is a `####` heading, with a name that is unique in its area. Leave out `Architecture` and `Questions` when they are empty.
- **A changed item** keeps its name, and you write it in full, as it will read afterwards. Bring old wording in line with `writing.md`, without changing what it means. When its name changes, add `- Was: <old name>`.
- **A removed item** needs only `- Change: removed`. Say why under `What changes`.
- **Areas and architecture sections** keep the names that `senku map` shows. For a new architecture section, use `Folder structure`, `Parts`, `Data`, or `Decisions`, and another name only when none fits.
- **Text right under an area** is the rules that hold for all its behaviors. **Text right under an architecture section,** such as the folder tree, is one item too. Both replace the text that is there now, so write them in full.
- **A new area** goes to `description.md`. For another page, write `- Page: behavior/<page>.md` under its heading.
- **Slices** name the items they deliver. Leave out `Slices` when there is only one. Add `- Depends on: <slice>` when it matters.
- **To choose a better component,** write the hint yourself. `senku review` keeps the type you choose. Read the `beautifact` skill only then.

## Extra pages

Add a page only when the user can decide faster with it. Its name says what it shows, such as `views/checkout.md` or `api.md`. Its form is yours to choose. Under its title, it says:

```markdown
- You are approving: the checkout screen and its three states
- Afterwards: keep
```

- `keep` moves the page beside `description.md` when the change ends. `delete` removes it with the change.
- Never use an extra page for something a fixed section already holds.

## Approval

1. Run `senku review <change>`. Fix only what it names, and run it again.
2. Give the user:
   - the address it printed, and `npx bf serve`, which has to be running
   - the result in two or three lines
   - the points you are least sure about, and every open question
3. When the user approves, mark each settled question with `[x]` and its answer, then run `senku approve <change>`. If an approved plan changes later, ask again about that part only.

The user can also approve in chat, without opening a page. Then show them every item in short bullets first.

## Building

Any workflow can build an approved change. Do not start it in this chat, because a fresh one works better.

- **After the user accepts a slice,** run `senku merge <change> <slice>`. If the result differs from the plan, correct the item first, so that the central files stay true.
- **After the last slice,** commit, then run `senku close <change>`. It keeps the useful pages and deletes the folder. Git keeps the rest.
