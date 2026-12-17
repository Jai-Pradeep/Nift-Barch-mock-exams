// Pure functions that move an attempt forward in time and through the exam.
// The attempt is stored in IndexedDB after every change, so a refresh resumes exactly here.

import { blockDurationMs } from './examConfigs';
import { scoreAttempt, hasAnswer } from './scoring';

// Gaps longer than this between ticks (browser closed, laptop asleep) are not counted as exam time.
// Shorter gaps (page refresh, throttled background tab) are counted, so a refresh gives no free time.
export const MAX_GAP_MS = 5 * 60 * 1000;

export const blockQuestions = (test, bi) => test.questions.filter((q) => q.blockIndex === bi);

/** Indices of timed CBT blocks that actually contain questions (empty blocks are skipped). */
export const activeBlocks = (test) => test.config.blocks.map((_, i) => i).filter((i) => blockQuestions(test, i).length > 0);

export const nextActiveBlock = (test, bi) => activeBlocks(test).find((i) => i > bi) ?? null;

export function newAttempt(test, id, now = Date.now()) {
  return {
    id,
    testId: test.id,
    createdAt: now,
    status: 'in_progress',
    phase: 'instructions', // instructions → running → done
    blockIndex: activeBlocks(test)[0] ?? 0,
    blockElapsedMs: test.config.blocks.map(() => 0),
    timeSpentMs: 0,
    lastTickAt: null,
    currentQid: null,
    responses: {}, // qid → { answer, marked, visited }
    qTimeMs: {},
    offline: (test.config.offline || []).map(() => ({ status: 'idle', elapsedMs: 0, lastTickAt: null })),
    manualMarks: {},
    result: null,
    submittedAt: null,
    autoSubmitted: false,
    notice: null,
  };
}

const visit = (responses, qid) => ({ ...responses, [qid]: { answer: null, marked: false, ...responses[qid], visited: true } });

export function goTo(a, qid) {
  return { ...a, currentQid: qid, responses: visit(a.responses, qid) };
}

export function enterBlock(a, test, bi, notice = null) {
  const first = blockQuestions(test, bi)[0];
  return goTo({ ...a, blockIndex: bi, notice }, first.id);
}

export function startAttempt(a, test, now = Date.now()) {
  return enterBlock({ ...a, phase: 'running', lastTickAt: now }, test, a.blockIndex);
}

export function setAnswer(a, qid, answer) {
  const value = hasAnswer(answer) ? String(answer) : null;
  return { ...a, responses: { ...a.responses, [qid]: { ...a.responses[qid], visited: true, answer: value } } };
}

export function setMarked(a, qid, marked) {
  return { ...a, responses: { ...a.responses, [qid]: { ...a.responses[qid], visited: true, marked } } };
}

/** Move to the next/previous question inside the current block (wraps around, like the NTA interface). */
export function step(a, test, dir) {
  const qs = blockQuestions(test, a.blockIndex);
  const i = qs.findIndex((q) => q.id === a.currentQid);
  const next = qs[(i + dir + qs.length) % qs.length];
  return goTo(a, next.id);
}

/** 'not_visited' | 'not_answered' | 'answered' | 'marked' | 'answered_marked' */
export function responseStatus(r) {
  if (!r || !r.visited) return 'not_visited';
  const ans = hasAnswer(r.answer);
  if (r.marked) return ans ? 'answered_marked' : 'marked';
  return ans ? 'answered' : 'not_answered';
}

export function statusCounts(a, questions) {
  const c = { not_visited: 0, not_answered: 0, answered: 0, marked: 0, answered_marked: 0 };
  for (const q of questions) c[responseStatus(a.responses[q.id])]++;
  return c;
}

function gap(last, now) {
  if (last == null) return 0;
  const d = now - last;
  return d < 0 || d > MAX_GAP_MS ? 0 : d;
}

/** Advance offline (pen & paper) practice timers. Independent of the CBT timer. */
export function tickOffline(offline, defs, now) {
  return offline.map((o, i) => {
    if (o.status !== 'running') return o;
    const total = defs[i].durationMin * 60000;
    const elapsedMs = Math.min(total, o.elapsedMs + gap(o.lastTickAt, now));
    return { ...o, elapsedMs, lastTickAt: now, status: elapsedMs >= total ? 'done' : 'running' };
  });
}

export function startOffline(a, i, now = Date.now()) {
  const offline = a.offline.map((o, j) => (j === i && o.status === 'idle' ? { ...o, status: 'running', lastTickAt: now } : o));
  return { ...a, offline };
}

export function finishOffline(a, i) {
  return { ...a, offline: a.offline.map((o, j) => (j === i ? { ...o, status: 'done', finishedEarly: o.status === 'running' } : o)) };
}

/** One clock tick of the running exam. Sets `expired` when the final block runs out of time. */
export function tick(a, test, now = Date.now()) {
  if (a.phase !== 'running') return a;
  const d = gap(a.lastTickAt, now);
  const blockElapsedMs = [...a.blockElapsedMs];
  blockElapsedMs[a.blockIndex] += d;
  let n = {
    ...a,
    lastTickAt: now,
    timeSpentMs: a.timeSpentMs + d,
    blockElapsedMs,
    qTimeMs: a.currentQid ? { ...a.qTimeMs, [a.currentQid]: (a.qTimeMs[a.currentQid] || 0) + d } : a.qTimeMs,
    offline: tickOffline(a.offline, test.config.offline || [], now),
  };
  if (blockElapsedMs[a.blockIndex] >= blockDurationMs(test, a.blockIndex)) {
    blockElapsedMs[a.blockIndex] = blockDurationMs(test, a.blockIndex);
    const nb = nextActiveBlock(test, a.blockIndex);
    if (nb == null) n = { ...n, expired: true };
    else n = enterBlock(n, test, nb, `Time for "${test.config.blocks[a.blockIndex].name}" is over. You are now in "${test.config.blocks[nb].name}".`);
  }
  return n;
}

export const remainingMs = (a, test) => Math.max(0, blockDurationMs(test, a.blockIndex) - a.blockElapsedMs[a.blockIndex]);

/** Submit the current block early and move on (multi-block exams such as NIFT B.F.Tech). */
export function submitBlock(a, test) {
  const nb = nextActiveBlock(test, a.blockIndex);
  if (nb == null) return a;
  return enterBlock(a, test, nb, `"${test.config.blocks[a.blockIndex].name}" submitted. You are now in "${test.config.blocks[nb].name}".`);
}

export function finalizeAttempt(a, test, { auto = false, now = Date.now() } = {}) {
  let n = a.phase === 'running' ? tick({ ...a, phase: 'running' }, test, now) : a;
  // When the exam window closes on time, pen & paper parts that share the window close with it.
  if (auto) {
    n = {
      ...n,
      offline: n.offline.map((o, i) =>
        test.config.offline[i].schedule === 'within' && o.status === 'running' ? { ...o, status: 'done', closedByWindow: true } : o),
    };
  }
  n = { ...n, status: 'submitted', phase: 'done', submittedAt: now, autoSubmitted: auto, expired: false, notice: null };
  return { ...n, result: scoreAttempt(test, n) };
}
