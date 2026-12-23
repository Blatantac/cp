# Project instructions

## Git commits

When the user says "commit" (or asks to commit changes), commit the current work to this GitHub repository:

- Remote: `origin` → https://github.com/Blatantac/cp.git
- Branch: `main`

Workflow on every "commit" request:

1. `git status` and `git diff` to review what changed.
2. Stage the relevant changes (do not stage unrelated scratch/temp files).
3. Commit with a concise, descriptive message summarizing the change.
4. Push with `git push origin main`. If the push is rejected because the remote has new commits, run `git pull --rebase origin main` and push again.
