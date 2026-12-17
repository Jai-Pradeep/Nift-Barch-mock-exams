import Papa from 'papaparse';
import { TYPE_ALIASES, IMAGE_TYPE_ALIASES, findSection, normKey } from './examConfigs';
import { OPTION_LETTERS, parseLetters, parseNumericalKey, isImageRef, isDirectRef, stripImgPrefix } from './answers';

export const CSV_COLUMNS = [
  'question_id', 'section', 'question_type', 'question_text',
  'option_a', 'option_b', 'option_c', 'option_d',
  'correct_answer', 'marks', 'negative_marks', 'explanation', 'duration_seconds',
];
// Accepted in addition to the columns above.
export const OPTIONAL_EXTRA_COLUMNS = ['image_url', 'option_e', 'year', 'source', 'source_url', 'needs_verification'];
const REQUIRED_COLUMNS = ['question_id', 'section', 'question_type', 'question_text', 'correct_answer'];
const BONUS_KEYS = ['BONUS', 'DROPPED', 'ALL'];

export function parseCsvText(text) {
  const res = Papa.parse(String(text).replace(/^﻿/, ''), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.replace(/^﻿/, '').trim().toLowerCase().replace(/[\s-]+/g, '_'),
  });
  return { rows: res.data, fields: res.meta.fields || [], parseErrors: res.errors || [] };
}

/**
 * Validate parsed CSV rows against an exam config.
 * Returns { questions, errors, warnings, summary, csvBlockDurations }.
 * errors/warnings: [{ row, qid, msg }]; `row` is the 1-based CSV line (header = line 1) for single-line rows.
 */
