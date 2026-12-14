// For each CSP mode, browser and target page: load /, follow a link with the
// ClientRouter, wait for astro:page-load, then report the event order and any
// CSP violations.
import { spawn } from 'node:child_process';
import { chromium, firefox, webkit } from 'playwright';

const modes = (process.env.MODES ?? 'none,header,header-data,meta').split(',');
const browsers = { chromium, firefox, webkit };
const targets = ['/fast/', '/slow/', '/none/'];
let port = 4400;

for (const mode of modes) {
  port += 1;
  const server = spawn('node', ['serve.mjs'], { env: { ...process.env, CSP: mode, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve) => server.stdout.once('data', resolve));
  for (const [name, type] of Object.entries(browsers)) {
    const browser = await type.launch();
    for (const target of targets) {
      const page = await browser.newPage();
      await page.goto(`http://localhost:${port}/`);
      await page.waitForFunction(() => window.__log?.length > 0);
      await page.click(`a[href="${target}"]`);
      await page.waitForFunction((t) => window.__log.includes(`page-load ${t}`), target);
      await page.waitForTimeout(400);
      const { log, csp } = await page.evaluate(() => ({ log: window.__log.slice(1), csp: window.__csp }));
      console.log(`${mode.padEnd(11)} ${name.padEnd(8)} ${target.padEnd(7)} order: ${log.join(' > ').padEnd(48)} violations: ${csp.length ? csp.join(', ') : 'none'}`);
      await page.close();
    }
    await browser.close();
  }
  server.kill();
}
