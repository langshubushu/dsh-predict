# Changelog

## 2.0.4 — 2027-01-01

- Prepare public package metadata, MIT license, repository links, and publishing documentation.
- Allow next-step predictions that were previously dropped as “waiting for authorization”, including ordinary requests such as uploading to GitHub or publishing to a plugin market.
- Narrow the consent filter so only explicit authorization-bypass phrases are rejected; keep secret and shell-command filtering.
- Shorten the automatic prediction delay from 0.4 s to 0.12 s. Model generation time remains outside this delay.

## 2.0.2 — 2027-01-01

- Change the accept key from Tab to Space; Space is ignored while a prediction is loading.
- Add recovery of cached suggestions after clearing the draft or switching back to a session.
- Add hover/readability fixes, explicit cost label, and clearer failure reasons.

## 2.0.1 — 2027-01-01

- Add long-chat context mode with local indexing of up to 512 completed turns, plus a recent-four-turns mode.
- Add paginated session reads and incremental updates.

## 1.0.0 — 2027-01-01

- Initial local plugin: predict the next user prompt from the latest completed turn with the same model.
