# Changelog

## 1.0.0 (2026-12-05), first public version
- README: Chrome Web Store badge and link.
- License: PolyForm Noncommercial 1.0.0 (was MIT): free for non-commercial use, selling needs a paid license. Added CONTRIBUTING.md.
- Renamed from "MAL Better Recs" (working name) to "Senpai for MyAnimeList".
- Panel header: Feedback (Tally form, gets the version), Donate (Buy Me a Coffee) and GitHub links. Icons are GitHub Octicons (MIT).
- Master switch at the bottom of Settings turns the whole extension off (plain MAL everywhere).
- Settings that only apply on page load now reload the MAL tab you are on, once, when the panel closes (no matter how many you changed).
- MAL pages get the same thin, square scrollbar as the panel (light and dark).
- Removing the extension opens a short "why did you leave?" survey (Tally, optional questions, gets the version).
- Extension icon: a white cat over "MAL" on MAL blue (made with Gemini), in 16/32/48/128 px.
- Mascot GIFs (Rem, L, Bless) are included in the repo.
- Fixed: the panel had `<img>` tags with no `src` (mascot previews), which count as broken images. They're now empty slots that get a picture only when there is one.
- Recommendations, news and characters pages: cards with big covers, 1/2/3 per line, read more, batches, search (multi-word, partial, ranked, `-exclude`, saved per title), character summaries with spoiler buttons.
- Hover previews on title links (cover, colored score, status, genres, synopsis).
- Page size, light/dark look forced client-side, ads hidden on anime/manga pages.
- Panel: pins, recently viewed, last updates, stats, settings, mascots and custom stickers; profile mascot that flees or follows.

### Bugs found and fixed along the way
- Hover preview showed the wrong cover (it took the nearest picture, which could be the page's own sidebar cover). Now only a picture that links to the same title.
- Light/dark through MAL's settings form failed (400, origin check) and was slow; replaced by forcing MAL's own `dark-mode` class.
- Character bios stopped at the first spoiler; news excerpts picked up the title.
- Number buttons invisible in light mode; pin hint text overflowed.
- CSP errors in the panel from MAL's inline `onclick` handlers in fetched pages; they're stripped before parsing.