export function validateRows({ rows, fields, parseErrors }, config, { imageNames = new Set() } = {}) {
  const errors = [];
  const warnings = [];
  const questions = [];
  const err = (row, qid, msg) => errors.push({ row, qid, msg });
  const warn = (row, qid, msg) => warnings.push({ row, qid, msg });

  const missingCols = REQUIRED_COLUMNS.filter((c) => !fields.includes(c));
  if (missingCols.length) {
    err(1, '', `Missing required column(s): ${missingCols.join(', ')}. Expected header: ${CSV_COLUMNS.join(',')}`);
    return { questions, errors, warnings, summary: [], csvBlockDurations: {} };
  }
  const known = new Set([...CSV_COLUMNS, ...OPTIONAL_EXTRA_COLUMNS]);
  const unknown = fields.filter((f) => f && !known.has(f));
  if (unknown.length) warn(1, '', `Ignoring unknown column(s): ${unknown.join(', ')}`);

  const parseErrByRow = {};
  for (const pe of parseErrors) {
    if (pe.row == null) err(null, '', `CSV parse error: ${pe.message}`);
    else (parseErrByRow[pe.row] ||= []).push(pe.message);
  }

  const seen = new Set();
  const dynamicOrder = [];
  const csvBlockDurations = {};

  rows.forEach((r, i) => {
    const rowNo = i + 2;
    const get = (k) => (r[k] == null ? '' : String(r[k]).trim());
    const qid = get('question_id');
    let bad = false;
    const e = (msg) => { err(rowNo, qid, msg); bad = true; };

    if (parseErrByRow[i]) e(`Malformed row: ${parseErrByRow[i].join('; ')} (check commas/quotes)`);
    if (r.__parsed_extra) e('Malformed row: more values than header columns (quote text that contains commas)');

    if (!qid) e('Missing question_id');
    else if (seen.has(qid)) e(`Duplicate question_id "${qid}"`);
    else seen.add(qid);

    // Section
    const sectionName = get('section');
    let loc = null;
    if (!sectionName) e('Missing section');
    else {
      loc = findSection(config, sectionName);
      if (!loc && config.dynamicSections) {
        let s = dynamicOrder.find((d) => normKey(d.name) === normKey(sectionName));
        if (!s) { s = { ...config.defaultSection, name: sectionName }; dynamicOrder.push(s); }
        loc = { blockIndex: 0, section: s };
      }
      if (!loc) {
        const valid = config.blocks.flatMap((b) => b.sections.map((s) => s.name));
        e(`Unknown section "${sectionName}" for ${config.name}. Valid sections: ${valid.join(' | ')}`);
      }
    }

    // Type
    const rawType = get('question_type').toUpperCase().replace(/[\s-]+/g, '_');
    const type = TYPE_ALIASES[rawType];
    if (!rawType) e('Missing question_type');
    else if (!type) e(`Invalid question_type "${get('question_type')}". Use MCQ, MSQ, NUMERICAL, SUBJECTIVE or IMAGE`);
    else if (loc && !loc.section.allowedTypes.includes(type))
      e(`${type} questions are not allowed in "${loc.section.name}" (allowed: ${loc.section.allowedTypes.join(', ')}). Edit the exam pattern if your paper differs.`);

    // Text / image
    const text = get('question_text');
    const image = get('image_url');
    if (IMAGE_TYPE_ALIASES.includes(rawType) && !image) e('Image-based question needs an image_url');
    if (!text && !image) e('Missing question_text');

    // Options (must be filled in order A, B, C, ...)
    const options = [];
    let gap = false;
    for (const L of OPTION_LETTERS) {
      const v = get(`option_${L.toLowerCase()}`);
      if (v) {
        if (gap) e(`Options must be filled in order; option_${L.toLowerCase()} follows an empty option`);
        options.push({ key: L, text: v });
      } else gap = true;
    }

    // Correct answer
    const key = get('correct_answer');
    let correct = null;
    let bonus = false;
    if (type && BONUS_KEYS.includes(key.toUpperCase())) {
      bonus = true;
      warn(rowNo, qid, `Marked as ${key.toUpperCase()}: full marks will be awarded`);
    } else if (type === 'MCQ' || type === 'MSQ') {
      if (options.length < 2) e(`${type} needs at least 2 options (option_a, option_b, ...)`);
      if (!key) e('Missing correct_answer');
      else {
        let letters = parseLetters(key);
        if (!letters) {
          const byText = options.find((o) => o.text.toLowerCase() === key.toLowerCase());
          if (byText) {
            letters = [byText.key];
            warn(rowNo, qid, `correct_answer matched option text; stored as "${byText.key}"`);
          }
        }
        if (!letters) e(`correct_answer "${key}" must be option letter(s) A–${OPTION_LETTERS[Math.max(1, options.length - 1)]}`);
        else {
          const missing = letters.filter((l) => !options.some((o) => o.key === l));
          if (missing.length) e(`correct_answer refers to empty option(s): ${missing.join(', ')}`);
          if (type === 'MCQ' && letters.length > 1)
            warn(rowNo, qid, `Single-correct MCQ with ${letters.length} accepted keys (${letters.join(' or ')}): any one is marked correct`);
          correct = letters;
        }
      }
    } else if (type === 'NUMERICAL') {
      if (!key) e('Missing correct_answer');
      else {
        correct = parseNumericalKey(key);
        if (!correct) e(`correct_answer "${key}" is not a number (use 12, 2.5, 2.5|2.6 or 2.5..2.7)`);
      }
      if (options.length) warn(rowNo, qid, 'Options are ignored for numerical questions');
    } else if (type === 'SUBJECTIVE') {
      correct = key || null; // optional model answer
      if (options.length) warn(rowNo, qid, 'Options are ignored for subjective questions');
    }

    // Marks
    const numField = (name, fallback) => {
      const raw = get(name);
      if (raw === '') return fallback;
      const n = Number(raw);
      if (!Number.isFinite(n)) { e(`${name} "${raw}" is not a number`); return fallback; }
      return Math.abs(n);
    };
    const marks = numField('marks', loc?.section.marks ?? 1);
    const negative = type === 'SUBJECTIVE' ? 0 : numField('negative_marks', loc?.section.negative ?? 0);
    if (loc && !bad) {
      if (marks !== loc.section.marks) warn(rowNo, qid, `marks ${marks} differs from the exam scheme (${loc.section.marks})`);
      if (type !== 'SUBJECTIVE' && negative !== loc.section.negative)
        warn(rowNo, qid, `negative_marks ${negative} differs from the exam scheme (${loc.section.negative})`);
    }
    if (marks === 0) warn(rowNo, qid, 'marks is 0');

    // Duration override
    const durRaw = get('duration_seconds');
    let durationSec = null;
    if (durRaw) {
      durationSec = Number(durRaw);
      if (!Number.isInteger(durationSec) || durationSec <= 0) { e(`duration_seconds "${durRaw}" must be a positive whole number`); durationSec = null; }
    }

    // Image references that are neither URLs nor uploaded files
    const refs = [image, ...options.filter((o) => isImageRef(o.text)).map((o) => o.text)].filter(Boolean);
    for (const ref of refs) {
      const v = stripImgPrefix(ref);
      const base = v.split(/[\\/]/).pop();
      if (!isDirectRef(v) && !imageNames.has(v) && !imageNames.has(base))
        warn(rowNo, qid, `Image "${v}" was not uploaded with the CSV; it will be loaded from public/images/${base}`);
    }

    const verify = get('needs_verification');
    if (verify && !/^(no|false|0|n)$/i.test(verify)) warn(rowNo, qid, `Flagged for manual verification: ${verify}`);

    if (!bad && loc && type) {
      if (durationSec) csvBlockDurations[loc.blockIndex] = Math.max(csvBlockDurations[loc.blockIndex] || 0, durationSec);
      questions.push({
        id: qid,
        section: loc.section.name,
        blockIndex: loc.blockIndex,
        type,
        imageBased: IMAGE_TYPE_ALIASES.includes(rawType) || Boolean(image),
        text,
        image: image || null,
        options: type === 'MCQ' || type === 'MSQ' ? options : [],
        correct,
        correctRaw: key,
        bonus,
        marks,
        negative,
        explanation: get('explanation'),
        durationSec,
        meta: { year: get('year') || null, source: get('source') || null, needsVerification: verify || null },
        csvRow: rowNo,
      });
    }
  });

  if (rows.length === 0) err(null, '', 'The CSV has no question rows');

  // Order: block → section order in the config (or first appearance for dynamic) → CSV order
  const sectionOrder = (q) => {
    const list = config.dynamicSections ? dynamicOrder : config.blocks[q.blockIndex].sections;
    return list.findIndex((s) => s.name === q.section);
  };
  questions.sort((a, b) => a.blockIndex - b.blockIndex || sectionOrder(a) - sectionOrder(b) || a.csvRow - b.csvRow);

  // Summary + count checks against the official pattern (warnings only: short practice tests are fine)
  const summary = [];
  config.blocks.forEach((block, bi) => {
    const secs = config.dynamicSections && bi === 0 ? dynamicOrder : block.sections;
    let blockCount = 0;
    for (const s of secs) {
      const qs = questions.filter((q) => q.blockIndex === bi && q.section === s.name);
      blockCount += qs.length;
      const byType = {};
      qs.forEach((q) => { byType[q.type] = (byType[q.type] || 0) + 1; });
      summary.push({ blockIndex: bi, block: block.name, section: s.name, count: qs.length, byType, expected: s.expectedQuestions ?? null, expectedByType: s.expectedByType || null });
      if (s.expectedQuestions != null && qs.length !== s.expectedQuestions)
        warn(null, '', `${s.name}: ${qs.length} question(s); the official pattern has ${s.expectedQuestions}`);
      for (const [t, n] of Object.entries(s.expectedByType || {})) {
        if ((byType[t] || 0) !== n && qs.length) warn(null, '', `${s.name}: ${byType[t] || 0} ${t} question(s); the official pattern has ${n}`);
      }
    }
    if (block.expectedQuestions != null && blockCount !== block.expectedQuestions)
      warn(null, '', `${block.name}: ${blockCount} question(s) in total; the official pattern has ${block.expectedQuestions}`);
  });

  return { questions, errors, warnings, summary, csvBlockDurations };
}
