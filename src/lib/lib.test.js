import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseCsvText, validateRows } from './csv';
import { PRESET_CONFIGS } from './examConfigs';
import { evaluate, scoreAttempt } from './scoring';
import { parseLetters, parseNumericalKey, resolveImage } from './answers';
import {
  MAX_GAP_MS, finalizeAttempt, newAttempt, responseStatus, setAnswer, setMarked, startAttempt, startOffline, step, tick,
} from './attemptEngine';

const cfg = (id) => structuredClone(PRESET_CONFIGS.find((c) => c.id === id));
const tpl = (f) => readFileSync(`${process.cwd()}/public/templates/${f}`, 'utf8');
const validate = (text, id) => validateRows(parseCsvText(text), cfg(id));
const HEADER = 'question_id,section,question_type,question_text,option_a,option_b,option_c,option_d,correct_answer,marks,negative_marks,explanation,duration_seconds';

describe('answer keys', () => {
  it('parses letters and numerical keys', () => {
    expect(parseLetters('b')).toEqual(['B']);
    expect(parseLetters('C, a')).toEqual(['A', 'C']);
    expect(parseLetters('A|D')).toEqual(['A', 'D']);
    expect(parseLetters('X')).toBeNull();
    expect(parseNumericalKey('12')).toEqual([{ min: 12, max: 12 }]);
    expect(parseNumericalKey('2.5..2.7')).toEqual([{ min: 2.5, max: 2.7 }]);
    expect(parseNumericalKey('3|4')).toHaveLength(2);
    expect(parseNumericalKey('abc')).toBeNull();
  });
  it('resolves images', () => {
    expect(resolveImage('https://x.org/a.png')).toBe('https://x.org/a.png');
    expect(resolveImage('fig.png', { 'fig.png': 'data:image/png;base64,AA' })).toMatch(/^data:/);
    expect(resolveImage('fig.png')).toBe('/images/fig.png');
  });
});

describe('CSV templates validate cleanly against their patterns', () => {
  it.each([
    ['jee_barch_2026_sample.csv', 'jee-barch-2026', 10],
    ['nift_bdes_2027_sample.csv', 'nift-bdes-2027', 8],
    ['nift_bftech_2027_sample.csv', 'nift-bftech-2027', 7],
  ])('%s', (file, id, n) => {
    const r = validate(tpl(file), id);
    expect(r.errors).toEqual([]);
    expect(r.questions).toHaveLength(n);
  });

  it('orders by section and keeps the image reference', () => {
    const r = validate(tpl('jee_barch_2026_sample.csv'), 'jee-barch-2026');
    expect(r.questions[0].section).toBe('Mathematics');
    const img = r.questions.find((q) => q.id === 'A2');
    expect(img.imageBased).toBe(true);
    expect(img.image).toBe('/images/sample-cube.svg');
    expect(r.warnings.some((w) => /official pattern has 25/.test(w.msg))).toBe(true);
  });

  it('places B.F.Tech Section B questions in the second timed block', () => {
    const r = validate(tpl('nift_bftech_2027_sample.csv'), 'nift-bftech-2027');
    expect(r.questions.filter((q) => q.blockIndex === 1)).toHaveLength(2);
  });
});

