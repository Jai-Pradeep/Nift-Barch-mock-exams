import { useCallback, useEffect, useRef, useState } from 'react';
import { db } from '../lib/db';
import { navigate } from '../lib/nav';
import { TYPE_LABELS, blockDurationMs } from '../lib/examConfigs';
import {
  activeBlocks, blockQuestions, finalizeAttempt, finishOffline, goTo, nextActiveBlock, remainingMs,
  responseStatus, setAnswer, setMarked, startAttempt, startOffline, statusCounts, step, submitBlock, tick,
} from '../lib/attemptEngine';
import { fmtClock, fmtMinutes } from '../lib/format';
import { QuestionStem } from '../components/QuestionContent';
import AnswerInput from '../components/AnswerInput';
import OfflineTimers from '../components/OfflineTimers';
import PatternSummary from '../components/PatternSummary';

export const STATUS_LABELS = {
  not_visited: 'Not Visited',
  not_answered: 'Not Answered',
  answered: 'Answered',
  marked: 'Marked for Review',
  answered_marked: 'Answered & Marked for Review (will be evaluated)',
};

export default function ExamRunner({ attemptId }) {
  const [test, setTest] = useState(null);
  const [att, setAtt] = useState(null);
  const [missing, setMissing] = useState(false);
  const [dialog, setDialog] = useState(null); // 'submit' | 'block'
  const [agreed, setAgreed] = useState(false);
  const attRef = useRef(null);
  const testRef = useRef(null);
  const submitting = useRef(false);

  // Single source of truth is attRef; every change is persisted to IndexedDB immediately.
  const update = useCallback((fn) => {
    const cur = attRef.current;
    const next = fn(cur);
    if (next === cur) return;
    attRef.current = next;
    setAtt(next);
    db.put('attempts', next);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const a = await db.get('attempts', attemptId);
      if (!a) return setMissing(true);
      if (a.status === 'submitted') return navigate(`/result/${a.id}`);
      const t = await db.get('tests', a.testId);
      if (!t) return setMissing(true);
      if (cancelled) return;
      testRef.current = t;
      setTest(t);
      attRef.current = a;
      setAtt(a);
      if (a.phase === 'running') update((x) => tick(x, t, Date.now())); // count a short reload gap
    })();
    return () => { cancelled = true; };
  }, [attemptId, update]);

  const running = att?.phase === 'running';

  // Clock
  useEffect(() => {
    if (!running) return undefined;
    const iv = setInterval(() => update((a) => tick(a, testRef.current, Date.now())), 1000);
    return () => clearInterval(iv);
  }, [running, update]);

  const doSubmit = useCallback(async (auto) => {
    if (submitting.current) return;
    submitting.current = true;
    const final = finalizeAttempt(attRef.current, testRef.current, { auto });
    attRef.current = final;
    await db.put('attempts', final);
    navigate(`/result/${final.id}`);
  }, []);

  // Auto-submit when the last timed part runs out
  useEffect(() => { if (att?.expired) doSubmit(true); }, [att?.expired, doSubmit]);

  // Warn before closing / refreshing (answers are saved anyway, but the timer should not be abandoned by accident)
  useEffect(() => {
    if (!running) return undefined;
    const h = (e) => {
      db.put('attempts', attRef.current);
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [running]);

  if (missing) return <div className="page"><p>This attempt no longer exists. <a href="#/">Back to library</a></p></div>;
  if (!att || !test) return <div className="page"><p>Loading…</p></div>;

  const cfg = test.config;
  const offlineDefs = cfg.offline || [];
  const offline = (
    <OfflineTimers
      defs={offlineDefs} states={att.offline}
      onStart={(i) => update((a) => startOffline(a, i))}
      onFinish={(i) => { if (window.confirm('Stop this offline practice timer?')) update((a) => finishOffline(a, i)); }}
    />
  );

  // ---------- Instructions ----------
  if (att.phase === 'instructions') {
    const blocks = activeBlocks(test);
    return (
      <div className="exam">
        <ExamHeader test={test} />
        <div className="instructions">
          <h2>General Instructions</h2>
          <PatternSummary config={{ ...cfg, blocks: cfg.blocks.filter((_, i) => blocks.includes(i)) }} durationFor={(bi) => blockDurationMs(test, blocks[bi]) / 60000} />
          <ol>
            <li>The clock on the top right counts down the time left. When it reaches zero the test is <b>submitted automatically</b>.</li>
            {blocks.length > 1 && (
              <li>This test has {blocks.length} separately timed parts ({blocks.map((b) => `${cfg.blocks[b].name}: ${fmtMinutes(blockDurationMs(test, b) / 60000)}`).join('; ')}). When a part's time ends, or you submit it, you move to the next part and <b>cannot go back</b>.</li>
            )}
            <li>Selecting an option, or typing a value, <b>saves your response straight away</b>. Use <b>Save &amp; Next</b> to move on, or <b>Clear Response</b> to remove an answer.</li>
            <li><b>Mark for Review &amp; Next</b> flags a question to revisit. An answered question marked for review <b>is still evaluated</b>.</li>
            <li>Use the section tabs and the question palette on the right to jump to any question in the current part.</li>
            <li>For numerical-value questions, enter the number with the on-screen keypad or the keyboard.</li>
            {offlineDefs.length > 0 && (
              <li>
                <b>Offline sections</b> ({offlineDefs.map((o) => o.name).join(', ')}) are pen-and-paper only. Their timers stay at the top of the screen.
                Start a timer when you begin that part on paper. These parts are <b>not evaluated</b> here and never block the computer-based questions.
              </li>
            )}
            <li>Your answers and the timer are saved continuously. If the page is refreshed by mistake, the test resumes where you left off.</li>
          </ol>
          <div className="legend-demo">
            {Object.entries(STATUS_LABELS).map(([k, label]) => (
              <div key={k} className="legend-row"><span className={`pal-btn ${k}`}>1</span> {label}</div>
            ))}
          </div>
          <label className="agree">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /> I have read and understood the instructions.
          </label>
          <div>
            <button className="btn primary big" disabled={!agreed} onClick={() => update((a) => startAttempt(a, test))}>I am ready to begin</button>{' '}
            <a href="#/" className="btn">Back to library</a>
          </div>
        </div>
      </div>
    );
  }

  // ---------- Running ----------
  const bi = att.blockIndex;
  const qs = blockQuestions(test, bi);
  const q = qs.find((x) => x.id === att.currentQid) || qs[0];
  const qIndex = qs.indexOf(q);
  const resp = att.responses[q.id] || {};
  const sections = [...new Set(qs.map((x) => x.section))];
  const secQs = qs.filter((x) => x.section === q.section);
  const left = remainingMs(att, test);
  const isLastBlock = nextActiveBlock(test, bi) == null;
  const blocks = activeBlocks(test);
  const counts = statusCounts(att, qs);

  const saveNext = () => update((a) => step(setMarked(a, q.id, false), test, 1));
  const markNext = () => update((a) => step(setMarked(a, q.id, true), test, 1));
  const clear = () => update((a) => setAnswer(a, q.id, null));

  return (
    <div className="exam">
      <ExamHeader test={test}>
        <div className={`timer-box ${left < 5 * 60000 ? 'low' : ''}`} data-testid="cbt-timer">
          <div className="lbl">{blocks.length > 1 ? cfg.blocks[bi].name : 'Time Left'}</div>
          <div className="clock">{fmtClock(left)}</div>
        </div>
      </ExamHeader>
      {offline}
      {att.notice && (
        <div className="notice">
          {att.notice} <button className="btn small-btn" onClick={() => update((a) => ({ ...a, notice: null }))}>OK</button>
        </div>
      )}

      <div className="exam-body">
        <div className="q-area">
          <div className="sec-tabs">
            {blocks.length > 1 && blocks.map((b) => (
              <span key={b} className={`part-tab ${b === bi ? 'cur' : b < bi ? 'past' : 'future'}`}>
                {cfg.blocks[b].name}{b < bi ? ' (submitted)' : b > bi ? ' (locked)' : ''}
              </span>
            ))}
            <div className="tabs">
              {sections.map((s) => (
                <button
                  key={s} className={`sec-tab ${s === q.section ? 'active' : ''}`}
                  onClick={() => update((a) => goTo(a, qs.find((x) => x.section === s).id))}
                >{s}</button>
              ))}
            </div>
          </div>

          <div className="q-head">
            <span className="q-no">Question {qIndex + 1}</span>
            <span className="muted">{TYPE_LABELS[q.type]}</span>
            <span className="marks">Marks: <b className="good">+{q.marks}</b>{q.type !== 'SUBJECTIVE' && <> / <b className="bad">−{q.negative}</b></>}</span>
          </div>

          <div className="q-scroll">
            <QuestionStem q={q} images={test.images} />
            <AnswerInput key={q.id} q={q} answer={resp.answer ?? null} images={test.images} onChange={(v) => update((a) => setAnswer(a, q.id, v))} />
          </div>

          <div className="q-actions">
            <div className="left">
              <button className="btn save" onClick={saveNext}>Save &amp; Next</button>
              <button className="btn mark" onClick={markNext}>Mark for Review &amp; Next</button>
              <button className="btn" onClick={clear}>Clear Response</button>
            </div>
            <div className="right">
              <button className="btn" onClick={() => update((a) => step(a, test, -1))}>&laquo; Back</button>
              <button className="btn" onClick={() => update((a) => step(a, test, 1))}>Next &raquo;</button>
              {!isLastBlock && <button className="btn warn-btn" onClick={() => setDialog('block')}>Submit {cfg.blocks[bi].name}</button>}
              <button className="btn submit" onClick={() => setDialog('submit')}>Submit Test</button>
            </div>
          </div>
        </div>

        <aside className="palette-area">
          <div className="candidate"><div className="avatar" /><div>Candidate<br /><b>Practice</b></div></div>
          <div className="legend">
            {Object.entries(STATUS_LABELS).map(([k, label]) => (
              <div key={k} className="legend-row"><span className={`pal-btn ${k}`}>{counts[k]}</span> <span className="small">{label}</span></div>
            ))}
          </div>
          <div className="pal-title">{q.section}</div>
          <div className="palette">
            {secQs.map((x) => (
              <button
                key={x.id} title={`${STATUS_LABELS[responseStatus(att.responses[x.id])]}`}
                className={`pal-btn ${responseStatus(att.responses[x.id])} ${x.id === q.id ? 'current' : ''}`}
                onClick={() => update((a) => goTo(a, x.id))}
              >{qs.indexOf(x) + 1}</button>
            ))}
          </div>
        </aside>
      </div>

      {dialog && (
        <SubmitDialog
          test={test} att={att} final={dialog === 'submit'}
          onCancel={() => setDialog(null)}
          onConfirm={() => {
            setDialog(null);
            if (dialog === 'submit') doSubmit(false);
            else update((a) => submitBlock(a, test));
          }}
        />
      )}
    </div>
  );
}

function ExamHeader({ test, children }) {
  return (
    <header className="exam-head">
      <div className="exam-title">
        <div className="t1">{test.config.name}</div>
        <div className="t2">{test.name}</div>
      </div>
      {children}
    </header>
  );
}

function SubmitDialog({ test, att, final, onCancel, onConfirm }) {
  const blocks = final ? activeBlocks(test).filter((b) => b >= att.blockIndex) : [att.blockIndex];
  const rows = [];
  for (const b of blocks) {
    const qs = blockQuestions(test, b);
    for (const s of [...new Set(qs.map((q) => q.section))]) {
      const c = statusCounts(att, qs.filter((q) => q.section === s));
      rows.push({ key: `${b}-${s}`, s, total: qs.filter((q) => q.section === s).length, ...c });
    }
  }
  const pendingOffline = (test.config.offline || []).filter((_, i) => att.offline[i]?.status === 'running');
  return (
    <div className="modal-bg" role="dialog" aria-modal="true">
      <div className="modal">
        <h2>{final ? 'Submit test?' : `Submit ${test.config.blocks[att.blockIndex].name}?`}</h2>
        <table className="grid compact">
          <thead>
            <tr><th>Section</th><th>Total</th><th>Answered</th><th>Not answered</th><th>Marked</th><th>Answered &amp; marked</th><th>Not visited</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}><td>{r.s}</td><td>{r.total}</td><td>{r.answered}</td><td>{r.not_answered}</td><td>{r.marked}</td><td>{r.answered_marked}</td><td>{r.not_visited}</td></tr>
            ))}
          </tbody>
        </table>
        {final ? (
          <p>Once submitted, you cannot change your answers.</p>
        ) : (
          <p>You cannot return to this part after submitting it. Time left in this part is forfeited.</p>
        )}
        {final && pendingOffline.length > 0 && (
          <p className="small muted">Offline timer(s) still running ({pendingOffline.map((o) => o.name).join(', ')}) carry on on the results page.</p>
        )}
        <div className="modal-actions">
          <button className="btn" onClick={onCancel}>No, go back</button>
          <button className="btn submit" onClick={onConfirm}>Yes, submit</button>
        </div>
      </div>
    </div>
  );
}
