// Send a message to the open ChatGPT tab (CDP :9240) and print the reply.
// Usage: node scripts/chatgpt-send.mjs <file-with-message>   (--read: only print the last reply)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
const browser = await chromium.connectOverCDP(`http://localhost:${process.env.CDP_PORT ?? 9240}`);
const page = browser.contexts().flatMap((c) => c.pages()).find((p) => p.url().includes('chatgpt.com'));
if (!page) throw new Error('no chatgpt.com tab');
const thread = page.locator('.thread-scroll-container').first();
const lastReply = async () => { const t = await thread.innerText(); const i = t.lastIndexOf('ChatGPT said:'); return i < 0 ? '' : t.slice(i + 13).trim(); };
const arg = process.argv[2];
if (arg && arg !== '--read') {
  const before = await lastReply();
  const box = page.locator('[contenteditable="true"][aria-label*="ChatGPT"], #prompt-textarea').first();
  await box.click();
  await box.fill(fs.readFileSync(arg, 'utf8').trim());
  await page.keyboard.press('Enter');
  // Done when a new reply's text is unchanged for 30s (GPT pauses while searching).
  let last = '', stable = 0;
  for (let i = 0; i < 300 && stable < 15; i++) {
    await page.waitForTimeout(2000);
    const now = await lastReply();
    stable = now && now !== before && now === last ? stable + 1 : 0;
    last = now;
  }
}
console.log(await lastReply());
await browser.close().catch(() => {});