describe('CSV validation errors', () => {
  it('reports missing columns', () => {
    const r = validate('question_id,section\n1,Mathematics', 'jee-barch-2026');
    expect(r.errors[0].msg).toMatch(/Missing required column/);
  });

  it('reports bad rows with line numbers and keeps the good ones', () => {
    const csv = [
      HEADER,
      'Q1,Mathematics,MCQ,Good one,1,2,3,4,B,,,,',
      'Q2,Mathematics,FOO,Bad type,1,2,3,4,B,,,,',
      'Q3,Drawing,MCQ,Bad section,1,2,3,4,B,,,,',
      'Q4,Mathematics,MCQ,Missing key,1,2,3,4,,,,,',
      'Q5,Mathematics,MCQ,Key not an option,1,2,,,C,,,,',
      'Q6,Mathematics,NUMERICAL,Not a number,,,,,abc,,,,',
      'Q7,Aptitude Test,NUMERICAL,Numerical not allowed in aptitude,,,,,5,,,,',
      'Q1,Mathematics,MCQ,Duplicate,1,2,3,4,A,,,,',
      'Q9,Mathematics,MCQ,Too many fields,1,2,3,4,A,,,,,,,extra',
      'Q10,Mathematics,NUMERICAL,No options needed,,,,,42,,,,',
      'Q11,Mathematics,MCQ,,1,2,3,4,A,,,,',
    ].join('\n');
    const r = validate(csv, 'jee-barch-2026');
    const byId = Object.fromEntries(r.errors.map((e) => [`${e.qid}@${e.row}`, e.msg]));
    expect(byId['Q2@3']).toMatch(/Invalid question_type/);
    expect(byId['Q3@4']).toMatch(/Unknown section "Drawing"/);
    expect(byId['Q4@5']).toMatch(/Missing correct_answer/);
    expect(byId['Q5@6']).toMatch(/empty option/);
    expect(byId['Q6@7']).toMatch(/not a number/);
    expect(byId['Q7@8']).toMatch(/not allowed/);
    expect(byId['Q1@9']).toMatch(/Duplicate/);
    expect(byId['Q9@10']).toMatch(/Malformed/);
    expect(byId['Q11@12']).toMatch(/Missing question_text/);
    expect(r.questions.map((q) => q.id).sort()).toEqual(['Q1', 'Q10']);
    expect(r.questions.find((q) => q.id === 'Q1')).toMatchObject({ marks: 4, negative: 1 });
  });

  it('accepts any section and subjective questions in custom practice', () => {
    const csv = [HEADER, 'S1,Essays,SUBJECTIVE,Describe a building,,,,,,5,,,', 'S2,Essays,MSQ,Pick primes,2,4,5,9,"A,C",2,0,,'].join('\n');
    const r = validate(csv, 'custom-practice');
    expect(r.errors).toEqual([]);
    expect(r.questions[0]).toMatchObject({ type: 'SUBJECTIVE', marks: 5, negative: 0 });
    expect(r.questions[1].correct).toEqual(['A', 'C']);
  });

  it('uses duration_seconds as a timing override', () => {
    const csv = [HEADER, 'Q1,Mathematics,MCQ,x,1,2,3,4,A,,,,1800'].join('\n');
    expect(validate(csv, 'jee-barch-2026').csvBlockDurations).toEqual({ 0: 1800 });
  });
});

function makeTest(file, id) {
  const config = cfg(id);
  return { id: 't1', name: 'T', config, questions: validate(tpl(file), id).questions, images: {}, durationOverrides: {} };
}

