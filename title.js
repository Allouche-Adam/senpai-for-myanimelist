// On anime/manga pages: remember the title for "Recently viewed" and add a Pin button next to the name.
(async () => {
  const m = location.pathname.match(/^\/(anime|manga)\/(\d+)/);
  const name = document.querySelector('meta[property="og:title"]')?.content;
  if (!m || !name || !(await chrome.storage.sync.get(MBR_DEFAULTS)).enabled) return;
  const entry = {
    key: `${m[1]}/${m[2]}`,
    type: m[1],
    title: name,
    img: document.querySelector('meta[property="og:image"]')?.content || '',
    url: `https://myanimelist.net/${m[1]}/${m[2]}`,
  };

  chrome.storage.local.get({ recent: [], pins: [], pinHintSeen: false }, ({ recent, pins, pinHintSeen }) => {
    recent = [{ ...entry, t: Date.now() }, ...recent.filter(r => r.key !== entry.key)].slice(0, 20);
    chrome.storage.local.set({ recent });

    // The title bar's right side (where MAL's "Edit" link sits) has the same class on anime and manga pages.
    const slot = document.querySelector('.h1.edit-info .header-right');
    if (!slot) return console.warn('[Senpai] title bar not found: Pin button skipped');
    // A small solid blue button rather than a plain link, so it stands out next to MAL's "Edit".
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mbr-pin';
    const draw = on => { btn.innerHTML = `<i class="fa-solid fa-thumbtack"></i> ${on ? 'Pinned' : 'Pin'}`; btn.classList.toggle('on', on); };
    let pinned = pins.some(p => p.key === entry.key);
    draw(pinned);
    // First visit only: a one-time hint saying where pins end up.
    let hint = null;
    const seen = () => { hint?.remove(); chrome.storage.local.set({ pinHintSeen: true }); };
    if (!pinHintSeen) {
      hint = document.createElement('div');
      hint.className = 'mbr-pin-hint';
      // Same layout as MAL's own "Get started" tooltip: bold header, text, close cross in the corner.
      hint.innerHTML = '<span class="mbr-hint-close fa-solid fa-xmark" role="button" aria-label="Close" tabindex="0"></span>'
        + '<p class="mbr-hint-head">Pin this title</p><div>Find it again anytime in the extension popup.</div>';
      const close = hint.querySelector('.mbr-hint-close');
      close.onclick = seen;
      close.onkeydown = e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), seen());
    }
    btn.onclick = () => {
      seen();
      chrome.storage.local.get({ pins: [] }, ({ pins }) => {
        pinned = !pins.some(p => p.key === entry.key);
        chrome.storage.local.set({ pins: pinned ? [entry, ...pins] : pins.filter(p => p.key !== entry.key) });
        draw(pinned);
      });
    };
    slot.prepend(btn);
    // Optional mascot GIF beside the Pin button, chosen in the popup's settings; follows changes live.
    const mascot = Object.assign(document.createElement('img'), { className: 'mbr-mascot', alt: '' });
    const setMascot = async () => {
      const { mascot: name } = await chrome.storage.sync.get(MBR_DEFAULTS);
      const url = await mbrMascotUrl(name);
      if (!url) return mascot.remove();
      mascot.src = url;
      btn.before(mascot);
    };
    setMascot();
    chrome.storage.onChanged.addListener((c, area) => (c.mascot || c.stickers) && setMascot());
    if (hint) {
      slot.appendChild(hint);
      // Point the arrow at the Pin button's middle (the hint itself hangs from the bar's right edge).
      const r = btn.getBoundingClientRect(), s = slot.getBoundingClientRect();
      // Rects come back already scaled by our page zoom, while CSS lengths inside get scaled again: undo it once.
      const z = btn.currentCSSZoom || 1;
      hint.style.setProperty('--arrow', `${(s.right - (r.left + r.width / 2)) / z - 14}px`);
    }
  });
})();
