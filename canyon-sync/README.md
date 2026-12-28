# Canyon County sheriff-sale sync

Daily import of Canyon County (Idaho) **Notices of Sheriff's Sale** into FOREAI as unpublished draft listings.
Separate feature folder, same pattern as `../pioneer-sync`.

- **Source:** the county's public WordPress media feed (`/wp-json/wp/v2/media`). Notice PDFs are named `...NOSS...`. `robots.txt` only blocks `/wp-admin/`.
- **Reads from each PDF:** sheriff case no., court case no., sale date/time/place, property address and legal description, plaintiff, defendants, court.
- **Creates:** a draft (`sheriff_sale`, 6-month redemption) with the notice PDF attached. Plaintiff is public, defendants are not. A person publishes it from the admin Drafts section.
- **Skips:** notices already imported (matched by sheriff case number), sales whose date has passed, and notices it can't read fully (never guessed).
- **Run:** `node src/cli-fetch.js` (read only), `node src/sync.js --dry-run`, `node src/sync.js`.
- **Schedule:** Windows task "FOREAI Canyon sync", daily 19:50, runs `run-daily.cmd`; results in `state/sync.log`. Needs `npx nest build` in `../backend` first.
- **Limits:** the county posts few notices (one in the last three months at the time of writing); changes to an existing notice (postponement, cancellation) are not tracked yet.
