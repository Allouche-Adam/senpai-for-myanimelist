importScripts('common.js'); // MBR_DEFAULTS

// Chrome opens this short survey after someone removes the extension. The version tells which build they left.
chrome.runtime.setUninstallURL(`https://tally.so/r/jeQNgJ?version=${encodeURIComponent(chrome.runtime.getManifest().version)}`);

// Settings that features only read once when a page loads. Changing one reloads the MAL tab you're on, once,
// when the panel closes, so several changes in a row cause a single reload. The others already apply live.
const NEEDS_RELOAD = ['enabled', 'recs', 'news', 'chars', 'hover', 'batch', 'clamp', 'pet', 'petMode'];
const pick = s => JSON.stringify(NEEDS_RELOAD.map(k => s[k]));

chrome.runtime.onConnect.addListener(port => {
  if (port.name !== 'panel') return;
  // The panel keeps this connection open; Chrome closes it when the panel closes, whatever closed it.
  // Read with the defaults, so a setting saved for the first time with its default value doesn't count as a change.
  const before = chrome.storage.sync.get(MBR_DEFAULTS).then(pick);
  // Attached right away (not after the read above), so a panel closed within milliseconds isn't missed.
  port.onDisconnect.addListener(async () => {
    if (pick(await chrome.storage.sync.get(MBR_DEFAULTS)) === await before) return; // nothing changed, or changed back
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true, url: 'https://myanimelist.net/*' });
    if (tab) chrome.tabs.reload(tab.id);
  });
});
