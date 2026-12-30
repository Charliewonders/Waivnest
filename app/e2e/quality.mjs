/** Every public page, in light and dark, on four screens: accessibility, sideways scroll, broken pictures, console errors, links. */
import { axeSource, base, finish, launch, ok, watch } from './lib.mjs';
const pages = ['/', '/pets', '/pets/miso', '/pets/sago', '/give', '/give?pet=oyen', '/pets/luna', '/promise?pet=luna', '/example-payment', '/ledger', '/how-it-works', '/trial', '/rescuers', '/estimate', '/help', '/privacy', '/terms', '/join', '/sign-in', '/recover', '/search?q=cat', '/nothing-here', '/confirm-email/old', '/recover/old'];
const b = await launch();
const links = new Set(), edges = new Set();
await Promise.all(['light', 'dark'].map(async (colorScheme) => {
  const c = await b.newContext({ colorScheme, reducedMotion: 'reduce', viewport: { width: 1440, height: 900 }, bypassCSP: true });
  const p = await c.newPage(); watch(p, colorScheme);
  for (const path of pages) {
    await p.goto(base + path); await p.addScriptTag({ content: axeSource });
    const found = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }).then((r) => r.violations.map((v) => `${v.id} (${v.nodes.length}) ${v.nodes[0].target} ${v.nodes[0].failureSummary?.split('\n')[1] ?? ''}`)));
    ok(!found.length, `${colorScheme} ${path} accessibility${found.length ? `: ${found.join('; ')}` : ''}`);
    const same = await p.$$eval('a[href^="http"]', (as) => as.filter((a) => a.origin !== location.origin && !(a.target === '_blank' && a.relList.contains('noopener'))).map((a) => a.href));
    if (same.length) ok(false, `${path}: ${same} would leave Waivnest in the same tab`);
    const arrows = await p.evaluate(() => {
      const box = document.createElement('span'); box.className = 'num'; box.style.cssText = 'position:absolute;display:inline'; document.body.append(box);
      const [one, eight] = ['1111', '8888'].map((t) => { box.textContent = t; return box.getBoundingClientRect().width; }); box.remove();
      return [...[...document.querySelectorAll('main a[target], footer a[target]')].filter((e) => !!e.querySelector('.icon') === e.classList.contains('button') || (!e.classList.contains('button') && !getComputedStyle(e).textDecorationLine.includes('underline'))).map((e) => `outside link "${e.innerText.trim()}"`), ...(one === eight ? [] : [`digits ${one} and ${eight} wide`])];
    });
    if (arrows.length) ok(false, `${path}: ${arrows.join(', ')}`);
    if (colorScheme === 'light') (await p.$$eval('a[href^="/"]', (as) => as.map((a) => a.getAttribute('href').split('#')[0]))).forEach((h) => h && links.add(h));
    for (const width of colorScheme === 'light' ? [320, 390, 768, 1024] : [390]) {
      await p.setViewportSize({ width, height: 800 });
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const r = await p.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('button, .button, .input, .square, .choice')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && (q.height < 43.5 || q.width < 43.5); }).map((e) => e.className || e.textContent) }));
      if (r.wide > 0 || r.small.length) ok(false, `${path} at ${width}: ${r.wide}px too wide, small targets: ${r.small}`);
    }
    await p.setViewportSize({ width: 1440, height: 900 });
    // One left edge and one main button for every page, whatever is on it.
    await p.waitForFunction(() => innerWidth === 1440); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const look = await p.evaluate(() => {
      const shown = (e) => { const r = e.getBoundingClientRect(); return r.width && r.top < innerHeight && r.bottom > 0 && getComputedStyle(e).visibility !== 'hidden'; };
      scrollTo(0, 0);
      return { left: Math.round(document.querySelector('main h1').getBoundingClientRect().left), main: [...document.querySelectorAll('.button:not(.plain)')].filter((e) => shown(e) && !e.closest('dialog')).map((e) => e.innerText.trim()) };
    });
    if (!/\/pets\/./.test(p.url())) edges.add(look.left); // a pet's name stands beside its photo
    if (look.main.length > 1) ok(false, `${path}: more than one main button on the first screen: ${look.main.join(' | ')}`);
    await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); } });
    await p.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 5000 }).catch(() => {});
    const broken = await p.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src));
    if (broken.length) ok(false, `${path}: broken pictures ${broken}`);
  }
}));
{
  // The shortcuts never sit on top of words: beside them on a wide screen, in a bar under the page on a smaller one.
  const c = await b.newContext({ reducedMotion: 'reduce' }), p = await c.newPage(); watch(p, 'shortcuts');
  await p.goto(base + '/'); await p.locator('.cookie button').first().click();
  const over = [];
  for (const path of ['/', '/pets', '/pets/miso', '/ledger', '/trial', '/how-it-works', '/help', '/give']) for (const width of [320, 390, 768, 1024, 1200, 1280, 1366, 1400, 1440, 1920]) {
    await p.setViewportSize({ width, height: 800 }); await p.goto(base + path);
    await p.evaluate(() => new Promise((r) => { scrollTo(0, document.body.scrollHeight); setTimeout(r, 80); }));
    const hit = await p.evaluate(() => {
      const f = document.querySelector('.float'); if (!f || getComputedStyle(f).display === 'none') return '';
      const s = f.getBoundingClientRect();
      if (innerWidth < 1200) return s.left > 0 || s.width < innerWidth - 20 ? 'the bar is not full width' : document.querySelector('.site-footer').getBoundingClientRect().bottom > s.top + 1 ? 'the bar covers the end of the page' : '';
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), range = document.createRange();
      while (walk.nextNode()) { const n = walk.currentNode, e = n.parentElement; if (!n.data.trim() || e.closest('.float, dialog, script, style, .skip') || e.getBoundingClientRect().width <= 1) continue; range.selectNodeContents(n); for (const r of range.getClientRects()) if (r.width > 1 && r.right > s.left && r.left < s.right) return `beside "${n.data.trim().slice(0, 40)}"`; }
      return '';
    });
    if (hit) over.push(`${path} at ${width}: ${hit}`);
  }
  ok(!over.length, `the shortcut buttons cover no words${over.length ? `: ${over.join('; ')}` : ''}`);
  await c.close();
}
for (const l of links) { const r = await fetch(base + l, { redirect: 'manual' }); if (r.status >= 400) ok(false, `dead link ${l} ${r.status}`); }
ok(true, `${links.size} links open`);
ok(edges.size === 1, `headings share one left edge on every page: ${[...edges]}`);
await finish(b);
