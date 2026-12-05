// Runs before MAL draws anything, so the size-up, ad hiding and light/dark look apply without a visible jump.
// chrome.storage is async, so a copy of the settings is mirrored into MAL's localStorage for the first paint.
(() => {
  // MAL's ad slots: .ad-sas inside an obfuscated wrapper inside a padded box. Hiding the box removes the gap too.
  const AD_CSS = '.ad-sas, div:has(> .ad-sas), div:has(> div > .ad-sas) { display: none !important; }';
  // Only on anime/manga pages (light novels live under /manga/ too). Elsewhere MAL nests ads inside boxes
  // that also hold real content (home page, forum), so the selector above would hide those whole boxes.
  // Same thin, square scrollbar as the panel (popup.css), in MAL's light and dark greys.
  // Only ::-webkit-scrollbar: adding scrollbar-width/scrollbar-color would make Chrome ignore these rules.
  const SCROLL_CSS = `
    ::-webkit-scrollbar { width: 10px; height: 10px; }
    ::-webkit-scrollbar-track { background: #f6f6f6; border-left: 1px solid #ebebeb; }
    ::-webkit-scrollbar-thumb { background: #bebebe; }
    ::-webkit-scrollbar-thumb:hover { background: #8a8a8a; }
    ::-webkit-scrollbar-thumb:active { background: #2e51a2; }
    html.dark-mode ::-webkit-scrollbar-track { background: #121212; border-left-color: #272727; }
    html.dark-mode ::-webkit-scrollbar-thumb { background: #414141; }
    html.dark-mode ::-webkit-scrollbar-thumb:hover { background: #585858; }`;
  const onTitlePage = /^\/(anime|manga)\/\d+/.test(location.pathname);
  const html = document.documentElement;
  const style = document.createElement('style');
  let theme = 'mal';

  // MAL ships its dark styles on every page, all behind one "dark-mode" class on <html> that its own script
  // adds from your account setting. Forcing that class ourselves switches the look instantly, on every page,
  // without changing the account setting. 'mal' leaves MAL's own choice alone.
  const enforceTheme = () => {
    if (theme === 'mal') return;
    const dark = theme === 'dark';
    if (html.classList.contains('dark-mode') !== dark) html.classList.toggle('dark-mode', dark);
    // MAL's script also marks some fixed-color elements in dark mode; mirror that.
    document.querySelectorAll('.js-color-pc-constant').forEach(e => e.classList.toggle('color-pc-constant', dark));
  };
  // MAL's script sets the class after we run, so keep correcting it whenever it changes.
  new MutationObserver(enforceTheme).observe(html, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('DOMContentLoaded', () => {
    enforceTheme();
    // Remembered for the popup's "Automatic" look, which follows whatever MAL ends up showing.
    chrome.storage.local.set({ malDark: html.classList.contains('dark-mode') });
  });

  const apply = s => {
    const z = s.zoom / 100;
    // Only zoom when the scaled 1060px column (+ margins) still fits, to avoid sideways scrolling.
    style.textContent = !s.enabled ? '' : SCROLL_CSS
      + (z !== 1 ? `@media (min-width: ${Math.ceil(1060 * z) + 120}px) { #myanimelist { zoom: ${z}; } }` : '')
      + (s.hideAds && onTitlePage ? AD_CSS : '');
    const was = theme;
    theme = s.enabled ? s.siteTheme : 'mal'; // off: leave MAL's own light/dark choice alone
    // Going back to "Automatic" after forcing a look: MAL's own choice only comes back on reload.
    if (was !== 'mal' && theme === 'mal') return;
    enforceTheme();
  };
  apply({ ...MBR_DEFAULTS, ...JSON.parse(localStorage.mbrSettings || '{}') });
  html.appendChild(style);
  const sync = s => { localStorage.mbrSettings = JSON.stringify(s); apply(s); };
  chrome.storage.sync.get(MBR_DEFAULTS, sync);
  // Changes made in the popup apply to open tabs right away.
  chrome.storage.onChanged.addListener((c, area) => {
    if (area !== 'sync') return;
    // The master switch touches every feature, most of which only build once per page, so reload to show it at once.
    if (c.enabled) return location.reload();
    chrome.storage.sync.get(MBR_DEFAULTS, sync);
  });
})();
