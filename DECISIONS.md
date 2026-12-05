# Decisions

## Mascot GIFs stay out of the repository (2026-12-05)
- Chosen: `mascots/` is gitignored; the README tells people to pick None or add their own sticker.
- Why: Rem, L and Bless are other people's characters; the GIFs aren't ours to redistribute.
- Rejected: committing them.
- Affects: the default `mascot`/`pet` setting is `rem`, which shows nothing for someone who cloned the repo. Needs licensed or original mascots, or a `none` default, before the store release.

## Feedback through Tally, version in the link (2026-12-05)
- Chosen: a Tally form opened from the panel, with `?version=` added by popup.js.
- Why: no account needed for the user (GitHub issues need one), and the version tells which build a bug came from.
- Rejected: GitHub issues only, email.

## Light/dark by forcing MAL's own `dark-mode` class (2026-12)
- Chosen: early.js adds/removes `dark-mode` on `<html>` and keeps it there with a MutationObserver.
- Why: MAL ships its dark CSS on every page. Changing the account setting through MAL's form was rejected by MAL (400) and needed a slow background tab.
- Rejected: submitting MAL's settings form; writing our own dark theme.
- Affects: popup "Automatic" look reads `malDark`, recorded by early.js.

## Ads hidden only on anime/manga pages (2026-12)
- Chosen: the ad CSS applies only on `/anime/<id>` and `/manga/<id>` pages.
- Why: elsewhere (home, forum) MAL nests ads in boxes that also hold real content, so the selector would hide those.

## Hover previews only on text title links (2026-12)
- Chosen: skip links that contain a picture; take the cover only from a picture linking to the same title.
- Why: hovering covers was noisy, and "nearest picture" picked the wrong cover.

## Zoom by CSS `zoom` on `#myanimelist`, only when it fits (2026-12)
- Chosen: a media query so the zoomed 1060px column never causes sideways scrolling.
- Rejected: browser zoom (per-site, also scales MAL's header and ads).

## Plain JavaScript, no build step (2026-12)
- Chosen: plain MV3 content scripts.
- Why: the slow part is MAL's network, not our code; Rust/WASM would add a build for no visible gain.
