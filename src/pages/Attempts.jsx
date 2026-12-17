import { useEffect, useState } from 'react';
import { db, attemptsForTest } from '../lib/db';
import { navigate } from '../lib/nav';
import { scoreAttempt } from '../lib/scoring';
import { fmtDate, fmtDuration } from '../lib/format';
import { startNewAttempt } from './Library';

export default function Attempts({ testId }) {
  const [test, setTest] = useState(null);
  const [attempts, setAttempts] = useState([]);

  const load = async () => {
    setTest(await db.get('tests', testId));
    setAttempts(await attemptsForTest(testId));
  };
  useEffect(() => { load(); }, [testId]);

  if (!test) return <p>Loading… (or the test was deleted: <a href="#/">library</a>)</p>;

  const done = attempts.filter((a) => a.status === 'submitted').map((a) => ({ ...a, r: scoreAttempt(test, a) }));
  const sectionNames = [...new Set(test.questions.map((q) => q.section))];
  const best = done.reduce((m, a) => Math.max(m, a.r.score), -Infinity);

  const remove = async (a) => {
    if (!window.confirm('Delete this attempt?')) return;
    await db.del('attempts', a.id);
    load();
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Attempts: {test.name}</h1>
          <div className="muted small">{test.config.name} · {test.questions.length} questions</div>
        </div>
        <button className="btn primary" onClick={() => startNewAttempt(test)}>New attempt</button>
      </div>

      {attempts.length === 0 && <p>No attempts yet.</p>}

      {done.length > 0 && (
        <table className="grid">
          <thead>
            <tr>
              <th>#</th><th>Submitted</th><th>Score</th><th>Correct</th><th>Incorrect</th><th>Unanswered</th><th>Accuracy</th><th>Time</th>
              {sectionNames.map((s) => <th key={s}>{s}</th>)}
              <th>Change</th><th></th>
            </tr>
          </thead>
          <tbody>
            {done.map((a, i) => {
              const prev = done[i - 1];
              const delta = prev ? Math.round((a.r.score - prev.r.score) * 100) / 100 : null;
              return (
                <tr key={a.id} className={a.r.score === best ? 'best' : ''}>
                  <td>{i + 1}</td>
                  <td className="small">{fmtDate(a.submittedAt)}{a.autoSubmitted ? ' (auto)' : ''}</td>
                  <td><b>{a.r.score}</b> / {a.r.maxScore}{a.r.manualPending ? <div className="warn-text small">{a.r.manualPending} to mark</div> : null}</td>
                  <td className="good">{a.r.correct}</td>
                  <td className="bad">{a.r.incorrect}</td>
                  <td>{a.r.unanswered}</td>
                  <td>{a.r.accuracy == null ? '—' : `${a.r.accuracy}%`}</td>
                  <td>{fmtDuration(a.r.timeSpentMs)}</td>
                  {sectionNames.map((s) => {
                    const sec = a.r.sections.find((x) => x.name === s);
                    return <td key={s}>{sec ? `${sec.score}/${sec.maxScore}` : '—'}</td>;
                  })}
                  <td className={delta > 0 ? 'good' : delta < 0 ? 'bad' : ''}>{delta == null ? '—' : delta > 0 ? `+${delta}` : delta}</td>
                  <td className="actions">
                    <button className="btn small-btn" onClick={() => navigate(`/result/${a.id}`)}>Review</button>
                    <button className="btn small-btn danger" onClick={() => remove(a)}>Delete</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {attempts.filter((a) => a.status === 'in_progress').map((a) => (
        <p key={a.id}>
          In-progress attempt started {fmtDate(a.createdAt)}, {fmtDuration(a.timeSpentMs)} used.{' '}
          <button className="btn primary small-btn" onClick={() => navigate(`/exam/${a.id}`)}>Resume</button>{' '}
          <button className="btn small-btn danger" onClick={() => remove(a)}>Discard</button>
        </p>
      ))}
    </div>
  );
}
