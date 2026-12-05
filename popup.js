const $ = id => document.getElementById(id);
const { MAL, txt } = MBR;
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
// Links in a popup would open inside it; send them to a real tab instead.
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="http"]');
  if (!a) return;
  e.preventDefault();
  chrome.tabs.create({ url: a.href });
});

// The feedback form gets the version, so a bug report says which build it came from (a hidden field in Tally).
$('feedbackLink').href += `?version=${encodeURIComponent(chrome.runtime.getManifest().version)}`;

// background.js watches this connection: when the panel closes it drops, and the MAL tab you're on reloads once
// if a setting that only applies on page load changed. The ping keeps the background script awake meanwhile,
// since Chrome stops an idle one after 30 seconds and it would miss the close.
const panelPort = chrome.runtime.connect({ name: 'panel' });
setInterval(() => panelPort.postMessage('ping'), 20000);

// ---- Tabs ----
document.querySelectorAll('.tabs a').forEach(a => (a.onclick = e => {
  e.preventDefault();
  document.querySelectorAll('.tabs a').forEach(b => b.classList.toggle('on', b === a));
  $('home').hidden = a.dataset.tab !== 'home';
  $('settings').hidden = a.dataset.tab !== 'settings';
}));

// ---- Pinned & recently viewed (saved by title.js as you browse) ----
const covers = (box, list, empty) => {
  box.replaceChildren(...(list.length ? list.map(r =>
    el('a', { href: r.url, className: 'cover', title: r.title },
      el('img', { src: r.img, alt: '' }),
      el('span', { textContent: r.title }))) : [el('p', { className: 'empty', textContent: empty })]));
};
chrome.storage.local.get({ pins: [], recent: [], profile: null }, ({ pins, recent, profile }) => {
  covers($('pins'), pins, 'Nothing pinned yet. Use "Pin" next to a title\'s name on its MAL page.');
  covers($('recent'), recent.slice(0, 5), 'Titles you open on MAL will show up here.');
  // Cached profile first so the popup opens instantly, then refresh it in the background.
  if (profile) drawProfile(profile);
  else $('updates').replaceChildren(el('p', { className: 'empty loading', textContent: 'Loading…' }));
  refreshProfile();
});

// ---- Your list: read from your MAL profile page, using your existing MAL login ----
async function getDoc(url) {
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) throw new Error(`MAL answered ${res.status}`);
  // MAL's HTML has inline onclick="..." handlers. They'd never run in a parsed document, but the extension's
  // security policy still logs a "blocked" error for each one, so they're stripped first.
  const html = (await res.text()).replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, '');
  return new DOMParser().parseFromString(html, 'text/html');
}

async function refreshProfile() {
  try {
    const home = await getDoc(MAL + '/');
    const user = txt(home.querySelector('a.header-profile-link'));
    if (!user) throw new Error('Not logged in: log in at myanimelist.net to see your updates and stats.');
    const p = await getDoc(`${MAL}/profile/${encodeURIComponent(user)}`);
    const profile = { user, t: Date.now(), updates: {}, stats: {} };
    for (const kind of ['anime', 'manga']) {
      profile.updates[kind] = [...p.querySelectorAll(`.updates.${kind} .statistics-updates`)].slice(0, 3).map(u => {
        const a = u.querySelector('.data > a');
        return {
          title: txt(a), url: a?.href,
          // Profile thumbnails are /r/80x120/; that size is right for a 40px-wide image on sharp screens.
          img: u.querySelector('img')?.dataset.src || '',
          date: txt(u.querySelector('.graph-content .fn-grey2')),
          status: txt(u.querySelector('.data > .fn-grey2')),
        };
      });
      const s = p.querySelector(`.stats.${kind}`);
      profile.stats[kind] = s && {
        days: txt(s.querySelector('.stat-score .al')).replace(/^Days:\s*/, ''),
        mean: txt(s.querySelector('.score-label')),
        rows: [...s.querySelectorAll('.stats-status li')].map(li => [txt(li.querySelector('a')), txt(li.querySelector('span')), li.querySelector('a')?.className.split(' ').pop()]),
      };
    }
    chrome.storage.local.set({ profile });
    drawProfile(profile);
  } catch (err) {
    // Keep showing the cached copy if there is one; say why it couldn't refresh.
    $('updates').querySelector('.loading')?.remove();
    $('updates').prepend(el('p', { className: 'error', textContent: `Couldn't refresh from MAL: ${err.message}` }));
  }
}

