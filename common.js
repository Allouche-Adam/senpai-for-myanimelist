// Settings and helpers shared by every content script and the popup. Content scripts of one extension share a scope,
// so ??= keeps a second injection on the same page from throwing.
globalThis.MBR_DEFAULTS ??= {
  enabled: true,  // master switch: off = every page looks like plain MAL
  zoom: 120,      // % size of MAL's main column
  batch: 3,       // extra reviews revealed per "show more" click
  clamp: 350,     // characters before a review gets "read more"
  recs: true,     // per-page switches
  news: true,
  chars: true,
  hover: true,    // hover previews on anime/manga links
  hideAds: true,
  siteTheme: 'mal', // MAL's look: 'mal' (your account setting), or force 'light' / 'dark'
  popupTheme: 'mal', // popup look: 'mal' (same as your MAL appearance), 'light' or 'dark'
  pet: 'rem',     // pet on MAL profile pages, same choices as the mascot
  petMode: 'flee', // 'flee' from the cursor or 'follow' it
  petOn: true,    // also toggled by the "Hide mascot" link on profile pages
  mascot: 'rem',  // next to the Pin button: 'none', 'random', a built-in name, or 'custom:<id>'
};

globalThis.MBR_MASCOTS ??= { rem: 'Rem', l: 'L', bless: 'Bless' };

// Turns the mascot setting into an image URL, or null for none.
// Built-ins ship in mascots/; user stickers are stored as data: URLs in chrome.storage.local.
globalThis.mbrMascotUrl ??= async name => {
  const { stickers } = await chrome.storage.local.get({ stickers: [] });
  const builtin = n => chrome.runtime.getURL(`mascots/${n}.gif`);
  if (name === 'none') return null;
  if (name === 'random') {
    // A new pick on every page load, from built-ins and the user's own stickers.
    const all = [...Object.keys(MBR_MASCOTS).map(builtin), ...stickers.map(s => s.data)];
    return all[Math.floor(Math.random() * all.length)];
  }
  if (name.startsWith('custom:')) return stickers.find(s => s.id === name.slice(7))?.data ?? null;
  return builtin(name);
};

globalThis.MBR ??= {
  MAL: 'https://myanimelist.net',
  // Text of an element with MAL's source whitespace collapsed.
  txt: el => (el ? el.textContent.replace(/\s+/g, ' ').trim() : ''),
  // MAL thumbnails are served as /r/50x70/...; dropping that prefix (and its signature) gives the full-size picture.
  fullImg: img => (img ? img.dataset.src || img.src : '').replace(/\/r\/\d+x\d+/, '').replace(/\?.*$/, ''),
  // For text placed into innerHTML.
  escHtml: t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])),
};
