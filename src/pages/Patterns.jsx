import { useEffect, useState } from 'react';
import { db } from '../lib/db';
import { loadConfigs, restorePreset } from '../lib/store';
import { FAMILY_LABELS, PRESET_CONFIGS, validateConfigShape } from '../lib/examConfigs';
import PatternSummary from '../components/PatternSummary';

export default function Patterns() {
  const [configs, setConfigs] = useState([]);
  const [selId, setSelId] = useState(null);
  const [text, setText] = useState('');
  const [problems, setProblems] = useState([]);
  const [msg, setMsg] = useState('');

  const reload = async (keepId) => {
    const list = await loadConfigs();
    setConfigs(list);
    const id = keepId && list.some((c) => c.id === keepId) ? keepId : list[0]?.id;
    select(list, id);
  };
  const select = (list, id) => {
    setSelId(id);
    const c = list.find((x) => x.id === id);
    setText(c ? JSON.stringify(c, null, 2) : '');
    setProblems([]);
  };
  useEffect(() => { reload(); }, []);

  const sel = configs.find((c) => c.id === selId);
  const isPreset = PRESET_CONFIGS.some((p) => p.id === selId);

  const parse = () => {
    try {
      const obj = JSON.parse(text);
      const p = validateConfigShape(obj);
      setProblems(p);
      return p.length ? null : obj;
    } catch (e) {
      setProblems([`Invalid JSON: ${e.message}`]);
      return null;
    }
  };

  const save = async () => {
    const obj = parse();
    if (!obj) return;
    if (obj.id !== selId && configs.some((c) => c.id === obj.id)) return setProblems([`Another pattern already uses id "${obj.id}"`]);
    if (obj.id !== selId && !isPreset) await db.del('configs', selId);
    await db.put('configs', obj);
    setMsg(`Saved "${obj.name}".`);
    reload(obj.id);
  };

  const duplicate = async () => {
    const obj = parse();
    if (!obj) return;
    const copy = { ...obj, id: `${obj.id}-copy-${Date.now().toString(36)}`, name: `${obj.name} (copy)`, builtIn: false };
    await db.put('configs', copy);
    setMsg(`Created "${copy.name}". Edit it below.`);
    reload(copy.id);
  };

  const remove = async () => {
    if (!window.confirm(`Delete pattern "${sel.name}"? Existing tests keep their own copy.`)) return;
    await db.del('configs', selId);
    setMsg('Deleted.');
    reload();
  };

  const restore = async () => {
    if (!window.confirm('Restore the built-in defaults for this pattern? Your edits to it will be lost.')) return;
    await restorePreset(selId);
    setMsg('Restored defaults.');
    reload(selId);
  };

  return (
    <div>
      <h1>Exam patterns</h1>
      <p className="small muted">
        Patterns set the timed parts, sections, allowed question types, marking scheme and offline (pen &amp; paper) timers.
        Edit them when an exam year or programme differs. Each test keeps a copy of the pattern it was created with, so edits only affect tests created afterwards.
      </p>
      <div className="patterns">
        <ul className="pattern-list">
          {configs.map((c) => (
            <li key={c.id}>
              <button className={`link ${c.id === selId ? 'active' : ''}`} onClick={() => { setMsg(''); select(configs, c.id); }}>
                {c.name}<div className="muted small">{FAMILY_LABELS[c.family] || c.family}{c.builtIn ? ' · built-in' : ' · custom'}</div>
              </button>
            </li>
          ))}
        </ul>
        <div className="pattern-edit">
          {sel && <PatternSummary config={sel} />}
          <details>
            <summary>Field reference</summary>
            <ul className="small">
              <li><code>blocks</code>: computer-based parts, taken in order, each with its own timer (<code>durationMin</code>). A part with no questions in a test is skipped.</li>
              <li><code>sections[].allowedTypes</code>: any of MCQ, MSQ, NUMERICAL, SUBJECTIVE. <code>marks</code> / <code>negative</code>: defaults when the CSV leaves them blank. <code>aliases</code>: other names accepted in the CSV <code>section</code> column.</li>
              <li><code>expectedQuestions</code> / <code>expectedByType</code>: the official counts. A CSV that differs gets a warning, not an error.</li>
              <li><code>offline</code>: pen &amp; paper parts: timer only, never scored. <code>schedule</code>: "within" (shares the CBT window, like the JEE Drawing Test) or "separate" (own sitting, like the NIFT CAT).</li>
              <li><code>numericalTolerance</code>: absolute tolerance when checking numerical answers. <code>dynamicSections</code>: accept any section name from the CSV (uses <code>defaultSection</code>).</li>
            </ul>
          </details>
          <textarea className="json" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} aria-label="Pattern JSON" />
          {problems.length > 0 && <ul className="bad small">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
          {msg && <p className="good small">{msg}</p>}
          <div className="row">
            <button className="btn primary" onClick={save}>Save</button>{' '}
            <button className="btn" onClick={duplicate}>Duplicate</button>{' '}
            {isPreset ? <button className="btn" onClick={restore}>Restore defaults</button> : sel && <button className="btn danger" onClick={remove}>Delete</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
