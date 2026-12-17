import { useEffect, useMemo, useState } from 'react';
import { db, uid } from '../lib/db';
import { navigate } from '../lib/nav';
import { loadConfigs } from '../lib/store';
import { parseCsvText, validateRows, CSV_COLUMNS } from '../lib/csv';
import { FAMILY_LABELS, TYPE_LABELS } from '../lib/examConfigs';
import { formatNumericalKey } from '../lib/answers';
import { readFileDataUrl, readFileText, fmtMinutes } from '../lib/format';
import { QuestionStem, OptionsReadOnly } from '../components/QuestionContent';
import PatternSummary from '../components/PatternSummary';

export const TEMPLATES = [
  { file: 'jee_barch_2026_sample.csv', label: 'JEE Main B.Arch (Paper 2A): sample' },
  { file: 'nift_bdes_2027_sample.csv', label: 'NIFT B.Des GAT: sample' },
  { file: 'nift_bftech_2027_sample.csv', label: 'NIFT B.F.Tech GAT (Sections A + B): sample' },
  { file: 'blank_template.csv', label: 'Blank template (header only)' },
];

export function answerKeyText(q) {
  if (q.bonus) return `${q.correctRaw.toUpperCase()} (full marks to all)`;
  if (q.type === 'NUMERICAL') return formatNumericalKey(q.correct);
  if (q.type === 'SUBJECTIVE') return q.correct ? `Model answer: ${q.correct}` : 'Manual evaluation';
  return q.correct.join(q.type === 'MSQ' ? ', ' : ' or ');
}

