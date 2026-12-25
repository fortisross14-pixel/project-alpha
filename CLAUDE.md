# Working on this repository

This repository is public, so the game (`game.enc`) and its source (`vault/source.enc`) are encrypted with the owner's password.

- Ask the owner for the password. Never write it, or any readable game content, into a commit, commit message, issue or file in this repository.
- `ALPHA_PASS='…' node tools/vault.mjs unlock` restores `src/` (ignored by git). Read `src/NOTES.md` first: it holds the design and content rules.
- `ALPHA_PASS='…' node tools/vault.mjs build` encrypts `src/` again. Commit `game.enc` and `vault/source.enc` together.
- Every push to `main` publishes `index.html` and `game.enc` to GitHub Pages (`.github/workflows/pages.yml`). Keep commit messages neutral.