describe('scoring', () => {
  it('applies JEE +4/-1 to MCQ and numerical answers and skips the drawing part', () => {
    const test = makeTest('jee_barch_2026_sample.csv', 'jee-barch-2026');
    let a = startAttempt(newAttempt(test, 'a1', 0), test, 0);
    a = setAnswer(a, 'M1', 'A'); // correct +4
    a = setAnswer(a, 'M2', 'B'); // wrong -1
    a = setAnswer(a, 'M5', '210'); // correct +4
    a = setAnswer(a, 'M6', '31'); // wrong -1
    a = setMarked(setAnswer(a, 'A1', 'B'), 'A1', true); // answered & marked: still evaluated +4
    const r = scoreAttempt(test, a);
    expect(r).toMatchObject({ score: 10, maxScore: 40, correct: 3, incorrect: 2, unanswered: 5, accuracy: 60 });
    expect(r.offline).toEqual([{ name: 'Drawing Test (Part III)', maxMarks: 100, status: 'Not evaluated' }]);
    expect(r.sections.map((s) => [s.name, s.score])).toEqual([['Mathematics', 6], ['Aptitude Test', 4]]);
  });

  it('applies NIFT +1/-0.25', () => {
    const test = makeTest('nift_bdes_2027_sample.csv', 'nift-bdes-2027');
    let a = newAttempt(test, 'a', 0);
    a = setAnswer(a, 'N1', 'B');
    a = setAnswer(a, 'N2', 'A');
    expect(scoreAttempt(test, a).score).toBe(0.75);
  });

  it('evaluates MSQ, numerical ranges, subjective and bonus questions', () => {
    expect(evaluate({ type: 'MSQ', correct: ['A', 'C'] }, 'C,A')).toBe('correct');
    expect(evaluate({ type: 'MSQ', correct: ['A', 'C'] }, 'A')).toBe('incorrect');
    expect(evaluate({ type: 'NUMERICAL', correct: [{ min: 2.5, max: 2.7 }] }, '2.6')).toBe('correct');
    expect(evaluate({ type: 'NUMERICAL', correct: [{ min: 3, max: 3 }] }, '3.0')).toBe('correct');
    expect(evaluate({ type: 'SUBJECTIVE', correct: null }, 'essay')).toBe('manual');
    expect(evaluate({ type: 'MCQ', bonus: true }, null)).toBe('bonus');
  });
});

describe('timer and navigation engine', () => {
  const test = makeTest('nift_bftech_2027_sample.csv', 'nift-bftech-2027'); // 2 timed blocks: 120 + 60 min

  it('tracks palette states', () => {
    expect(responseStatus(undefined)).toBe('not_visited');
    expect(responseStatus({ visited: true })).toBe('not_answered');
    expect(responseStatus({ visited: true, answer: 'A' })).toBe('answered');
    expect(responseStatus({ visited: true, marked: true })).toBe('marked');
    expect(responseStatus({ visited: true, marked: true, answer: 'A' })).toBe('answered_marked');
  });

  it('preserves answers while navigating and wraps within a block', () => {
    let a = startAttempt(newAttempt(test, 'a', 0), test, 0);
    const first = a.currentQid;
    a = setAnswer(a, first, 'B');
    for (let i = 0; i < 5; i++) a = step(a, test, 1); // 5 questions in block A → back to first
    expect(a.currentQid).toBe(first);
    expect(a.responses[first].answer).toBe('B');
  });

  it('counts time, ignores long gaps, moves to the next block and expires', () => {
    let a = startAttempt(newAttempt(test, 'a', 0), test, 0);
    a = tick(a, test, 1000);
    expect(a.timeSpentMs).toBe(1000);
    a = tick(a, test, 1000 + MAX_GAP_MS + 1); // laptop asleep: not counted
    expect(a.timeSpentMs).toBe(1000);
    let now = 1000 + MAX_GAP_MS + 1;
    while (a.blockIndex === 0) { now += 60000; a = tick(a, test, now); }
    expect(a.blockIndex).toBe(1);
    expect(a.notice).toMatch(/Section A/);
    expect(test.questions.find((q) => q.id === a.currentQid).blockIndex).toBe(1);
    while (!a.expired) { now += 60000; a = tick(a, test, now); }
    expect(a.blockElapsedMs[1]).toBe(60 * 60000);
  });

  it('runs offline timers independently and closes "within" timers when the window ends', () => {
    const jee = makeTest('jee_barch_2026_sample.csv', 'jee-barch-2026');
    let a = startAttempt(newAttempt(jee, 'a', 0), jee, 0);
    a = startOffline(a, 0, 0);
    a = tick(a, jee, 30000);
    expect(a.offline[0]).toMatchObject({ status: 'running', elapsedMs: 30000 });
    const f = finalizeAttempt(a, jee, { auto: true, now: 31000 });
    expect(f.offline[0]).toMatchObject({ status: 'done', closedByWindow: true });
    expect(f.status).toBe('submitted');
    expect(f.result.offline[0].status).toBe('Not evaluated');
  });
});
