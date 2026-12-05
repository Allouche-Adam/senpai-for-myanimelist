# Decisions

## License: PolyForm Noncommercial + paid commercial license (2026-12-05)
- Chosen: PolyForm Noncommercial 1.0.0; selling it or using it in a product needs a paid license from the owner. Contributors agree (CONTRIBUTING.md) that their code can be licensed commercially too.
- Why: anyone may fork, fix and share it with credit, but nobody may sell it without paying the owner.
- Rejected: MIT (lets anyone sell it), GPL-3.0 (allows selling without paying, as long as the source is published), no license (blocks forks too).
- Affects: no longer "open source" by the official definition, so README and store text say "source available". Copies taken while the repo was MIT stay MIT.

## Name: Senpai for MyAnimeList (2026-12-05)
- Chosen: "Senpai for MyAnimeList"; repo `senpai-for-myanimelist`.
- Why: catchy, anime-flavored, and "MyAnimeList" in the name for store search.
- Rejected: MAL Better Recs (too narrow, the extension does much more), anything with Enhanced/Redesign/Plus (taken by existing extensions), Neko for MyAnimeList.
- Affects: manifest name, popup header, README, console tags, GitHub link; the Tally forms still say the old name.

## Mascot GIFs ship in the repo and the extension (2026-12-05)
- Chosen: `mascots/` (Rem, L, Bless) is committed and packaged; default stays `rem`.
- Why: owner's call; the default mascot works for anyone who installs it.
- Rejected: keeping them local only (the default would show nothing for others).
- Risk, accepted knowingly: these are other people's characters; a takedown or store rejection would mean replacing them.

## Uninstall survey, all questions optional (2026-12-05)
- Chosen: `background.js` registers a separate Tally form with `chrome.runtime.setUninstallURL`.
- Why: people leaving answer different questions than people giving feedback, and won't fill required fields.
- Rejected: reusing the feedback form.
- Affects: adds a background service worker; the planned welcome page will live in it too.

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
