// Prints whether the chatgpt.com tab on CDP :9240 is logged in (no cookies printed).
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
const browser = await chromium.connectOverCDP(`http://localhost:${process.env.CDP_PORT ?? 9240}`);
const page = browser.contexts().flatMap((c) => c.pages()).find((p) => p.url().includes('chatgpt.com'));
if (!page) { console.log('no chatgpt.com tab'); process.exit(1); }
await page.waitForLoadState('domcontentloaded');
await page.waitForTimeout(3000);
const loginBtn = await page.getByRole('button', { name: /^Log in$/ }).count();
console.log(loginBtn ? 'LOGGED OUT (login wall)' : 'LOGGED IN', '-', page.url());
await browser.close().catch(() => {});
