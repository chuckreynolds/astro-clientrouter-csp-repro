// Repeats one navigation N times per browser and counts how often astro:page-load
// fires before the inline module script has run.
import { spawn } from 'node:child_process';
import { chromium, firefox, webkit } from 'playwright';

const mode = process.env.CSP ?? 'header';
const target = process.env.TARGET ?? '/fast/';
const runs = Number(process.env.RUNS ?? 20);
const port = 4500 + Math.floor(Math.random() * 400);
const server = spawn('node', ['serve.mjs'], { env: { ...process.env, CSP: mode, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((resolve) => server.stdout.once('data', resolve));
for (const [name, type] of Object.entries({ chromium, firefox, webkit })) {
  const browser = await type.launch();
  let early = 0, violations = 0;
  for (let i = 0; i < runs; i++) {
    const page = await browser.newPage();
    await page.goto(`http://localhost:${port}/`);
    await page.waitForFunction(() => window.__log?.length > 0);
    await page.click(`a[href="${target}"]`);
    await page.waitForFunction((t) => window.__log.includes(`page-load ${t}`), target);
    await page.waitForTimeout(200);
    const { log, csp } = await page.evaluate(() => ({ log: window.__log.slice(1), csp: window.__csp }));
    if (log[0] === `page-load ${target}`) early += 1;
    if (csp.length) violations += 1;
    await page.close();
  }
  console.log(`CSP=${mode} ${name.padEnd(8)} ${target}: page-load before the inline module in ${early}/${runs}; runs with a violation: ${violations}/${runs}`);
  await browser.close();
}
server.kill();
