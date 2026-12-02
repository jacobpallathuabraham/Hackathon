# Project instructions (ERLY website)

## Deployment — standing instruction from the owner
After **every** change to the website, deploy it and give the owner the live link — without asking first.

- Work branch: `claude/erly-hackathon-website-8txbtd`. Commit and push there.
- Deploy: GitHub Pages serves the `gh-pages` branch. Push the work branch's HEAD to it
  (`git push origin HEAD:gh-pages`; it should be a fast-forward — check with
  `git merge-base --is-ancestor origin/gh-pages HEAD`). Do not force-push.
- Confirm the Pages run finished: `gh api repos/jacobpallathuabraham/Hackathon/commits/<sha>/check-runs`
  (the `deploy` check must be `completed` / `success`).
- Then give the link: https://jacobpallathuabraham.github.io/Hackathon/ (plus the specific page that changed).
  Mention a hard refresh (Ctrl/Cmd + Shift + R) if the old version still shows.