function drawProfile(p) {
  $('userName').textContent = `${p.user}'s Panel`;
  $('historyLink').href = `${MAL}/history/${encodeURIComponent(p.user)}`;
  $('statsLink').href = `${MAL}/profile/${encodeURIComponent(p.user)}/statistics`;

  $('updates').replaceChildren(...['anime', 'manga'].flatMap(kind => [
    el('h3', { textContent: kind === 'anime' ? 'Anime' : 'Manga' }),
    ...(p.updates[kind].length ? p.updates[kind].map(u =>
      el('div', { className: 'update' },
        el('a', { href: u.url }, el('img', { src: u.img, alt: '' })),
        el('div', {},
          el('a', { href: u.url, className: 'utitle', textContent: u.title }),
          el('div', { className: 'grey', textContent: u.status }),
          el('div', { className: 'grey small', textContent: u.date })))) : [el('p', { className: 'empty', textContent: 'No updates yet.' })]),
  ]));

  $('stats').replaceChildren(el('div', { className: 'statcols' }, ...['anime', 'manga'].map(kind => {
    const s = p.stats[kind];
    if (!s) return el('div', {}, el('h3', { textContent: kind }), el('p', { className: 'empty', textContent: 'No stats.' }));
    return el('div', {},
      el('h3', { textContent: kind === 'anime' ? 'Anime' : 'Manga' }),
      el('div', { className: 'statline' }, el('span', { className: 'grey', textContent: 'Days: ' }), s.days),
      el('div', { className: 'statline' }, el('span', { className: 'grey', textContent: 'Mean Score: ' }), s.mean),
      el('ul', {}, ...s.rows.map(([label, n, cls]) =>
        el('li', {}, el('span', { className: `dot ${cls}` }), el('span', { textContent: label }), el('b', { textContent: n })))));
  })));
}

// ---- Light/dark: MAL's look (forced by early.js on every page) and the popup's own look ----
async function applyTheme() {
  const [{ popupTheme, siteTheme }, { malDark }] = await Promise.all([chrome.storage.sync.get(MBR_DEFAULTS), chrome.storage.local.get({ malDark: false })]);
  // "Automatic" follows MAL's look: the one forced here if any, otherwise what MAL last showed (recorded by early.js).
  const malIsDark = siteTheme === 'mal' ? malDark : siteTheme === 'dark';
  document.body.classList.toggle('dark', popupTheme === 'dark' || (popupTheme === 'mal' && malIsDark));
}
applyTheme();
chrome.storage.onChanged.addListener(c => (c.popupTheme || c.siteTheme || c.malDark) && applyTheme());

// ---- Mascot & stickers ----
const MAX = 2 * 1024 * 1024;
const msg = text => { $('stickerMsg').textContent = text; $('stickerMsg').hidden = !text; };

async function drawMascot() {
  const [{ mascot, pet }, { stickers }] = await Promise.all([chrome.storage.sync.get(MBR_DEFAULTS), chrome.storage.local.get({ stickers: [] })]);
  const opts = [['none', 'None'], ['random', 'Random (changes every page)'], ...Object.entries(MBR_MASCOTS),
    ...stickers.map((s, i) => [`custom:${s.id}`, `My sticker ${i + 1}`])];
  // The mascot and the pet pick from the same pictures.
  // A removed custom sticker can leave a setting pointing at nothing; the select then shows None.
  for (const [id, value] of [['mascot', mascot], ['pet', pet]]) {
    $(id).replaceChildren(...opts.map(([v, t]) => el('option', { value: v, textContent: t })));
    $(id).value = opts.some(([v]) => v === value) ? value : 'none';
  }
  // Pictures go into empty slots, created only once there's a URL: an <img> without a src is a broken image.
  const show = (slot, url) => slot.replaceChildren(...(url ? [el('img', { src: url, alt: '' })] : []));
  const url = await mbrMascotUrl($('mascot').value);
  show($('mascotPreview'), url);
  show($('panelMascot'), url);
  show($('petPreview'), await mbrMascotUrl($('pet').value));
  $('stickers').replaceChildren(...stickers.map((s, i) => el('div', { className: 'sticker' },
    el('img', { src: s.data, alt: `My sticker ${i + 1}` }),
    el('button', { type: 'button', className: 'remove', title: 'Remove', textContent: '×', onclick: () => removeSticker(s.id) }))));
}

