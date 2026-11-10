import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://localhost:3002/?opened=1', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);

  const containerInfo = await page.evaluate(() => {
    const el = document.querySelector('div.relative.h-\\[300vh\\]');
    const rect = el.getBoundingClientRect();
    return { top: rect.top + window.scrollY, height: rect.height };
  });

  console.log('Container:', containerInfo);

  for (const progress of [0, 0.2, 0.4, 0.6, 0.8, 1.0]) {
    const targetY = containerInfo.top + progress * (containerInfo.height - 900);
    await page.evaluate(y => {
      if (window.__lenis) {
        window.__lenis.scrollTo(y, { immediate: true });
      } else {
        window.scrollTo(0, y);
      }
    }, targetY);
    await page.waitForTimeout(400);

    const states = await page.evaluate(() => {
      const motions = Array.from(document.querySelectorAll('div.relative.h-\\[300vh\\] [style*="scale"]'));
      return motions.map((m, i) => {
        const box = m.querySelector('div');
        return {
          i,
          transform: m.style.transform,
          rect: box ? box.getBoundingClientRect() : null
        };
      });
    });
    console.log(`Progress ${progress} at Y=${targetY}:`);
    console.log(states[0]); // Center image
  }

  await browser.close();
})();
