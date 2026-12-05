// Chrome opens this short survey after someone removes the extension. The version tells which build they left.
chrome.runtime.setUninstallURL(`https://tally.so/r/jeQNgJ?version=${encodeURIComponent(chrome.runtime.getManifest().version)}`);
