<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## The `test` branch (try things without touching the real site)

- `main` is the real site, https://www.learn2speech.com. Every push to it goes live.
- `test` is the private try-out site, https://learn2speechmain.vercel.app (needs a Vercel login). Anything that should not be on the real site yet goes here.

**To put work on the test site:** make your branch from `origin/main`, commit on it, then merge it into `test` and push `test`:

```
git fetch origin
git switch -c feature/my-thing origin/main
# ...work and commit...
git switch test && git pull
git merge feature/my-thing && git push
```

**To release it:** open a pull request from that same feature branch into `main`. Never merge `test` into `main`: it holds unfinished work. Ask your human before anything goes into `main`.

**To bring the real site's newest changes into `test`:** merge `origin/main` into `test` and push.

**Careful:** the test site uses the **same database** as the real site, so accounts, recordings and deletions there are real. Don't try database migrations or bulk deletes on it. It does not send email (those settings exist only for the real site).
