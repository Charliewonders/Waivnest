import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import tiny from '@/lib/blur.json';
import { model } from '@/lib/model';

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : [p]; });
const read = (p: string) => readFileSync(p, 'utf8');
const pages = files('src').filter((f) => /\.(tsx?|css)$/.test(f));
const papers = ['../README.md', '../notebook/README.md', '../notebook/build.py', ...files('../docs').filter((f) => f.endsWith('.md'))];
const m = model.metrics as Record<string, number>;

describe('the site, the documents and the notebook tell one story', () => {
  it('quotes the numbers of the model that is running', () => {
    expect(model.trainedOn).toBe('petfinder');
    const rows = model.rows.toLocaleString('en-US'), held = `RM ${m.fund_stretch!.toFixed(2)}`, cover = `RM ${Math.round(m.fund_cover_cost!)}`, grant = `RM ${Math.round(m.fund_grant_cost!)}`;
    for (const p of ['../README.md', '../docs/WRITEUP.md', '../notebook/README.md']) for (const n of [rows, held, cover, grant]) expect(read(p), p).toContain(n);
    for (const p of ['../docs/WRITEUP.md', '../notebook/README.md']) for (const n of [m.fee_effect!, m.fee_high!]) expect(read(p), p).toContain(`${(n * 100).toFixed(1)} points`);
  });
  it('never says that a covered fee is known to speed up an adoption', () => {
    expect(m.fee_low).toBeLessThan(0); // if new data changes this, the words have to be looked at again
    const claims = [...pages, ...papers].flatMap((p) => read(p).split(/(?<=[.?!])\s|\n/).filter((line) =>
      /(cover|fee)/i.test(line) && /(speeds?|slows?) (up|it|an?|adoption)|faster|sooner|more likely to be adopted|adoptions rose/i.test(line) && !/\bnot?\b|never|cannot|whether|asked if|\?|speed_|in case/i.test(line)).map((line) => `${p}: ${line.slice(0, 200)}`));
    expect(claims).toEqual([]);
    // The film asks the question out loud and answers that we do not claim it.
    const asked = 'Does a covered fee get a pet home sooner? The listings don\'t show that, so we don\'t claim it.';
    for (const p of [...pages, ...papers]) expect(read(p).replace(asked, ''), p).not.toMatch(/(gift|money|donor) (has |have )?(helped|got|brought) [^.\n]{0,40}home|gets? (a pet|pets) home/i);
  });
  it('uses plain words, and no sparkles', () => {
    // The film asks the question out loud and answers that we do not claim it.
    const asked = 'Does a covered fee get a pet home sooner? The listings don\'t show that, so we don\'t claim it.';
    for (const p of [...pages, ...papers]) expect(read(p).replace(asked, ''), p).not.toMatch(/seamless|\bunlock|effortless|supercharg|\belevate|game.chang|cutting.edge|sparkle|\u2728/i);
  });
  it('has a blurred picture for every photo it ships', () => {
    for (const f of readdirSync('public/pets')) expect(tiny).toHaveProperty([`/pets/${f}`]);
    for (const f of Object.keys(tiny)) expect(existsSync(`public${f}`)).toBe(true);
  });
});
