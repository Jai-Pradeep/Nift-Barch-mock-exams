import { useCallback, useEffect, useRef, useState } from 'react';
import { db } from '../lib/db';
import { navigate } from '../lib/nav';
import { scoreAttempt } from '../lib/scoring';
import { TYPE_LABELS } from '../lib/examConfigs';
import { finishOffline, startOffline, tickOffline } from '../lib/attemptEngine';
import { formatNumericalKey } from '../lib/answers';
import { fmtDate, fmtDuration } from '../lib/format';
import { QuestionStem, OptionsReadOnly } from '../components/QuestionContent';
import OfflineTimers from '../components/OfflineTimers';
import { startNewAttempt } from './Library';

const STATUS_TEXT = {
  correct: 'Correct', incorrect: 'Incorrect', unanswered: 'Not answered', manual: 'Manual evaluation', bonus: 'Bonus (dropped question)',
  not_considered: 'Not considered (over the attempt limit)',
};

function yourAnswerText(q, ans) {
  if (ans == null || ans === '') return '—';
  if (q.type === 'MSQ') return ans.split(',').join(', ');
  return ans;
}

function keyText(q) {
  if (q.bonus) return 'Dropped: full marks to all';
  if (q.type === 'NUMERICAL') return formatNumericalKey(q.correct);
  if (q.type === 'SUBJECTIVE') return q.correct || '(no model answer given)';
  return q.correct.join(q.type === 'MSQ' ? ', ' : ' or ');
}

