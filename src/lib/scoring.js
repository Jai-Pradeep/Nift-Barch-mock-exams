// Scoring engine. Uses only data stored on the test (questions carry their own marks/negative,
// seeded from the exam pattern), so editing a pattern later never changes old results.
// Offline parts (Drawing Test, CAT) are never scored.

export const hasAnswer = (ans) => ans !== null && ans !== undefined && String(ans).trim() !== '';

/** 'correct' | 'incorrect' | 'unanswered' | 'manual' | 'bonus' */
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
  const totals = { score: 0, maxScore: 0, correct: 0, incorrect: 0, unanswered: 0, manualPending: 0, manualScored: 0, bonus: 0, attempted: 0 };

  for (const q of test.questions) {
    const ans = attempt.responses?.[q.id]?.answer ?? null;
    const status = evaluate(q, ans, tol);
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
      t.maxScore += q.marks;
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
