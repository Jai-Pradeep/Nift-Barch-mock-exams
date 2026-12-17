import { fmtClock } from '../lib/format';

/**
 * Pen & paper practice timers (JEE Drawing Test, NIFT CAT).
 * Timer only: no questions, no answers, no scoring.
 */
export default function OfflineTimers({ defs, states, onStart, onFinish, compact = false }) {
  if (!defs?.length) return null;
  return (
    <div className={`offline-strip ${compact ? 'compact' : ''}`}>
      {defs.map((d, i) => {
        const s = states[i] || { status: 'idle', elapsedMs: 0 };
        const left = d.durationMin * 60000 - s.elapsedMs;
        return (
          <div key={d.name} className={`offline-item ${s.status}`} data-testid="offline-timer">
            <span className="offline-badge">OFFLINE PRACTICE · pen &amp; paper</span>
            <span className="offline-name">{d.name}</span>
            <span className="offline-sub">
              {d.schedule === 'within' ? 'within the same exam window' : 'separate sitting'} · not evaluated
            </span>
            <span className="offline-clock">{fmtClock(left)}</span>
            {s.status === 'idle' && (
              <button className="btn small-btn" onClick={() => onStart(i)}>Start {d.name.split(' (')[0]} timer</button>
            )}
            {s.status === 'running' && (
              <button className="btn small-btn" onClick={() => onFinish(i)}>Finished early</button>
            )}
            {s.status === 'done' && (
              <span className="offline-ended">
                {s.closedByWindow
                  ? 'Exam window closed: practice period has ended.'
                  : s.finishedEarly
                    ? 'Stopped early: practice period ended.'
                    : `${d.name.split(' (')[0]} practice period has ended.`}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
