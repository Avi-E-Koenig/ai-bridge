// Plain headed Chromium (NOT Playwright-launched, so Google sign-in isn't blocked as "automated")
// with a persistent profile + CDP on :9240 so read-page.mjs can attach.
// Usage: node scripts/browser.mjs [url]
// Second, independent browser for a parallel session: CDP_PORT=9223 BROWSER_PROFILE=.browser-profile-9223
// (copy .browser-profile there first so it's logged in), and run the other scripts with the same CDP_PORT.
import { createRequire } from 'node:module';
import { execSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));

const port = process.env.CDP_PORT ?? '9240';
const profile = path.resolve(import.meta.dirname, '..', process.env.BROWSER_PROFILE ?? '.browser-profile-9240');
const args = process.argv.slice(2);
const url = args.find((a) => !a.startsWith('--')) ?? 'https://chatgpt.com/';

// WebGL (Figma's canvas needs it). A plain spawn gets none: Playwright's own launch adds
// --enable-unsafe-swiftshader, we don't. On WSL2 (/dev/dxg) use the real GPU through Mesa's d3d12
// driver; SwiftShader stays as the software fallback.
// Opt-in with --gpu (for Figma): on some starts the d3d12 path leaves the window frame unpainted.
const wslGpu = args.includes('--gpu') && existsSync('/dev/dxg') && existsSync('/usr/lib/wsl/lib');
const gpuArgs = [
  '--enable-unsafe-swiftshader',
  ...(wslGpu ? ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] : []),
];
const env = wslGpu
  ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') }
  : process.env;

const proc = spawn(chromium.executablePath(), [
  `--user-data-dir=${profile}`,
  `--remote-debugging-port=${port}`,
  '--no-first-run',
  '--no-default-browser-check',
  ...gpuArgs,
  url,
], { stdio: 'ignore', env });

console.log(`Browser open at ${url} (CDP :${port}). Close the window to exit.`);
proc.on('exit', (code) => process.exit(code ?? 0));