async function addSticker(blob) {
  if (!/^image\/(gif|png|webp)$/.test(blob.type)) return msg(`That's a ${blob.type || 'unknown'} file, not a GIF, PNG or WebP image.`);
  if (blob.size > MAX) return msg(`That image is ${(blob.size / 1048576).toFixed(1)} MB; the limit is 2 MB.`);
  const data = await new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = () => fail(r.error);
    r.readAsDataURL(blob);
  });
  const { stickers } = await chrome.storage.local.get({ stickers: [] });
  const id = Date.now().toString(36);
  try {
    await chrome.storage.local.set({ stickers: [...stickers, { id, data }] });
  } catch (err) {
    return msg(`Couldn't save it (${err.message}). Remove a sticker to make room.`);
  }
  msg('');
  await chrome.storage.sync.set({ mascot: `custom:${id}` }); // use the new one right away
  drawMascot();
}

async function removeSticker(id) {
  const { stickers } = await chrome.storage.local.get({ stickers: [] });
  await chrome.storage.local.set({ stickers: stickers.filter(s => s.id !== id) });
  const { mascot } = await chrome.storage.sync.get(MBR_DEFAULTS);
  const { pet } = await chrome.storage.sync.get(MBR_DEFAULTS);
  if (mascot === `custom:${id}`) await chrome.storage.sync.set({ mascot: 'none' });
  if (pet === `custom:${id}`) await chrome.storage.sync.set({ pet: 'none' });
  drawMascot();
}

$('upload').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) addSticker(f); };

$('addUrl').onclick = async () => {
  let url;
  try { url = new URL($('stickerUrl').value.trim()); } catch { return msg('That isn\'t a valid link.'); }
  if (url.protocol !== 'https:') return msg('Use an https:// link.');
  // Reading another site needs permission for that site only. Asking now, on click, avoids a
  // scary "read all websites" warning at install time.
  const ok = await chrome.permissions.request({ origins: [`${url.origin}/*`] });
  if (!ok) return msg(`Permission for ${url.host} was declined, so the image can't be downloaded.`);
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url.host} answered ${res.status}`);
    await addSticker(await res.blob());
    $('stickerUrl').value = '';
  } catch (err) {
    msg(`Couldn't download it: ${err.message}. If it's a Tenor page link, right-click the GIF and use "Copy image address" instead.`);
  }
};

drawMascot();

// ---- Settings ----
const fields = Object.keys(MBR_DEFAULTS);
// The mascot and pet selects are filled by drawMascot and saved here.
$('mascot').onchange = async () => { await chrome.storage.sync.set({ mascot: $('mascot').value }); drawMascot(); };
$('pet').onchange = async () => { await chrome.storage.sync.set({ pet: $('pet').value }); drawMascot(); };
chrome.storage.sync.get(MBR_DEFAULTS, s => fields.filter(k => k !== 'mascot' && k !== 'pet').forEach(k => {
  // petMode is the only text setting handled here; the rest are numbers or checkboxes.
  const input = $(k);
  if (input.type === 'checkbox') input.checked = s[k];
  else input.value = String(s[k]);
  input.onchange = () => chrome.storage.sync.set({ [k]: input.type === 'checkbox' ? input.checked
    : typeof MBR_DEFAULTS[k] === 'number' ? +input.value : input.value });
}));