export default function Results({ attemptId }) {
  const [att, setAtt] = useState(null);
  const [test, setTest] = useState(null);
  const [filter, setFilter] = useState('all');
  const attRef = useRef(null);

  const update = useCallback((fn) => {
    const next = fn(attRef.current);
    attRef.current = next;
    setAtt(next);
    db.put('attempts', next);
  }, []);

  useEffect(() => {
    (async () => {
      const a = await db.get('attempts', attemptId);
      if (!a) return;
      const t = await db.get('tests', a.testId);
      attRef.current = a;
      setAtt(a);
      setTest(t);
    })();
  }, [attemptId]);

  const offlineRunning = att?.offline?.some((o) => o.status === 'running');
  useEffect(() => {
    if (!offlineRunning || !test) return undefined;
    const iv = setInterval(() => update((a) => ({ ...a, offline: tickOffline(a.offline, test.config.offline, Date.now()) })), 1000);
    return () => clearInterval(iv);
  }, [offlineRunning, test, update]);

  if (!att) return <p>Loading… (or this attempt does not exist: <a href="#/">library</a>)</p>;
  if (!test) return <p>The test for this attempt was deleted. <a href="#/">Back to library</a></p>;
  if (att.status !== 'submitted') {
    return <p>This attempt has not been submitted yet. <a href={`#/exam/${att.id}`}>Resume it</a></p>;
  }

  const r = scoreAttempt(test, att);

  const setManual = (qid, raw, max) => {
    update((a) => {
      const manualMarks = { ...a.manualMarks };
      if (raw === '') delete manualMarks[qid];
      else {
        const n = Number(raw);
        if (!Number.isFinite(n)) return a;
        manualMarks[qid] = Math.max(0, Math.min(max, n));
      }
      const n2 = { ...a, manualMarks };
      return { ...n2, result: scoreAttempt(test, n2) };
    });
  };

  const shown = test.questions.filter((q) => filter === 'all' || r.perQuestion[q.id].status === filter);

  return (
    <div className="results">
      <div className="page-head">
        <div>
          <h1>Result: {test.name}</h1>
          <div className="muted small">{test.config.name} · submitted {fmtDate(att.submittedAt)}{att.autoSubmitted ? ' · auto-submitted (time over)' : ''}</div>
        </div>
        <div>
          <button className="btn" onClick={() => navigate(`/attempts/${test.id}`)}>All attempts</button>{' '}
          <button className="btn primary" onClick={() => startNewAttempt(test)}>Re-attempt</button>
        </div>
      </div>

      <div className="stats">
        <Stat label="Score" value={`${r.score} / ${r.maxScore}`} big />
        <Stat label="Correct" value={r.correct} cls="good" />
        <Stat label="Incorrect" value={r.incorrect} cls="bad" />
        <Stat label="Unanswered" value={r.unanswered} />
        <Stat label="Accuracy" value={r.accuracy == null ? '—' : `${r.accuracy}%`} />
        <Stat label="Time spent" value={fmtDuration(r.timeSpentMs)} />
        {r.bonus > 0 && <Stat label="Bonus" value={r.bonus} />}
        {(r.manualPending > 0 || r.manualScored > 0) && <Stat label="Manual pending" value={r.manualPending} cls={r.manualPending ? 'warn-text' : ''} />}
      </div>
      {r.manualPending > 0 && <p className="warn-text small">The score leaves out {r.manualPending} subjective answer(s) that you have not marked yet. Mark them below.</p>}

      <h2>Section-wise performance</h2>
      <table className="grid">
        <thead>
          <tr><th>Section</th><th>Questions</th><th>Correct</th><th>Incorrect</th><th>Unanswered</th><th>Score</th><th>Accuracy</th><th>Time</th></tr>
        </thead>
        <tbody>
          {r.sections.map((s) => (
            <tr key={`${s.blockIndex}-${s.name}`}>
              <td>{s.name}{test.config.blocks.length > 1 && <div className="muted small">{test.config.blocks[s.blockIndex].name}</div>}</td>
              <td>{s.total}</td><td className="good">{s.correct}</td><td className="bad">{s.incorrect}</td><td>{s.unanswered}{s.manualPending ? ` (+${s.manualPending} pending)` : ''}</td>
              <td><b>{s.score}</b> / {s.maxScore}</td><td>{s.accuracy == null ? '—' : `${s.accuracy}%`}</td><td>{fmtDuration(s.timeMs)}</td>
            </tr>
          ))}
          {(test.config.offline || []).map((o) => (
            <tr key={o.name} className="offline-row">
              <td>{o.name} <span className="offline-tag">offline</span></td>
              <td>{o.questions ?? '—'}</td>
              <td colSpan={4}><b>Not evaluated</b>: pen &amp; paper practice, left out of the score{o.maxMarks ? ` (worth ${o.maxMarks} marks in the real exam)` : ''}</td>
              <td colSpan={2}>—</td>
            </tr>
          ))}
        </tbody>
      </table>

      {(test.config.offline || []).length > 0 && (
        <>
          <h3>Offline practice timers</h3>
          <OfflineTimers
            compact defs={test.config.offline} states={att.offline}
            onStart={(i) => update((a) => startOffline(a, i))}
            onFinish={(i) => update((a) => finishOffline(a, i))}
          />
        </>
      )}

      <h2>Question-wise review</h2>
      <div className="filters">
        {['all', 'correct', 'incorrect', 'unanswered', 'manual', 'not_considered'].filter((f) => f !== 'not_considered' || Object.values(r.perQuestion).some((p) => p.status === f)).map((f) => (
          <button key={f} className={`btn small-btn ${filter === f ? 'primary' : ''}`} onClick={() => setFilter(f)}>
            {f === 'all' ? `All (${test.questions.length})` : `${STATUS_TEXT[f]} (${Object.values(r.perQuestion).filter((p) => p.status === f).length})`}
          </button>
        ))}
      </div>
      {shown.map((q) => {
        const p = r.perQuestion[q.id];
        const ans = att.responses[q.id]?.answer ?? null;
        const sel = ans && (q.type === 'MCQ' || q.type === 'MSQ') ? ans.split(',') : [];
        const n = test.questions.indexOf(q) + 1;
        return (
          <div key={q.id} className={`review-q st-${p.status}`}>
            <div className="review-head">
              <b>Q{n}</b> <span className="muted small">{q.id} · {q.section} · {TYPE_LABELS[q.type]}</span>
              <span className={`tag st-${p.status}`}>{STATUS_TEXT[p.status]}</span>
              <span className="small">Marks: {p.awarded == null ? 'not marked yet' : p.awarded > 0 ? `+${p.awarded}` : p.awarded}</span>
              <span className="muted small">Time: {fmtDuration(p.timeMs)}</span>
            </div>
            <QuestionStem q={q} images={test.images} />
            <OptionsReadOnly q={q} images={test.images} selected={sel} showCorrect />
            <div className="small"><b>Your answer:</b> <span className="pre">{yourAnswerText(q, ans)}</span></div>
            <div className="small"><b>{q.type === 'SUBJECTIVE' ? 'Model answer' : 'Correct answer'}:</b> <span className="pre">{keyText(q)}</span></div>
            {q.explanation && <div className="small explanation"><b>Explanation:</b> <span className="pre">{q.explanation}</span></div>}
            {q.meta?.needsVerification && <div className="small warn-text">Needs verification: {q.meta.needsVerification}</div>}
            {q.type === 'SUBJECTIVE' && ans && (
              <div className="manual">
                <label>Award marks (0 to {q.marks}):{' '}
                  <input
                    type="number" min="0" max={q.marks} step="0.5" aria-label={`Manual marks for ${q.id}`}
                    value={att.manualMarks?.[q.id] ?? ''} onChange={(e) => setManual(q.id, e.target.value, q.marks)}
                  />
                </label>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Stat({ label, value, cls = '', big = false }) {
  return (
    <div className={`stat ${big ? 'big' : ''}`}>
      <div className="stat-label">{label}</div>
      <div className={`stat-value ${cls}`} data-testid={`stat-${label.toLowerCase().replace(/\s+/g, '-')}`}>{value}</div>
    </div>
  );
}
