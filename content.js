(() => {
  const TAG = '[Senpai]';
  const page = location.pathname.match(/^\/(anime|manga)\/\d+\/[^/]*\/(userrecs|news|characters)/)?.[2];
  if (!page) return;
  chrome.storage.sync.get(MBR_DEFAULTS, S => {
    // Each page type can be switched off from the popup.
    if (!S.enabled || !S[{ userrecs: 'recs', news: 'news', characters: 'chars' }[page]]) return;

    const { txt, fullImg: full, escHtml } = MBR;

    // Each parser returns { blocks: original elements to hide, items: [{ title, href, src, msgs, meta, charUrl }] }.
    // msgs are { text, user?: {name, href}, more?: href }.
    const parsers = {
      userrecs() {
        const blocks = [...document.querySelectorAll('#content .borderClass')]
          .filter(b => b.querySelector('a[href*="/anime/"] strong, a[href*="/manga/"] strong'));
        return {
          blocks,
          items: blocks.map(b => {
            const link = b.querySelector('a[href*="/anime/"] strong, a[href*="/manga/"] strong').closest('a');
            // Includes the hidden "more users" texts, so search covers them too.
            const texts = [...b.querySelectorAll('.detail-user-recs-text, .spaceit_pad > div:first-child')].map(txt);
            const users = [...b.querySelectorAll('a[href*="/profile/"]')].map(a => ({ name: txt(a), href: a.href }));
            const seen = new Set();
            const msgs = texts.map((text, i) => ({ text, user: users[i] }))
              .filter(m => m.text && !seen.has(m.text) && seen.add(m.text));
            return { title: txt(link), href: link.href, src: full(b.querySelector('img')), msgs };
          }),
        };
      },
      news() {
        const blocks = [...document.querySelectorAll('a.image-link')].map(a => a.closest('.clearfix'));
        return {
          blocks,
          items: blocks.map(b => {
            const link = b.querySelector('p.spaceit a');
            // :scope matters: b is itself a .clearfix, so a plain '.clearfix p' would grab the title paragraph.
            const p = b.querySelector(':scope > .clearfix p');
            const more = p?.querySelector('a');
            const excerpt = txt(p).replace(/read more$/, '').trim();
            const meta = b.querySelector('p.lightLink')?.cloneNode(true);
            return { title: txt(link), href: link.href, src: full(b.querySelector('img')), msgs: [{ text: excerpt, more: more?.href }], meta };
          }),
        };
      },
      characters() {
        const blocks = [...document.querySelectorAll('table.js-anime-character-table, table.js-manga-character-table')];
        return {
          blocks,
          items: blocks.map(b => {
            const link = b.querySelector('h3.h3_character_name').closest('a');
            const pads = b.querySelectorAll(':scope > tbody > tr > td:nth-child(2) > .spaceit_pad');
            const meta = document.createElement('div');
            meta.textContent = [txt(pads[1]), txt(pads[2])].filter(Boolean).join(' · ');
            const va = b.querySelector('.js-anime-character-va a[href*="/people/"]');
            if (va && txt(va)) meta.append(' · Voice: ', Object.assign(document.createElement('a'), { href: va.href, textContent: txt(va) }));
            return { title: txt(link), href: link.href, src: full(b.querySelector('img')), msgs: [], meta, charUrl: link.href };
          }),
        };
      },
    };

    const { blocks, items } = parsers[page]();
    if (!items.length) return console.warn(`${TAG} nothing found on this ${page} page: MAL's layout may have changed`);

    const bar = document.createElement('div');
    bar.className = 'mbr-bar';
    bar.innerHTML = `
      <input class="mbr-search" placeholder="Search words: comedy romance -drama">
      <span>Per line:</span>
      ${[1, 2, 3].map(n => `<button data-cols="${n}">${n}</button>`).join('')}
      <span class="mbr-count"></span>
      <details class="mbr-tips"><summary>Search tips</summary><ul>
        <li>Word stems match parts of words: <code>romant</code> finds "romance" and "romantic".</li>
        <li>Character names work too: people often compare characters by name.</li>
        <li>Filter out what you don't want with <code>-</code>: <code>-horror</code>, <code>-sports</code>, <code>-drama</code>.</li>
      </ul></details>`;
    const grid = document.createElement('div');
    grid.className = 'mbr-grid';

    const msgEl = m => {
      const d = document.createElement('div');
      d.className = 'mbr-msg';
      // Spoilers come wrapped in \u0001…\u0002 (see loadSummaries) and get MAL's Show/Hide spoiler button.
      const body = document.createElement('div');
      m.text.split(/(\u0001[^\u0002]*\u0002)/).forEach(part => {
        const span = document.createElement('span');
        span.className = 'mbr-text';
        if (part[0] !== '\u0001') return body.appendChild(Object.assign(span, { textContent: part }));
        span.textContent = part.slice(1, -1);
        span.hidden = true;
        const btn = Object.assign(document.createElement('button'), { className: 'mbr-spoiler', type: 'button', textContent: 'Show spoiler' });
        btn.onclick = () => { span.hidden = !span.hidden; btn.textContent = span.hidden ? 'Show spoiler' : 'Hide spoiler'; };
        body.append(btn, span);
      });
      d.appendChild(body);
      // Long reviews are clamped to a few lines; messages that already link elsewhere (news, character bios) are cut upstream.
      if (!m.more && m.text.length > S.clamp) {
        body.classList.add('mbr-clamp');
        const btn = Object.assign(document.createElement('button'), { className: 'mbr-more', type: 'button', textContent: 'read more' });
        btn.onclick = () => btn.textContent = body.classList.toggle('mbr-clamp') ? 'read more' : 'show less';
        d.appendChild(btn);
      }
      if (m.more) d.append(' ', Object.assign(document.createElement('a'), { href: m.more, textContent: 'read more' }));
      if (m.user) {
        const u = document.createElement('div');
        u.className = 'mbr-user';
        u.append('— ', Object.assign(document.createElement('a'), { href: m.user.href, textContent: m.user.name }));
        d.appendChild(u);
      }
      d.lower = m.text.replace(/[\u0001\u0002]/g, '').toLowerCase();
      return d;
    };

    // Opening "N more" reveals them a few at a time, so 40 reviews don't land at once.
    const BATCH = S.batch;
    const paginate = r => {
      const rest = [...r.det.querySelectorAll(':scope > .mbr-msg')];
      rest.forEach((m, i) => (m.hidden = i >= r.shown));
      const left = rest.length - r.shown;
      r.more.hidden = left <= 0;
      r.more.textContent = `show ${Math.min(left, BATCH)} more (${left} left)`;
    };

    // First message visible, the rest behind a "N more" toggle.
    const setMsgs = r => {
      r.msgEls = r.msgs.map(msgEl);
      r.det?.remove();
      r.det = null;
      if (r.msgEls[0]) r.body.appendChild(r.msgEls[0]);
      if (r.msgEls.length > 1) {
        r.det = document.createElement('details');
        r.det.innerHTML = `<summary>${r.msgEls.length - 1} more recommendation${r.msgEls.length > 2 ? 's' : ''}</summary>`;
        r.more = Object.assign(document.createElement('button'), { className: 'mbr-more', type: 'button' });
        r.more.onclick = () => { r.shown += BATCH; paginate(r); };
        r.msgEls.slice(1).forEach(m => r.det.appendChild(m));
        r.det.appendChild(r.more);
        r.shown = BATCH;
        paginate(r);
        r.body.appendChild(r.det);
      }
      r.haystack = [r.title, ...r.msgEls.map(m => m.lower)].join(' ').toLowerCase();
    };

    items.forEach((r, i) => {
      r.i = i; // MAL's original order, restored when the search is cleared
      const card = document.createElement('div');
      card.className = 'mbr-card';
      card.innerHTML = `
        <a class="mbr-pic"><img loading="lazy" decoding="async" alt=""></a>
        <div class="mbr-body">
          <a class="mbr-title mbr-text"></a>
          <div class="mbr-meta"></div>
          <div class="mbr-match"></div>
        </div>`;
      card.querySelector('.mbr-pic').href = card.querySelector('.mbr-title').href = r.href;
      card.querySelector('img').src = r.src;
      card.querySelector('.mbr-title').textContent = r.title;
      if (r.meta) card.querySelector('.mbr-meta').appendChild(r.meta);
      r.card = card;
      r.body = card.querySelector('.mbr-body');
      setMsgs(r);
      grid.appendChild(card);
    });

    blocks[0].before(bar, grid);
    // MAL's link color differs between its light and dark modes; reuse whatever the title links got
    // so buttons like "read more" match them.
    grid.style.setProperty('--mbr-link', getComputedStyle(grid.querySelector('.mbr-title')).color);
    blocks.forEach(b => (b.style.display = 'none'));
    // MAL's characters page wraps the tables in a container with its own sort menu; the menu no longer applies.
    document.querySelector('.js-manga-character-container, .js-anime-character-container')?.querySelector('.js-sort-type, .sort')?.style.setProperty('display', 'none');

    const setCols = n => {
      grid.style.setProperty('--cols', n);
      grid.dataset.cols = n;
      bar.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.cols === n));
      localStorage.mbrCols = n;
    };
    bar.querySelectorAll('button').forEach(b => (b.onclick = () => setCols(+b.dataset.cols)));
    setCols(+localStorage.mbrCols || 1);

    // Filler words dropped so a sentence like "a cool character thats overpowered"
    // searches only cool / character / overpowered.
    const STOP = new Set('a an the and or but of to in on for with that thats this is are was be it its i im you who what which like some very really so just one ones where has have had as at by from'.split(' '));
    const escRe = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    // One saved search per anime/manga, shared by its recs, news and characters tabs,
    // so it survives reloads, back-navigation and switching tabs.
    const qKey = 'mbrQ:' + location.pathname.split('/').slice(1, 3).join('/');
    const input = bar.querySelector('.mbr-search');
    const count = bar.querySelector('.mbr-count');

    // Words are OR'ed and cards are ranked by how many they contain;
    // a leading - hides any card containing that word ("comedy -drama").
    const search = () => {
      const q = input.value;
      q ? (localStorage[qKey] = q) : localStorage.removeItem(qKey);
      const words = q.toLowerCase().split(/[\s+]+/).filter(t => t && t !== '-');
      // Unique words only, and single letters ignored: they appear in nearly every text.
      const want = [...new Set(words.filter(t => t[0] !== '-' && t.length > 1 && !STOP.has(t)))];
      const skip = words.filter(t => t[0] === '-').map(t => t.slice(1)).filter(Boolean);
      const re = want.length ? new RegExp(`(${want.map(escRe).join('|')})`, 'gi') : null;

      items.forEach(r => {
        r.hits = want.filter(t => r.haystack.includes(t)).length;
        r.ok = !skip.some(t => r.haystack.includes(t)) && (!want.length || r.hits > 0);
        r.card.style.display = r.ok ? '' : 'none';
        r.card.querySelector('.mbr-match').textContent = want.length > 1 && r.ok ? `${r.hits} / ${want.length} words` : '';
        r.card.querySelectorAll('.mbr-text').forEach(el => {
          el.dataset.raw ??= el.textContent;
          el.innerHTML = re ? escHtml(el.dataset.raw).replace(re, '<mark>$1</mark>') : escHtml(el.dataset.raw);
        });
        // The message matching the most words becomes the visible one; the rest go in "more".
        if (r.det) {
          const score = m => want.filter(t => m.lower.includes(t)).length;
          const [top, ...rest] = [...r.msgEls].sort((a, b) => score(b) - score(a) || r.msgEls.indexOf(a) - r.msgEls.indexOf(b));
          r.det.before(top);
          rest.forEach(m => r.more.before(m));
          paginate(r);
        }
      });
      // Best matches first; with no search, back to MAL's order.
      [...items].sort((a, b) => (want.length ? b.hits - a.hits : 0) || a.i - b.i)
        .forEach(r => grid.appendChild(r.card));
      count.textContent = words.length ? `${items.filter(r => r.ok).length} / ${items.length}` : '';
    };
    // Re-searching rewrites every card's text, so wait until typing pauses (and batch summary arrivals, see below).
    let searchTimer = 0;
    const searchSoon = () => { clearTimeout(searchTimer); searchTimer = setTimeout(search, 120); };
    input.oninput = searchSoon;
    input.value = localStorage[qKey] || '';
    if (input.value) search();

    if (page === 'characters') loadSummaries();

    // Character summaries live on each character's own page, so they're fetched as cards scroll into view,
    // two at a time to stay polite to MAL, and cached for a week.
    function loadSummaries() {
      const WEEK = 7 * 864e5;
      const queue = [];
      let running = 0;
      const show = (r, text) => {
        let cut = text.length > 600 ? text.slice(0, 600).trimEnd() + '…' : text;
        // Don't leave a spoiler open-ended when the cut lands inside one.
        if (cut.lastIndexOf('\u0001') > cut.lastIndexOf('\u0002')) cut += '\u0002';
        r.msgs = [{ text: cut, more: text.length > 600 ? r.charUrl : undefined }];
        r.card.querySelectorAll('.mbr-msg').forEach(m => m.remove());
        setMsgs(r);
        if (input.value) searchSoon();
      };
      // Summaries are cached in MAL's localStorage (about 5 MB for the whole site), so expired or outdated ones
      // are cleared out here instead of piling up across every series you ever opened.
      const fresh = c => c?.v === 2 && Date.now() - c.t < WEEK;
      for (const k of Object.keys(localStorage))
        if (k.startsWith('mbrC:') && !fresh(JSON.parse(localStorage[k] || 'null'))) localStorage.removeItem(k);
      const next = () => {
        if (running >= 2 || !queue.length) return;
        const r = queue.shift();
        running++;
        fetch(r.charUrl)
          .then(res => (res.ok ? res.text() : Promise.reject(new Error(`HTTP ${res.status}`))))
          .then(htmlText => {
            const h2 = new DOMParser().parseFromString(htmlText, 'text/html').querySelector('h2.normal_header');
            // The bio is the loose text right after the name header, up to the next block (an ad, voice actors).
            // Spoilers sit inline as div.spoiler, so they're kept hidden as a marker instead of ending the bio.
            const isSpoiler = n => n.nodeType === 1 && n.classList.contains('spoiler');
            const isEnd = n => n.nodeType === 1 && !isSpoiler(n) && /^(DIV|H2|TABLE)$/.test(n.tagName);
            // Newlines inside text nodes are just MAL's source formatting; only <br> is a real line break.
            const flat = el => [...el.childNodes].map(c => (c.nodeName === 'BR' ? '\n' : c.nodeType === 1 ? flat(c) : c.textContent.replace(/\n/g, ''))).join('');
            let text = '';
            for (let n = h2?.nextSibling; n && !isEnd(n); n = n.nextSibling)
              text += n.nodeName === 'BR' ? '\n'
                : isSpoiler(n) ? '\u0001' + flat(n.querySelector('.spoiler_content') || n).trim() + '\u0002'
                : n.nodeType === 1 ? flat(n) : n.textContent.replace(/\n/g, '');
            text = text.replace(/\n{3,}/g, '\n\n').trim() || 'No biography written yet.';
            // A full storage only costs the cache, not the summary on screen.
            try { localStorage['mbrC:' + r.charUrl] = JSON.stringify({ v: 2, t: Date.now(), text }); } catch {}
            show(r, text);
          })
          .catch(err => show(r, `Couldn't load the summary (${err.message}). Open the character page to read it.`))
          .finally(() => { running--; next(); });
      };
      const io = new IntersectionObserver(entries => entries.forEach(e => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        queue.push(items.find(r => r.card === e.target));
        next();
      }), { rootMargin: '600px' });
      items.forEach(r => {
        // v2 = spoilers kept with markers; older entries held a plain "[spoiler]" and were cleared above.
        const cached = JSON.parse(localStorage['mbrC:' + r.charUrl] || 'null');
        if (fresh(cached)) show(r, cached.text);
        else io.observe(r.card);
      });
    }
  });
})();
