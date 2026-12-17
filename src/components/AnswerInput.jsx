import { OptionText } from './QuestionContent';

const NUM_RE = /^-?\d*\.?\d*$/;

/** Answer controls for one question. Every change is saved immediately by the parent. */
export default function AnswerInput({ q, answer, onChange, images }) {
  if (q.type === 'MCQ') {
    return (
      <div className="opts" role="radiogroup">
        {q.options.map((o) => (
          <label key={o.key} className={`opt ${answer === o.key ? 'sel' : ''}`}>
            <input type="radio" name={`q-${q.id}`} checked={answer === o.key} onChange={() => onChange(o.key)} />
            <span className="opt-key">({o.key})</span> <OptionText text={o.text} images={images} />
          </label>
        ))}
      </div>
    );
  }

  if (q.type === 'MSQ') {
    const sel = answer ? answer.split(',') : [];
    const toggle = (k) => {
      const next = sel.includes(k) ? sel.filter((x) => x !== k) : [...sel, k];
      onChange(next.sort().join(','));
    };
    return (
      <div className="opts">
        <div className="muted small">Select all correct options.</div>
        {q.options.map((o) => (
          <label key={o.key} className={`opt ${sel.includes(o.key) ? 'sel' : ''}`}>
            <input type="checkbox" checked={sel.includes(o.key)} onChange={() => toggle(o.key)} />
            <span className="opt-key">({o.key})</span> <OptionText text={o.text} images={images} />
          </label>
        ))}
      </div>
    );
  }

  if (q.type === 'NUMERICAL') {
    const v = answer ?? '';
    const set = (next) => { if (NUM_RE.test(next)) onChange(next); };
    const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', '-'];
    return (
      <div className="numeric">
        <input
          className="num-input" type="text" inputMode="decimal" value={v} aria-label="Numerical answer"
          placeholder="Enter your answer" onChange={(e) => set(e.target.value.trim())}
        />
        <div className="keypad">
          <button type="button" className="kp wide" onClick={() => set(v.slice(0, -1))}>Backspace</button>
          {keys.map((k) => (
            <button
              type="button" key={k} className="kp"
              onClick={() => set(k === '-' ? (v.startsWith('-') ? v.slice(1) : `-${v}`) : v + k)}
            >{k}</button>
          ))}
          <button type="button" className="kp wide" onClick={() => onChange('')}>Clear All</button>
        </div>
        <div className="muted small">Enter the numerical value. JEE Main asks for an integer, rounded off to the nearest integer.</div>
      </div>
    );
  }

  // SUBJECTIVE
  return (
    <div>
      <textarea
        className="subjective" rows={8} value={answer ?? ''} aria-label="Your answer"
        placeholder="Type your answer. It is evaluated manually after submission."
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
