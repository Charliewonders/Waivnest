import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
export const base = process.env.BASE ?? 'http://localhost:3000';
export const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
export const launch = () => chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--no-sandbox', '--headless=new', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
export const problems = [];
export const ok = (pass, what) => { console.log(`${pass ? 'pass' : 'FAIL'}  ${what}`); if (!pass) problems.push(what); };
export function watch(page, name) {
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|WebGL/.test(m.text()) && !/status of 404/.test(m.text())) ok(false, `${name}: console ${m.text().slice(0, 200)}`); });
  page.on('pageerror', (e) => ok(false, `${name}: ${e.message}`));
}
export const finish = async (b) => { await b.close(); console.log(problems.length ? `\n${problems.length} problems` : '\nall good'); process.exit(problems.length ? 1 : 0); };
