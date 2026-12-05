// A small pet that wanders around MAL profile pages and either runs away from the cursor or follows it.
// It uses the same pictures as the mascot (built-ins or your own stickers), picked separately in Settings,
// and can be shown or hidden from a link in the profile's title bar.
(async () => {
  const { enabled, pet, petMode, petOn } = await chrome.storage.sync.get(MBR_DEFAULTS);
  if (!enabled) return;
  const url = await mbrMascotUrl(pet);
  if (!url) return;

  const SIZE = 72;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const img = Object.assign(document.createElement('img'), { src: url, alt: '', className: 'mbr-pet' });
  let x = 24, y = innerHeight - SIZE - 24;

  const clamp = (v, max) => Math.max(8, Math.min(v, max - SIZE - 8));
  const moveTo = (nx, ny, seconds) => {
    nx = clamp(nx, innerWidth);
    ny = clamp(ny, innerHeight);
    // Face the way it's going (the pictures face either way, so this just mirrors it).
    if (Math.abs(nx - x) > 4) img.style.setProperty('--flip', nx < x ? -1 : 1);
    img.style.transitionDuration = still ? '0s' : `${seconds}s`;
    img.style.left = `${(x = nx)}px`;
    img.style.top = `${(y = ny)}px`;
  };

  // Runs directly away from the pointer; if a wall stops it, it dashes to the other side instead.
  const flee = e => {
    const cx = x + SIZE / 2, cy = y + SIZE / 2;
    const dx = cx - e.clientX, dy = cy - e.clientY;
    const len = Math.hypot(dx, dy) || 1;
    const tx = clamp(x + (dx / len) * 260, innerWidth), ty = clamp(y + (dy / len) * 260, innerHeight);
    if (Math.hypot(tx - x, ty - y) < 80) moveTo(innerWidth - x - SIZE, innerHeight - y - SIZE, 0.6);
    else moveTo(tx, ty, 0.35);
  };
  // Trots after the cursor and stops a little short of it, at most a few times a second.
  let lastFollow = 0;
  const follow = e => {
    if (!img.isConnected || e.timeStamp - lastFollow < 250) return;
    lastFollow = e.timeStamp;
    const side = e.clientX > x + SIZE / 2 ? -1 : 1;
    moveTo(e.clientX + side * (SIZE / 2 + 30) - SIZE / 2, e.clientY - SIZE / 2, 0.8);
  };
  if (petMode === 'follow') addEventListener('pointermove', follow);
  else {
    img.addEventListener('pointerenter', flee);
    img.addEventListener('pointerdown', flee);
  }

  // Strolls to a random spot every few seconds while it's on the page.
  const wander = () => {
    // In follow mode it only strolls once the cursor has been still for a while.
    const idle = petMode !== 'follow' || performance.now() - lastFollow > 4000;
    if (img.isConnected && !still && idle) moveTo(x + (Math.random() - 0.5) * 500, y + (Math.random() - 0.5) * 300, 2.5);
    setTimeout(wander, 3000 + Math.random() * 4000);
  };

  const show = on => {
    if (on) { document.body.appendChild(img); moveTo(x, y, 0); }
    else img.remove();
    toggle.innerHTML = `<i class="fa-solid fa-paw mr4"></i>${on ? 'Hide mascot' : 'Show mascot'}`;
  };

  // "Hide mascot / Show mascot" in the title bar, styled like MAL's own "Profile Settings" / "Report" links there.
  const toggle = Object.assign(document.createElement('a'), { href: '#', className: 'header-right mt4 mr0 mbr-pet-toggle' });
  toggle.onclick = async e => {
    e.preventDefault();
    const { petOn } = await chrome.storage.sync.get(MBR_DEFAULTS);
    chrome.storage.sync.set({ petOn: !petOn });
  };
  const h1 = document.querySelector('h1.h1');
  if (h1) h1.insertBefore(toggle, h1.querySelector(':scope > span'));
  else console.warn('[Senpai] profile title bar not found: pet toggle skipped');
  chrome.storage.onChanged.addListener((c, area) => area === 'sync' && c.petOn && show(c.petOn.newValue));

  show(petOn);
  setTimeout(wander, 2000);
  addEventListener('resize', () => moveTo(x, y, 0));
})();
