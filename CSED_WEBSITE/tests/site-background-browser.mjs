import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const output = '.local-artifacts/site-background';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const results = [], errors = [];
try {
  for (const [name, width, height] of [['desktop', 1536, 1024], ['tablet', 768, 1024], ['mobile', 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', error => errors.push(`${name}: ${error.message}`));
    await page.goto('http://127.0.0.1:5173/#events');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1000);
    const layout = await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = 'auto';
      return Object.fromEntries(['about', 'events', 'board'].map(id => {
        const rect = document.getElementById(id).getBoundingClientRect();
        return [id, { top: rect.top + scrollY, height: rect.height }];
      }));
    });
    const scroll = async y => {
      await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);
      await page.waitForTimeout(160);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    };
    const pixels = (range = [0, 1]) => page.locator('.site-background canvas').evaluate((canvas, range) => {
      const ctx = canvas.getContext('2d'), data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const min = Math.floor(canvas.height * range[0]), max = Math.floor(canvas.height * range[1]);
      let r = 0, g = 0, b = 0, peak = 0, hash = 2166136261, count = 0;
      const stars = [], ratio = canvas.width / innerWidth;
      for (let y = min; y < max; y++) for (let x = 0; x < canvas.width; x++) {
        const i = (y * canvas.width + x) * 4;
        r += data[i]; g += data[i + 1]; b += data[i + 2]; count++;
        peak = Math.max(peak, data[i], data[i + 1], data[i + 2]);
        hash = Math.imul(hash ^ data[i], 16777619) >>> 0;
        if (data[i] > 60 && data[i + 1] > 45 && data[i + 2] > 45 && Math.abs(data[i] - data[i + 1]) < 30) stars.push({ x: x / ratio, y: y / ratio });
      }
      return { r: r / count, g: g / count, b: b / count, peak, hash, stars };
    }, range);
    await scroll(0);
    const home = await pixels();
    assert.equal(home.peak, 0, `Home base stays pitch black (scroll ${await page.evaluate(() => scrollY)}, layout ${JSON.stringify(layout)})`);
    await page.waitForTimeout(200);
    assert.equal((await pixels()).hash, home.hash, 'background animation sleeps on Home');
    await page.screenshot({ path: `${output}/${name}-home.png` });
    await scroll(layout.about.top - 80);
    const aboutTop = await pixels([0, 0.35]), aboutBottom = await pixels([0.8, 1]);
    assert.equal(aboutTop.peak, 0, 'upper About continues the black sky');
    assert.ok(aboutBottom.r > aboutTop.r + 2, 'lower About lifts gently into the next palette');
    await page.screenshot({ path: `${output}/${name}-about.png` });
    await scroll(layout.events.top - 80);
    const events = await pixels();
    assert.ok(events.r > events.g * 2 && events.r > 12, 'Events has a red cloudy fog field');
    assert.ok(events.stars.length > 2, 'stars remain visible through the fog');
    await page.waitForTimeout(650);
    const moving = await pixels();
    assert.notEqual(moving.hash, events.hash, 'red fog moves while scrolling is idle');
    await page.screenshot({ path: `${output}/${name}-events.png` });
    await scroll(layout.events.top - 80 + 240);
    const shifted = await pixels();
    const matches = events.stars.filter(a => shifted.stars.some(b => Math.abs(a.x - b.x) < 2 && Math.abs((a.y - b.y) - 9.6) < 3)).length;
    assert.ok(matches > 1, `background stars move only 9.6px during 240px foreground scroll (${matches} matches)`);
    await scroll(layout.board.top - 80);
    const lingering = await pixels();
    assert.ok(lingering.r > lingering.g * 1.5, 'red sky lingers as Events gives way to Board');
    await page.screenshot({ path: `${output}/${name}-board-entry.png` });
    await scroll(layout.board.top + layout.board.height * 0.55);
    const board = await pixels([0, 0.15]);
    assert.ok(board.r > 8 && Math.abs(board.r - board.g) < 8, `Board settles into quieter charcoal/grey shades (${board.r}, ${board.g}, ${board.b})`);
    assert.ok(board.g > events.g + 15 && board.b > board.r, 'lower sky lifts into cool silver-grey mist after the wine-red middle');
    assert.ok(await page.getByRole('heading', { name: 'Board', exact: true }).isVisible());
    await page.screenshot({ path: `${output}/${name}-board.png` });
    const layers = await page.evaluate(() => ({
      background: Number(getComputedStyle(document.querySelector('.site-background')).zIndex),
      earth: Number(getComputedStyle(document.querySelector('[data-globe-stage]')).zIndex),
      events: Number(getComputedStyle(document.querySelector('#events')).zIndex),
      transparent: getComputedStyle(document.querySelector('#events')).backgroundColor,
      pointerEvents: getComputedStyle(document.querySelector('.site-background')).pointerEvents,
      overflow: document.documentElement.scrollWidth > innerWidth,
      backgrounds: document.querySelectorAll('.site-background').length,
    }));
    assert.ok(layers.background < layers.earth && layers.earth < layers.events);
    assert.equal(layers.transparent, 'rgba(0, 0, 0, 0)'); assert.equal(layers.pointerEvents, 'none');
    assert.equal(layers.overflow, false); assert.equal(layers.backgrounds, 1);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await scroll(layout.events.top - 80);
    const still = await pixels();
    await page.waitForTimeout(650);
    assert.equal((await pixels()).hash, still.hash, 'reduced motion holds the fog and stars still');
    await page.screenshot({ path: `${output}/${name}-reduced.png` });
    results.push({ name, home, aboutTop, aboutBottom, events, board, parallaxMatches: matches, layers });
    await page.close();
  }
  assert.deepEqual(errors, []);
  await writeFile(`${output}/results.json`, JSON.stringify({ results, errors }, null, 2));
  console.log('PASS: desktop/tablet/mobile black Home and upper About, gradual palette, animated red fog, stars, slower parallax, Board grey, foreground layers, reduced motion and no overflow.');
} finally { await browser.close(); }
