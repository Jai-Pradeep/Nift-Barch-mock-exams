import { useEffect, useState } from 'react';
import { db, uid } from '../lib/db';
import { navigate } from '../lib/nav';
import { deleteTestWithAttempts } from '../lib/store';
import { FAMILY_LABELS, blockDurationMs } from '../lib/examConfigs';
import { activeBlocks, newAttempt } from '../lib/attemptEngine';
import { fmtDate, fmtDuration, fmtMinutes } from '../lib/format';

export function testDurationLabel(test) {
  const cbt = activeBlocks(test).reduce((s, i) => s + blockDurationMs(test, i), 0);
  const parts = [`CBT ${fmtDuration(cbt)}`];
  for (const o of test.config.offline || []) parts.push(`${o.name.split(' (')[0]} ${fmtMinutes(o.durationMin)} (offline)`);
  return parts.join(' · ');
}

export async function startNewAttempt(test) {
  const a = newAttempt(test, uid('a'));
  await db.put('attempts', a);
  navigate(`/exam/${a.id}`);
}

export default function Library() {
  const [tests, setTests] = useState(null);
  const [attempts, setAttempts] = useState([]);

  const load = async () => {
    setTests((await db.all('tests')).sort((a, b) => b.createdAt - a.createdAt));
    setAttempts(await db.all('attempts'));
  };
  useEffect(() => { load(); }, []);

  if (!tests) return <p>Loading…</p>;

  const remove = async (t) => {
    if (!window.confirm(`Delete "${t.name}" and all its attempts? This cannot be undone.`)) return;
    await deleteTestWithAttempts(t.id);
    load();
  };

  const restart = async (t, inProgress) => {
    if (!window.confirm('Discard the in-progress attempt and start again?')) return;
    await db.del('attempts', inProgress.id);
    startNewAttempt(t);
  };

  return (
    <div>
      <div className="page-head">
        <h1>Test library</h1>
        <a className="btn primary" href="#/create">+ Create test from CSV</a>
      </div>
      {tests.length === 0 ? (
        <div className="empty">
          <p>No tests yet.</p>
          <p>Create one by uploading a CSV. Sample templates are on the <a href="#/create">Create test</a> page.</p>
        </div>
      ) : (
        <table className="grid">
          <thead>
            <tr>
              <th>Test</th><th>Exam format</th><th>Questions</th><th>Sections</th><th>Duration</th><th>Created</th><th>Status</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {tests.map((t) => {
              const mine = attempts.filter((a) => a.testId === t.id);
              const inProgress = mine.find((a) => a.status === 'in_progress');
              const done = mine.filter((a) => a.status === 'submitted');
              const best = done.reduce((m, a) => (m == null || a.result.score > m ? a.result.score : m), null);
              const sections = [...new Set(t.questions.map((q) => q.section))];
              return (
                <tr key={t.id}>
                  <td><strong>{t.name}</strong></td>
                  <td>{FAMILY_LABELS[t.config.family] || t.config.family}<div className="muted small">{t.config.name}</div></td>
                  <td>{t.questions.length}</td>
                  <td className="small">
                    {sections.join(', ')}
                    {(t.config.offline || []).map((o) => <div key={o.name} className="offline-tag">{o.name}: offline, timer only</div>)}
                  </td>
                  <td className="small">{testDurationLabel(t)}</td>
                  <td className="small">{fmtDate(t.createdAt)}</td>
                  <td className="small">
                    {inProgress && <div className="tag warn">In progress</div>}
                    {done.length > 0 ? (
                      <div>Attempted {done.length}× · best {best} / {done[0].result.maxScore}</div>
                    ) : !inProgress && <div className="muted">Not attempted</div>}
                  </td>
                  <td className="actions">
                    {inProgress ? (
                      <>
                        <button className="btn primary" onClick={() => navigate(`/exam/${inProgress.id}`)}>Resume</button>
                        <button className="btn" onClick={() => restart(t, inProgress)}>Restart</button>
                      </>
                    ) : (
                      <button className="btn primary" onClick={() => startNewAttempt(t)}>Start test</button>
                    )}
                    <button className="btn" onClick={() => navigate(`/attempts/${t.id}`)} disabled={mine.length === 0}>Attempts</button>
                    <button className="btn danger" onClick={() => remove(t)}>Delete</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
