import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  
  console.log('Navigating to http://127.0.0.1:3000/?opened=1 ...');
  await page.goto('http://127.0.0.1:3000/?opened=1', { waitUntil: 'commit', timeout: 10000 });
  await page.waitForTimeout(2500);

  const containerInfo = await page.evaluate(() => {
    const el = document.querySelector('div.relative.h-\\[300vh\\]');
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return { top: rect.top + window.scrollY, height: rect.height };
  });

  console.log('Container top:', containerInfo?.top);

  if (!containerInfo) {
    console.error('Container not found!');
    await browser.close();
    return;
  }

  // Capture 1: Right when Zoom Parallax starts sticking
  await page.evaluate(y => {
    if (window.__lenis) {
      window.__lenis.start();
      window.__lenis.scrollTo(y, { immediate: true });
    }
    window.scrollTo(0, y);
  }, containerInfo.top);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'C:/Users/user/.gemini/antigravity/brain/bee21652-ad17-4952-bbf8-05b795cf1c64/zoom_seq_01_entrance.png' });

  // Capture 2: 30% through the scroll
  await page.evaluate(y => {
    if (window.__lenis) {
      window.__lenis.start();
      window.__lenis.scrollTo(y, { immediate: true });
    }
    window.scrollTo(0, y);
  }, containerInfo.top + 600);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'C:/Users/user/.gemini/antigravity/brain/bee21652-ad17-4952-bbf8-05b795cf1c64/zoom_seq_02_expanding.png' });

  // Capture 3: 65% through the scroll
  await page.evaluate(y => {
    if (window.__lenis) {
      window.__lenis.start();
      window.__lenis.scrollTo(y, { immediate: true });
    }
    window.scrollTo(0, y);
  }, containerInfo.top + 1300);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'C:/Users/user/.gemini/antigravity/brain/bee21652-ad17-4952-bbf8-05b795cf1c64/zoom_seq_03_deep_immersion.png' });

  // Capture 4: 95% through the scroll (full screen hero center image)
  await page.evaluate(y => {
    if (window.__lenis) {
      window.__lenis.start();
      window.__lenis.scrollTo(y, { immediate: true });
    }
    window.scrollTo(0, y);
  }, containerInfo.top + 1800);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'C:/Users/user/.gemini/antigravity/brain/bee21652-ad17-4952-bbf8-05b795cf1c64/zoom_seq_04_fullscreen_center.png' });

  await browser.close();
  console.log('Screenshots captured successfully!');
})();