export default function CreateTest() {
  const [configs, setConfigs] = useState([]);
  const [configId, setConfigId] = useState('');
  const [name, setName] = useState('');
  const [csv, setCsv] = useState(null); // { fileName, text }
  const [images, setImages] = useState({});
  const [overrides, setOverrides] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadConfigs().then((list) => { setConfigs(list); setConfigId((id) => id || list[0]?.id || ''); });
  }, []);

  const config = configs.find((c) => c.id === configId);

  const result = useMemo(() => {
    if (!csv || !config) return null;
    return validateRows(parseCsvText(csv.text), config, { imageNames: new Set(Object.keys(images)) });
  }, [csv, config, images]);

  const usedBlocks = useMemo(
    () => (result && config ? config.blocks.map((_, i) => i).filter((i) => result.questions.some((q) => q.blockIndex === i)) : []),
    [result, config],
  );

  const blockMinutes = (i) => {
    if (overrides[i] !== undefined && overrides[i] !== '') return Number(overrides[i]);
    if (result?.csvBlockDurations[i]) return Math.round((result.csvBlockDurations[i] / 60) * 100) / 100;
    return config.blocks[i].durationMin;
  };

  const onCsv = async (e) => {
    const f = e.target.files[0];
    if (!f) return setCsv(null);
    setCsv({ fileName: f.name, text: await readFileText(f) });
    if (!name) setName(f.name.replace(/\.csv$/i, '').replace(/[_-]+/g, ' '));
  };

  const onImages = async (e) => {
    const out = {};
    for (const f of e.target.files) out[f.name] = await readFileDataUrl(f);
    setImages(out);
  };

  const durationsValid = usedBlocks.every((i) => blockMinutes(i) > 0);
  const canSave = result && result.errors.length === 0 && result.questions.length > 0 && name.trim() && durationsValid && !saving;

  const save = async () => {
    setSaving(true);
    const durationOverrides = {};
    for (const i of usedBlocks) if (blockMinutes(i) !== config.blocks[i].durationMin) durationOverrides[i] = blockMinutes(i);
    const test = {
      id: uid('t'),
      name: name.trim(),
      createdAt: Date.now(),
      configId: config.id,
      config: structuredClone(config),
      questions: result.questions,
      images,
      durationOverrides,
      sourceFile: csv.fileName,
    };
    await db.put('tests', test);
    navigate('/');
  };

  const families = [...new Set(configs.map((c) => c.family))];

  return (
    <div className="create">
      <h1>Create a test from CSV</h1>

      <section className="card">
        <h2>1. Exam format</h2>
        <select value={configId} onChange={(e) => setConfigId(e.target.value)} aria-label="Exam format">
          {families.map((f) => (
            <optgroup key={f} label={FAMILY_LABELS[f] || f}>
              {configs.filter((c) => c.family === f).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </optgroup>
          ))}
        </select>{' '}
        <a href="#/patterns" className="small">Edit exam patterns</a>
        {config && <PatternSummary config={config} />}
      </section>

      <section className="card">
        <h2>2. Test name</h2>
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. JEE B.Arch Mock 1" aria-label="Test name" className="wide" />
      </section>

      <section className="card">
        <h2>3. Upload CSV</h2>
        <div className="row">
          <label>Questions CSV: <input type="file" accept=".csv,text/csv" onChange={onCsv} aria-label="CSV file" /></label>
        </div>
        <div className="row">
          <label>Images (optional; refer to them by file name in <code>image_url</code> or an option):{' '}
            <input type="file" accept="image/*" multiple onChange={onImages} aria-label="Image files" />
          </label>
          {Object.keys(images).length > 0 && <span className="muted small"> {Object.keys(images).length} image(s) loaded</span>}
        </div>
        <details className="small">
          <summary>CSV format and templates</summary>
          <p>Columns: <code>{CSV_COLUMNS.join(', ')}</code>. Optional extra columns: <code>image_url, option_e, year, source, needs_verification</code>.</p>
          <ul>
            <li><b>question_type</b>: MCQ (single correct), MSQ (multiple select), NUMERICAL, SUBJECTIVE, or IMAGE (an MCQ with a required <code>image_url</code>). Any question can have an <code>image_url</code>.</li>
            <li><b>correct_answer</b>: MCQ <code>B</code> (or <code>A|C</code> if either is accepted) · MSQ <code>A,C</code> · NUMERICAL <code>12</code>, <code>2.5|2.6</code> or range <code>2.5..2.7</code> · SUBJECTIVE optional model answer · <code>BONUS</code> for a dropped question.</li>
            <li>Options are only needed for MCQ/MSQ. An option can be an image: <code>img:fig1.png</code> or a URL ending in .png/.jpg/.svg.</li>
            <li><b>marks / negative_marks</b>: leave blank to use the exam pattern's scheme.</li>
            <li><b>duration_seconds</b>: optional; overrides the time of the timed part that the question's section belongs to.</li>
            <li>Images: a full URL, a file uploaded above, or a file in the project's <code>public/images/</code> folder.</li>
          </ul>
          <p>Download templates:{' '}
            {TEMPLATES.map((t) => <a key={t.file} className="btn small-btn" href={`/templates/${t.file}`} download>{t.label}</a>)}
          </p>
        </details>
      </section>

      {result && (
        <section className="card">
          <h2>4. Validation</h2>
          <p>
            <b>{result.questions.length}</b> valid question(s) ·{' '}
            <span className={result.errors.length ? 'bad' : 'good'}>{result.errors.length} error(s)</span> ·{' '}
            <span className="warn-text">{result.warnings.length} warning(s)</span>
          </p>
          {result.errors.length > 0 && (
            <>
              <h3 className="bad">Errors (fix these in the CSV before saving)</h3>
              <IssueTable items={result.errors} />
            </>
          )}
          {result.warnings.length > 0 && (
            <details open={result.errors.length === 0}>
              <summary className="warn-text">Warnings (you can still save)</summary>
              <IssueTable items={result.warnings} />
            </details>
          )}

          <h3>Sections found</h3>
          <table className="grid compact">
            <thead><tr><th>Timed part</th><th>Section</th><th>Questions</th><th>By type</th><th>Official pattern</th></tr></thead>
            <tbody>
              {result.summary.map((s) => (
                <tr key={`${s.blockIndex}-${s.section}`} className={s.count === 0 ? 'muted' : ''}>
                  <td>{s.block}</td><td>{s.section}</td><td>{s.count}</td>
                  <td>{Object.entries(s.byType).map(([t, n]) => `${t} ${n}`).join(', ') || '—'}</td>
                  <td>{s.expected ?? 'varies'}{s.expectedByType ? ` (${Object.entries(s.expectedByType).map(([t, n]) => `${t} ${n}`).join(', ')})` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {usedBlocks.length > 0 && (
            <>
              <h3>Timing</h3>
              {usedBlocks.map((i) => (
                <div key={i} className="row">
                  <label>{config.blocks[i].name}: duration (minutes){' '}
                    <input type="number" min="1" step="1" value={overrides[i] ?? blockMinutes(i)} onChange={(e) => setOverrides({ ...overrides, [i]: e.target.value })} />
                  </label>
                  <span className="muted small"> official: {fmtMinutes(config.blocks[i].durationMin)}{result.csvBlockDurations[i] ? ` · CSV duration_seconds: ${result.csvBlockDurations[i]}s` : ''}</span>
                </div>
              ))}
              {(config.offline || []).map((o) => (
                <div key={o.name} className="row small offline-tag">{o.name}: {fmtMinutes(o.durationMin)} offline practice timer (not scored)</div>
              ))}
              {config.blocks.length > usedBlocks.length && (
                <p className="muted small">Timed parts with no questions in this CSV are skipped.</p>
              )}
            </>
          )}

          <div className="save-bar">
            <button className="btn primary big" disabled={!canSave} onClick={save}>Save test</button>
            {!name.trim() && <span className="bad small"> Enter a test name.</span>}
          </div>
        </section>
      )}

      {result && result.questions.length > 0 && (
        <section className="card">
          <h2>5. Preview ({result.questions.length} questions)</h2>
          {result.questions.map((q, i) => (
            <div key={q.id} className="preview-q">
              <div className="muted small">
                #{i + 1} · {q.id} · {q.section} · {TYPE_LABELS[q.type]}{q.imageBased ? ' · image' : ''} · +{q.marks} / −{q.negative}
              </div>
              <QuestionStem q={q} images={images} />
              <OptionsReadOnly q={q} images={images} showCorrect />
              <div className="small"><b>Answer:</b> {answerKeyText(q)}</div>
              {q.explanation && <div className="small muted"><b>Explanation:</b> {q.explanation}</div>}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

function IssueTable({ items }) {
  return (
    <table className="grid compact issues">
      <thead><tr><th>Line</th><th>question_id</th><th>Problem</th></tr></thead>
      <tbody>
        {items.map((it, i) => (
          <tr key={i}><td>{it.row ?? '—'}</td><td>{it.qid || '—'}</td><td>{it.msg}</td></tr>
        ))}
      </tbody>
    </table>
  );
}
