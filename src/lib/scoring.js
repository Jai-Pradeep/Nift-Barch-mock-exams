// Scoring engine. Uses only data stored on the test (questions carry their own marks/negative,
// seeded from the exam pattern), so editing a pattern later never changes old results.
// Offline parts (Drawing Test, CAT) are never scored.

export const hasAnswer = (ans) => ans !== null && ans !== undefined && String(ans).trim() !== '';

/** 'correct' | 'incorrect' | 'unanswered' | 'manual' | 'bonus' (scoreAttempt may also give 'not_considered') */
export function evaluate(q, ans, tolerance = 0) {
  if (q.bonus) return 'bonus';
  if (!hasAnswer(ans)) return 'unanswered';
  switch (q.type) {
    case 'SUBJECTIVE':
      return 'manual';
    case 'MCQ':
      return q.correct.includes(String(ans)) ? 'correct' : 'incorrect';
    case 'MSQ': {
      const given = String(ans).split(',').filter(Boolean).sort().join(',');
      return given === [...q.correct].sort().join(',') ? 'correct' : 'incorrect';
    }
    case 'NUMERICAL': {
      const v = Number(String(ans).trim());
      if (!Number.isFinite(v)) return 'incorrect';
      return q.correct.some((r) => v >= r.min - tolerance && v <= r.max + tolerance) ? 'correct' : 'incorrect';
    }
    default:
      return 'incorrect';
  }
}

export function scoreAttempt(test, attempt) {
  const tol = test.config.numericalTolerance || 0;
  const manual = attempt.manualMarks || {};
  const perQuestion = {};
  const sectionMap = new Map();
  // A section may set attemptLimit, e.g. { NUMERICAL: 5 } for "attempt any 5 of 10": only the first N
  // answered questions of that type (in paper order) are evaluated, and only N count towards the maximum.
  const limitFor = (q) => {
    const sec = test.config.blocks?.[q.blockIndex]?.sections?.find((x) => x.name === q.section);
    return sec?.attemptLimit?.[q.type] ?? null;
  };
  const usedAttempts = {};
  const seenOfType = {};
  const totals = { score: 0, maxScore: 0, correct: 0, incorrect: 0, unanswered: 0, manualPending: 0, manualScored: 0, bonus: 0, attempted: 0 };

  for (const q of test.questions) {
    const ans = attempt.responses?.[q.id]?.answer ?? null;
    let status = evaluate(q, ans, tol);
    const limit = limitFor(q);
    const limKey = `${q.blockIndex}::${q.section}::${q.type}`;
    let countsToMax = true;
    if (limit != null) {
      seenOfType[limKey] = (seenOfType[limKey] || 0) + 1;
      countsToMax = seenOfType[limKey] <= limit;
      if (status === 'correct' || status === 'incorrect') {
        usedAttempts[limKey] = (usedAttempts[limKey] || 0) + 1;
        if (usedAttempts[limKey] > limit) status = 'not_considered';
      }
    }
    let awarded = 0;
    if (status === 'correct' || status === 'bonus') awarded = q.marks;
    else if (status === 'incorrect') awarded = -q.negative;
    else if (status === 'manual') awarded = manual[q.id] ?? null;

    perQuestion[q.id] = { status, awarded, timeMs: attempt.qTimeMs?.[q.id] || 0 };

    const key = `${q.blockIndex}::${q.section}`;
    if (!sectionMap.has(key))
      sectionMap.set(key, { blockIndex: q.blockIndex, name: q.section, total: 0, score: 0, maxScore: 0, correct: 0, incorrect: 0, unanswered: 0, manualPending: 0, bonus: 0, timeMs: 0 });
    const s = sectionMap.get(key);

    for (const t of [totals, s]) {
      if (countsToMax) t.maxScore += q.marks;
      if (awarded != null) t.score += awarded;
      if (status === 'correct') t.correct++;
      else if (status === 'incorrect') t.incorrect++;
      else if (status === 'unanswered') t.unanswered++;
      else if (status === 'bonus') t.bonus++;
      else if (status === 'manual' && awarded == null) t.manualPending++;
    }
    if (status === 'manual' && awarded != null) totals.manualScored++;
    if (hasAnswer(ans)) totals.attempted++;
    s.total++;
    s.timeMs += perQuestion[q.id].timeMs;
  }

  const acc = (c, i) => (c + i ? Math.round((c / (c + i)) * 1000) / 10 : null);
  const sections = [...sectionMap.values()].map((s) => ({ ...s, score: round2(s.score), accuracy: acc(s.correct, s.incorrect) }));

  return {
    ...totals,
    score: round2(totals.score),
    total: test.questions.length,
    accuracy: acc(totals.correct, totals.incorrect),
    timeSpentMs: attempt.timeSpentMs || 0,
    sections,
    perQuestion,
    offline: (test.config.offline || []).map((o) => ({ name: o.name, maxMarks: o.maxMarks ?? null, status: 'Not evaluated' })),
  };
}

const round2 = (n) => Math.round(n * 100) / 100;
