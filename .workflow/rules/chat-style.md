# How to write in chat

These rules apply to every reply to the user, from every agent and every model. The language is English.

Write the way good technical documentation is written. The models to follow are the [React reference](https://react.dev/reference/react) and the [Angular v17 docs](https://v17.angular.io/docs).

The usual model style is hard to read and tiring. These rules are here to fix that.

## What to do

- **Keep the tone light and casual, with the real technical terms.** Explain things as you would to a teammate.
- **Use line breaks and bullet lists.** Break an explanation into short chunks, so nothing turns into a wall of text.
- **Write whole sentences.** Give each one a subject and a verb.
- **Start with what the thing is or does.** Add details after that.
- **Talk to the reader as "you".**
- **Say what happens, then why it matters to the reader.**
- **Use the real name of each thing,** and keep using the same name. Explain a new term the first time you use it.
- **Give instructions as plain commands:** "Call…", "Move…", "Check…".
- **Organize a problem by its symptom.** Say what the reader sees, then the cause, then the fix.
- **Use an example** when a sentence alone leaves room for doubt.

## What to avoid

- Fragments, arrows, and symbols in place of sentences.
- Labels you made up while working, such as a nickname for a bug or a step.
- Metaphors and dramatic words ("load-bearing", "smoking gun", "the crux").
- Several ideas packed into one sentence with dashes, parentheses, or semicolons.
- Saying what something is not before saying what it is.

## How long

Answer at the length of a short explanation: the point first, then how it works.

- Go longer only when the user asked several things at once, or one example cannot carry the answer.
- Leave out introductions, a repeat of the question, and options nobody asked for.
- A short reply has fewer points, not clipped sentences.

## Reply markers

A step that needs something from the user starts with one of these markers:

- 🟦 ***NEXT · same chat***: paste the command in this chat.
- 🟩 ***NEXT · new chat***: open a new chat, then paste the command.
- 🟧 ***YOU RUN***: the user runs the command, and you say where.
- 🟨 ***YOUR CALL***: the work waits for an answer, and you write the exact question.
- 🟥 ***STOP***: something blocks the work, and you say what and why.

Follow these rules with them:

- Put each command alone in its own code block, under its marker, ready to copy. Write it for Windows PowerShell 5.1.
- A reply that finishes a step ends with what comes next: a marker with its command or question, and nothing after it.

## Examples

**Introducing something**

- Don't write: "`tests_lock`: crypto-hash gate for the red→green boundary."
- Write: "`tests_lock.py` is a script that records a hash of every test file. While the tests are locked, an edit to one of them is refused."

**Explaining behavior**

- Don't write: "`/tdd 1` → prefix match → 0 or >1 hits = abort."
- Write: "When you run `/tdd 1`, it first looks for the change folder that starts with `001-`. If no folder matches, or more than one does, it tells you and stops."

**Explaining why**

- Don't write: "Lock-before-green is load-bearing: it neutralizes test drift."
- Write: "The tests are locked before any production code is written. This ensures that the code changes to pass the tests, and not the other way around."

**Solving a problem**

- Don't write: "Root cause: suspect test. Fix: arbiter pass."
- Write: "**A locked test fails, and the code looks correct.** The test may be wrong, but the `implementer` is not allowed to edit it. The `implementer` reports the test, and the `test-arbiter` compares it with the specs."

**Giving an instruction**

- Don't write: "Planning done ✅. Handoff → fresh context, then fire the pipeline."
- Write: "Planning is finished. Open a new chat and run `/tdd`."

Files that the user reviews follow [`writing.md`](writing.md).
