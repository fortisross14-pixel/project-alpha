# Working on this repository

This repository is public, so the game (`game.enc`, `models.enc`) and its source (`vault/source.enc`) are encrypted with the owner's password.

- Ask the owner for the password. Never write it, or any readable game content, into a commit, commit message, issue or file in this repository.
- `ALPHA_PASS='…' node tools/vault.mjs unlock` restores `src/` (ignored by git). Read `src/NOTES.md` first: it holds the design and content rules.
- `ALPHA_PASS='…' node tools/vault.mjs build` encrypts `src/` again. Commit `game.enc`, `models.enc` and `vault/source.enc` together.
- Building needs two tools that are not committed: `npm i --no-save three@0.188.0 esbuild@0.28.2`.
- Every push to `main` publishes `index.html`, `game.enc` and `models.enc` to GitHub Pages (`.github/workflows/pages.yml`). Keep commit messages neutral.
