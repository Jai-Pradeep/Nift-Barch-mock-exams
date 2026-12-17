import { fmtMinutes } from '../lib/format';

/** Compact description of an exam pattern: timed CBT parts, sections, marking, offline parts. */
export default function PatternSummary({ config, durationFor }) {
  return (
    <div className="pattern">
      <table className="grid compact">
        <thead>
          <tr><th>Part</th><th>Mode</th><th>Time</th><th>Section</th><th>Question types</th><th>Questions</th><th>Marking</th></tr>
        </thead>
        <tbody>
          {config.blocks.map((b, bi) => {
            const secs = b.sections.length ? b.sections : [{ name: '(from CSV)', ...config.defaultSection }];
            return secs.map((s, si) => (
              <tr key={`${bi}-${si}`}>
                {si === 0 && <td rowSpan={secs.length}>{b.name}</td>}
                {si === 0 && <td rowSpan={secs.length}>Computer-based</td>}
                {si === 0 && <td rowSpan={secs.length}>{fmtMinutes(durationFor ? durationFor(bi) : b.durationMin)}</td>}
                <td>{s.name}</td>
                <td>{s.allowedTypes.join(', ')}</td>
                <td>{s.expectedQuestions ?? (b.expectedQuestions && si === 0 ? `${b.expectedQuestions} total` : 'varies')}</td>
                <td>+{s.marks} / −{s.negative}</td>
              </tr>
            ));
          })}
          {(config.offline || []).map((o) => (
            <tr key={o.name} className="offline-row">
              <td>{o.name}</td>
              <td>Offline (pen &amp; paper)</td>
              <td>{fmtMinutes(o.durationMin)}{o.schedule === 'within' ? ' (within the exam window)' : ' (separate sitting)'}</td>
              <td colSpan={2}>Timer only: practise on paper</td>
              <td>{o.questions ?? '—'}</td>
              <td>Not evaluated{o.maxMarks ? ` (${o.maxMarks} marks in the real exam)` : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {config.notes && <p className="small muted">{config.notes}</p>}
      {config.source && config.source !== '—' && <p className="small muted">Source: {config.source}</p>}
    </div>
  );
}
