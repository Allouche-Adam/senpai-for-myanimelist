// Hover preview for any anime/manga link on MAL: picture, colored score, status, genre tags and a short synopsis.
// Data comes from the same small endpoint MAL's own list-page hover box uses (includes/ajax.inc.php).
(async () => {
  const S = await chrome.storage.sync.get(MBR_DEFAULTS);
  if (!S.enabled || !S.hover) return;
  document.documentElement.classList.add('mbr-hover-on'); // hides MAL's own box on list pages (see hover.css)

  const DELAY = 500; // ms of resting on a link before the preview opens, so skimming past doesn't trigger it
  const { MAL, txt, fullImg: full, escHtml: esc } = MBR;
  const TITLE = /^https:\/\/myanimelist\.net\/(anime|manga)\/(\d+)(\/[^/?#]*)?\/?$/;
  const here = location.pathname.match(/^\/(anime|manga)\/(\d+)/)?.slice(1).join('/');
  const cache = new Map();
  const box = Object.assign(document.createElement('div'), { className: 'mbr-hover', hidden: true });
  document.body.appendChild(box);
  let timer = 0, hideTimer = 0, current = null;


  async function load(type, id) {
    const key = `${type}/${id}`;
    if (!cache.has(key)) cache.set(key, (async () => {
      const res = await fetch(`/includes/ajax.inc.php?t=${type === 'anime' ? 64 : 65}&id=${id}`);
      if (!res.ok) throw new Error(`MAL answered ${res.status}`);
      const doc = new DOMParser().parseFromString(`<div>${await res.text()}</div>`, 'text/html');
      // Each fact is "<span class=dark_text>Label:</span> value"; collect them by label.
      const facts = {};
      doc.querySelectorAll('.dark_text').forEach(l => {
        let v = '';
        for (let n = l.nextSibling; n && n.nodeName !== 'BR' && !(n.nodeType === 1 && n.classList.contains('dark_text')); n = n.nextSibling) v += n.textContent;
        facts[txt(l).replace(/:$/, '')] = v.replace(/\s+/g, ' ').trim();
      });
      // The synopsis is the block right after the one holding the title (MAL's anime and manga markup differ, this holds for both).
      const syn = doc.querySelector('.hovertitle')?.closest('div')?.nextElementSibling;
      return {
        title: txt(doc.querySelector('.hovertitle')),
        synopsis: txt(syn).replace(/\s*read more$/, ''),
        facts,
      };
    })().catch(err => { cache.delete(key); throw err; }));
    return cache.get(key);
  }

  // MAL-like score colors: green for great, blue good, amber mixed, red poor.
  const scoreClass = s => (s >= 8.5 ? 'great' : s >= 7.5 ? 'good' : s >= 6.5 ? 'mixed' : 'poor');
  const statusClass = s => (/currently|publishing|airing/i.test(s) && !/finished/i.test(s) ? 'live' : /not yet/i.test(s) ? 'soon' : 'done');

  function render(d, link, img) {
    const f = d.facts;
    const score = parseFloat(f.Score);
    const users = (f.Score || '').match(/\(scored by ([\d,]+) users\)/)?.[1];
    // MAL shortens long titles in this data ("Doldrey Kou..." → "Dold..."), so the link's own text wins when it has one;
    // the year MAL adds is kept.
    const year = d.title.match(/\((\d{4})\)$/)?.[1];
    const title = (txt(link) || d.title.replace(/\s*\(\d{4}\)$/, '')) + (year ? ` (${year})` : '');
    const rows = [['Type', f.Type], ['Episodes', f.Episodes], ['Volumes', f.Volumes], ['Ranked', f.Ranked], ['Popularity', f.Popularity], ['Members', f.Members]]
      .filter(([, v]) => v);
    box.innerHTML = `
      ${img ? `<img class="mbr-hover-pic" src="${esc(img)}" alt="">` : ''}
      <div class="mbr-hover-body">
        <a class="mbr-hover-title" href="${esc(link.href)}">${esc(title)}</a>
        <div class="mbr-hover-line">
          ${isNaN(score) ? '<span class="mbr-score none">N/A</span>' : `<span class="mbr-score ${scoreClass(score)}">${score.toFixed(2)}</span>`}
          ${users ? `<span class="mbr-users">${users} users</span>` : ''}
          ${f.Status ? `<span class="mbr-status ${statusClass(f.Status)}">${esc(f.Status)}</span>` : ''}
        </div>
        <dl class="mbr-hover-facts">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
        ${f.Genres ? `<div class="mbr-tags">${f.Genres.split(',').map(g => `<span>${esc(g.trim())}</span>`).join('')}</div>` : ''}
        ${d.synopsis ? `<p class="mbr-hover-syn">${esc(d.synopsis)} <a href="${esc(link.href)}">read more</a></p>` : ''}
      </div>`;
  }

  // Below the link when there's room, otherwise above; kept inside the window.
  function place(link) {
    const r = link.getBoundingClientRect();
    box.hidden = false;
    const w = box.offsetWidth, h = box.offsetHeight;
    const left = Math.min(Math.max(8, r.left), innerWidth - w - 8);
    const top = r.bottom + 8 + h < innerHeight ? r.bottom + 8 : Math.max(8, r.top - h - 8);
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
  }

  async function open(link, type, id) {
    current = link;
    // The hover data has no picture, so reuse one already on the page, but only a picture that itself links to
    // this same title (cover links in cards, Related Entries, list rows). Guessing "the nearest picture" picked
    // the wrong cover, e.g. the page's own sidebar cover, since MAL lays pages out in one big table.
    const same = `a[href="${MAL}/${type}/${id}"] img, a[href^="${MAL}/${type}/${id}/"] img`;
    const img = full(document.querySelector(same));
    box.innerHTML = '<div class="mbr-hover-body">Loading…</div>';
    place(link);
    try {
      const d = await load(type, id);
      if (current !== link) return;
      render(d, link, img);
      place(link);
    } catch (err) {
      if (current === link) box.innerHTML = `<div class="mbr-hover-body">Couldn't load the preview (${esc(err.message)}).</div>`;
    }
  }

  const hide = () => { current = null; box.hidden = true; };
  document.addEventListener('mouseover', e => {
    if (box.contains(e.target)) return clearTimeout(hideTimer); // moving into the preview keeps it open
    const link = e.target.closest('a[href]');
    const m = link?.href.match(TITLE);
    // Only text title links: covers and other picture links don't open it.
    if (!m || `${m[1]}/${m[2]}` === here || link.querySelector('img')) return;
    if (link === current) return clearTimeout(hideTimer);
    clearTimeout(timer);
    timer = setTimeout(() => open(link, m[1], m[2]), DELAY);
  });
  document.addEventListener('mouseout', e => {
    if (e.relatedTarget && (box.contains(e.relatedTarget) || current?.contains(e.relatedTarget))) return;
    clearTimeout(timer);
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, 150);
  });
  addEventListener('scroll', hide, { passive: true });
})();
