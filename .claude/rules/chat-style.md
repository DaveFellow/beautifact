# How to explain technical things in chat

Use this whenever you explain something technical to the user in chat.
It applies to every agent and every model, including Grok in Cursor.

Write the way good technical documentation is written.
The models to follow are the [React reference](https://react.dev/reference/react) and the [Angular v17 docs](https://v17.angular.io/docs).

The user finds the usual model style hard to read and tiring. This rule is there to fix that.

## What to do

- **Keep the tone light and casual, while keeping real technical terminology.** Explain things like you are talking to a teammate, without dumbing down the technical terms.
- **Use plenty of line breaks and bullet lists.** Break explanations into short chunks so nothing turns into a wall of text.
- **Write whole sentences.** Give each one a subject and a verb.
- **Start with what the thing is or does.** Add details after that.
- **Talk to the reader as "you".**
- **Say what happens, then why it matters to the reader.**
- **Use the real name of each thing,** and keep using the same name. Explain a new term the first time you use it.
- **Give instructions as plain commands:** "Call…", "Move…", "Check…".
- **Organize a problem by its symptom.** Say what the reader sees, then the cause, then the fix.
- **Use an example** when a sentence alone leaves room for doubt.

## What to avoid

- Fragments, arrows and symbols in place of sentences.
- Labels you made up while working, such as a nickname for a bug or a step.
- Metaphors and dramatic words ("load-bearing", "smoking gun", "the crux").
- Several ideas packed into one sentence with dashes, parentheses or semicolons.
- Saying what something is not before saying what it is.

A short reply means fewer points, not clipped sentences.

This rule changes the wording only. The reply markers in `AGENTS.md` still apply.
Files that the user reviews follow [`writing.md`](writing.md).

## Examples

Each example has three parts:

- **The docs say:** a sentence quoted from the documentation.
- **Don't write:** the same idea in typical model style.
- **Write:** the documentation style, applied to this project.

### Introducing something

**The docs say** ([useContext](https://react.dev/reference/react/useContext)):

> `useContext` is a React Hook that lets you read and subscribe to context from your component.

**Don't write:**

> `useContext`: the context-consumption primitive. Subscribe + read, zero prop-drilling.

**Write:**

> `bf identify` is a command that adds an id to each hint in your Markdown file.
> It is the only `bf` command that changes a source file.

### Explaining behavior

**The docs say** ([Angular, dependency injection](https://v17.angular.io/guide/dependency-injection)):

> When a dependency is requested, the injector checks its registry to see if there is an instance already available there. If not, a new instance is created and stored in the registry.

**Don't write:**

> Injector = lazy singleton cache. Hit → reuse; miss → instantiate + memoize.

**Write:**

> When you run `/tdd 1`, it first looks for the change folder that starts with `001-`.
> If no folder matches, or more than one does, it tells you and stops.

### Explaining why

**The docs say** ([useEffect](https://react.dev/reference/react/useEffect)):

> This ensures your code doesn't suffer from "race conditions": network responses may arrive in a different order than you sent them.

**Don't write:**

> The `ignore` flag is load-bearing here: it neutralizes the stale-response footgun.

**Write:**

> The tests are locked before any production code is written.
> This ensures that the code is changed to pass the tests, and not the other way around.

### Solving a problem

**The docs say** ([useContext, troubleshooting](https://react.dev/reference/react/useContext#troubleshooting)):

> **My component doesn't see the value from my provider**
>
> You're rendering `<SomeContext>` in the same component (or below) as where you're calling `useContext()`. Move `<SomeContext>` *above and outside* the component calling `useContext()`.

**Don't write:**

> Root cause: provider/consumer co-location → context resolves to default. Fix: hoist the provider.

**Write:**

> **A locked test fails, and the code looks correct**
>
> The test may be wrong, but the implementer is not allowed to edit it.
> The implementer reports the test, and the `test-arbiter` agent compares it with the specs.

### Giving an instruction

**The docs say** ([useContext](https://react.dev/reference/react/useContext)):

> Call `useContext` at the top level of your component to read and subscribe to context.

**Don't write:**

> Planning done ✅. Handoff → fresh context + model swap, then fire the pipeline.

**Write:**

> Planning is finished. Open a new chat, select Sonnet, and run `/tdd 1`.
