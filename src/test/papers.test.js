// Validates the bundled previous-year papers in public/papers with the same importer the app uses.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { parseCsvText, validateRows } from '../lib/csv';
import { PRESET_CONFIGS } from '../lib/examConfigs';
import { scoreAttempt } from '../lib/scoring';
import { newAttempt, setAnswer } from '../lib/attemptEngine';

const ROOT = process.cwd();
const cfg = (id) => structuredClone(PRESET_CONFIGS.find((c) => c.id === id));

// file, preset, question count
const PAPERS = [
  ['jee_barch/jee_barch_2022.csv', 'jee-barch-2022-2024', 80],
  ['jee_barch/jee_barch_2023.csv', 'jee-barch-2022-2024', 80],
  ['jee_barch/jee_barch_2024.csv', 'jee-barch-2022-2024', 80],
  ['jee_barch/jee_barch_2025.csv', 'jee-barch-2026', 75],
  ['nift/nift_bdes_2022.csv', 'nift-bdes-2027', 100],
  ['nift/nift_bdes_2023.csv', 'nift-bdes-2027', 100],
  ['nift/nift_bdes_2024.csv', 'nift-bdes-2027', 100],
  ['nift/nift_bdes_2025.csv', 'nift-bdes-2027', 100],
  ['nift/nift_bdes_2026.csv', 'nift-bdes-2027', 100],
];

const load = (file, id) => {
  const parsed = parseCsvText(readFileSync(`${ROOT}/public/papers/${file}`, 'utf8'));
  return { parsed, result: validateRows(parsed, cfg(id)) };
};

describe('bundled previous-year papers', () => {
  it.each(PAPERS)('%s imports with no errors', (file, id, count) => {
    const { parsed, result } = load(file, id);
    expect(result.errors).toEqual([]);
    expect(result.questions).toHaveLength(count);
    expect(parsed.parseErrors).toEqual([]);
    // only flagged-for-verification and known pattern notes may warn; never unknown columns or missing images
    const bad = result.warnings.filter((w) => /unknown column|was not uploaded|differs from the exam scheme|official pattern/i.test(w.msg));
    expect(bad).toEqual([]);
    const ids = result.questions.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(PAPERS)('%s: every question has a key and every image exists', (file, id) => {
    const { parsed, result } = load(file, id);
    for (const q of result.questions) {
      expect(q.bonus || (q.correct && q.correct.length > 0), q.id).toBeTruthy();
      const refs = [q.image, ...q.options.map((o) => o.text)].filter((v) => v && v.startsWith('/papers/'));
      for (const ref of refs) expect(existsSync(`${ROOT}/public${ref}`), `${q.id}: ${ref}`).toBe(true);
    }
    for (const r of parsed.rows) {
      expect(r.year, r.question_id).toMatch(/^20(2[2-6])$/);
      expect(r.source_url, r.question_id).toMatch(/^https:\/\//);
      expect(['no', ''].includes(r.needs_verification) || r.needs_verification.startsWith('yes'), r.question_id).toBe(true);
    }
  });
});

describe('attempt limit (JEE B.Arch 2022–2024: any 5 of 10 numericals)', () => {
  it('scores only the first 5 answered numericals and caps the maximum', () => {
    const config = cfg('jee-barch-2022-2024');
    const { result } = load('jee_barch/jee_barch_2023.csv', 'jee-barch-2022-2024');
    const test = { id: 't', name: 'T', config, questions: result.questions, images: {}, durationOverrides: {} };
    const nums = test.questions.filter((q) => q.type === 'NUMERICAL' && !q.bonus);
    let a = newAttempt(test, 'a', 0);
    for (const q of nums.slice(0, 7)) a = setAnswer(a, q.id, String(q.correct[0].min));
    const r = scoreAttempt(test, a);
    const statuses = nums.slice(0, 7).map((q) => r.perQuestion[q.id].status);
    expect(statuses.filter((s) => s === 'correct')).toHaveLength(5);
    expect(statuses.filter((s) => s === 'not_considered')).toHaveLength(2);
    expect(r.maxScore).toBe(300);
    expect(r.sections.find((s) => s.name === 'Mathematics').score).toBe(20);
  });
});
