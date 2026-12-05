# Senpai for MyAnimeList

A Chrome extension that makes [MyAnimeList](https://myanimelist.net) nicer to browse: readable recommendation, news and character pages, hover previews, a bigger page, no ads on title pages, and a small panel with your pins, history and stats.

![Recommendations as cards: big covers, 1, 2 or 3 per line](media/cards.gif)

## Features

**Recommendations, news and characters pages**
- Big cover pictures with the text next to them, 1, 2 or 3 cards per line.
- Long reviews fold behind "read more"; more reviews load in batches.
- Search across every card: several words at once, partial matches, best matches first, `-word` to exclude. Matches are highlighted, and your search stays per title when you come back.
- Character pages show each character's summary without clicking, with MAL-style spoiler buttons.

![Searching recommendations: best matches first, words highlighted](media/search.gif)

![Character summaries without clicking](media/characters.gif)

**Everywhere on MAL**
- Hover previews: rest on any anime or manga title link to see its cover, colored score, status, genres and synopsis.
- Page size from 100% to 140%.
- Light or dark look forced on every page, without touching your MAL account setting.
- Ads hidden on anime and manga pages (can be turned off).

![Hover preview on a title link](media/hover.gif)

![Forcing the dark look from the panel](media/dark-mode.gif)

**The panel (toolbar button)**
- Pinned titles (Pin button next to a title's name), recently viewed, your last list updates and your stats, read from your MAL profile with your existing login.
- Settings for everything above.

![The panel: pins, recently viewed, updates, stats and settings](media/panel.gif)

**Mascots**
- A small sticker next to the Pin button and on the panel, and a mascot that walks around profile pages (runs away from the cursor, or follows it).
- Bring your own: upload a GIF, PNG or WebP, or paste a direct image link.

![The profile mascot running from the cursor](media/mascot.gif)

## Install

Not on the Chrome Web Store yet. To try it:

1. Download this repository (Code → Download ZIP) and unzip it.
2. Open `chrome://extensions`, turn on **Developer mode**.
3. Click **Load unpacked** and pick the unzipped folder.

The built-in mascots (Rem, L, Bless) are fan GIFs of characters that belong to their creators.

## Privacy

Everything stays in your browser. The extension only talks to myanimelist.net, using your existing login to read your own profile for the panel. Pasting an image link asks permission for that one site, at that moment. No tracking, no accounts.

## Feedback

Use **Feedback** in the panel, [the form](https://tally.so/r/o9MWKN) (no account needed), or open an issue here.

## Support

If it's useful to you: [buy me a coffee](https://buymeacoffee.com/thock).

## License

[MIT](LICENSE). Not affiliated with MyAnimeList.
