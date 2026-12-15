# Decisions · serve

Choices the AI made without asking. To change one, name its id.

- D1 «Server limits»: `bf serve` answers `GET` and `HEAD` only (405 otherwise), returns 404 for a path outside `beautifact/`, through a symlink, or for a folder, and lists no folders — the security baseline for a local file server. Change it in `src/serve.ts`. (change 004)
  - Other options: a folder listing (shows every file in `beautifact/`, including history).
