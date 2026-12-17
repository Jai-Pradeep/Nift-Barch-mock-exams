// Exam pattern presets. Everything here is editable from the "Exam patterns" page
// (stored in IndexedDB); these values are only the defaults that get seeded.
//
// Shape of a config:
// {
//   id, family: 'JEE_BARCH' | 'NIFT' | 'CUSTOM', name, year, source, notes,
//   numericalTolerance: number          // absolute tolerance for numerical answers
//   msqScoring: 'all_or_nothing'        // multiple-select scoring rule
//   dynamicSections: bool               // true => any CSV section name is accepted
//   defaultSection: {...}               // used for dynamic sections
//   blocks: [                           // computer-based parts, taken in order, each separately timed
//     { name, durationMin, expectedQuestions,
//       sections: [{ name, aliases[], allowedTypes[], marks, negative, expectedQuestions, expectedByType }] }
//   ],
//   offline: [                          // pen & paper parts: timer only, never scored
//     { name, durationMin, questions, maxMarks, schedule: 'within' | 'separate', note }
//   ]
// }

export const QUESTION_TYPES = ['MCQ', 'MSQ', 'NUMERICAL', 'SUBJECTIVE'];

export const TYPE_LABELS = {
  MCQ: 'Single correct (MCQ)',
  MSQ: 'Multiple select',
  NUMERICAL: 'Numerical value',
  SUBJECTIVE: 'Subjective (manually evaluated)',
};

// Accepted spellings in the CSV question_type column.
export const TYPE_ALIASES = {
  MCQ: 'MCQ', SCQ: 'MCQ', SINGLE: 'MCQ', SINGLE_CORRECT: 'MCQ',
  IMAGE: 'MCQ', IMAGE_MCQ: 'MCQ', IMAGE_BASED: 'MCQ',
  MSQ: 'MSQ', MULTI: 'MSQ', MULTIPLE: 'MSQ', MULTIPLE_SELECT: 'MSQ', MCQ_MULTI: 'MSQ',
  NUMERICAL: 'NUMERICAL', NUMERIC: 'NUMERICAL', NUM: 'NUMERICAL', INTEGER: 'NUMERICAL', NAT: 'NUMERICAL',
  SUBJECTIVE: 'SUBJECTIVE', DESCRIPTIVE: 'SUBJECTIVE', TEXT: 'SUBJECTIVE',
};
export const IMAGE_TYPE_ALIASES = ['IMAGE', 'IMAGE_MCQ', 'IMAGE_BASED'];

const nift = (name, aliases) => ({
  name, aliases, allowedTypes: ['MCQ'], marks: 1, negative: 0.25, expectedQuestions: null,
});

const NIFT_GAT_SECTIONS = () => [
  nift('Communication Ability & English Comprehension', ['communication ability', 'english comprehension', 'communication', 'english', 'caec', 'ca']),
  nift('Quantitative Ability', ['quantitative', 'quant', 'qa', 'maths', 'math']),
  nift('Analytical & Logical Ability', ['analytical ability', 'logical ability', 'analytical', 'logical', 'reasoning', 'ala']),
  nift('General Knowledge & Current Affairs', ['general knowledge', 'current affairs', 'gk', 'gkca']),
];

const NIFT_SOURCE = 'NIFT Information Bulletin – NIFTEE 2027 (16.10.2026), §3.4 Marking Scheme, §3.6 Weightages, §3.7 Components (pp. 18-21)';
const NIFT_MARKING_NOTE = 'Marking (§3.4): +1 per correct answer, −0.25 per incorrect answer, 0 for unanswered. The bulletin says per-section question counts "may vary in each section and for each course year to year".';

const CAT_OFFLINE = {
  name: 'Creative Ability Test (CAT)', durationMin: 180, questions: 3, maxMarks: null, schedule: 'separate',
  note: 'Paper-based test in a separate 3-hour sitting. Practise on paper; it is not scored here.',
};

export const PRESET_CONFIGS = [
  {
    id: 'jee-barch-2026',
    family: 'JEE_BARCH',
    name: 'JEE Main 2026 · B.Arch (Paper 2A)',
    year: 2026,
    builtIn: true,
    source: 'NTA JEE (Main) 2026 Information Bulletin: Paper 2A scheme of examination & marking scheme (pp. 12-13); duration table (Paper 2A = 3 hours; 4 hours for PwBD with scribe)',
    notes: 'Part I Mathematics: 20 MCQs (Section A) + 5 numerical-value questions (Section B), integer answers. Part II Aptitude: 50 MCQs. +4 correct, −1 incorrect for MCQs and numerical questions; 0 for unanswered. Part III Drawing (2 questions, 100 marks) is pen & paper on an A4 sheet inside the same 3-hour window. NTA does not set a separate time for the drawing part, so its timer here is a practice budget you can change.',
    numericalTolerance: 0,
    msqScoring: 'all_or_nothing',
    dynamicSections: false,
    blocks: [
      {
        name: 'Paper 2A – Parts I & II (CBT)',
        durationMin: 180,
        expectedQuestions: 75,
        sections: [
          {
            name: 'Mathematics', aliases: ['maths', 'math', 'part i', 'part 1', 'mathematics part i'],
            allowedTypes: ['MCQ', 'NUMERICAL'], marks: 4, negative: 1,
            expectedQuestions: 25, expectedByType: { MCQ: 20, NUMERICAL: 5 },
          },
          {
            name: 'Aptitude Test', aliases: ['aptitude', 'part ii', 'part 2', 'general aptitude'],
            allowedTypes: ['MCQ'], marks: 4, negative: 1,
            expectedQuestions: 50, expectedByType: { MCQ: 50 },
          },
        ],
      },
    ],
    offline: [
      {
        name: 'Drawing Test (Part III)', durationMin: 60, questions: 2, maxMarks: 100, schedule: 'within',
        note: 'Pen & paper on an A4 drawing sheet, inside the same 3-hour window as Parts I & II. The 60 minutes is a practice budget, not an NTA rule; change it on the Exam patterns page.',
      },
    ],
  },
  {
    id: 'jee-barch-2022-2024',
    family: 'JEE_BARCH',
    name: 'JEE Main 2022–2024 · B.Arch (Paper 2A, previous-year pattern)',
    year: 2024,
    builtIn: true,
    source: 'NTA JEE (Main) 2022, 2023 and 2024 Information Bulletins: Paper 2A scheme of examination',
    notes: 'Pattern used for the 2022, 2023 and 2024 papers. Part I Mathematics: 20 MCQs (Section A) + 10 numerical-value questions (Section B), of which any 5 are attempted. Part II Aptitude: 50 MCQs. +4 correct, −1 incorrect; 0 for unanswered. Here only the first 5 numerical questions you answer are scored, so the maximum for Parts I & II is 300. Drawing (Part III) is pen & paper and is not scored here.',
    numericalTolerance: 0,
    msqScoring: 'all_or_nothing',
    dynamicSections: false,
    blocks: [
      {
        name: 'Paper 2A – Parts I & II (CBT)',
        durationMin: 180,
        expectedQuestions: 80,
        sections: [
          {
            name: 'Mathematics', aliases: ['maths', 'math', 'part i', 'part 1', 'mathematics part i'],
            allowedTypes: ['MCQ', 'NUMERICAL'], marks: 4, negative: 1,
            expectedQuestions: 30, expectedByType: { MCQ: 20, NUMERICAL: 10 },
            attemptLimit: { NUMERICAL: 5 },
          },
          {
            name: 'Aptitude Test', aliases: ['aptitude', 'part ii', 'part 2', 'general aptitude'],
            allowedTypes: ['MCQ'], marks: 4, negative: 1,
            expectedQuestions: 50, expectedByType: { MCQ: 50 },
          },
        ],
      },
    ],
    offline: [
      {
        name: 'Drawing Test (Part III)', durationMin: 60, questions: 2, maxMarks: 100, schedule: 'within',
        note: 'Pen & paper on an A4 drawing sheet, inside the same 3-hour window as Parts I & II. The 60 minutes is a practice budget; change it on the Exam patterns page.',
      },
    ],
  },
  {
    id: 'nift-bdes-2027',
    family: 'NIFT',
    name: 'NIFTEE 2027 · B.Des (GAT + CAT)',
    year: 2027,
    builtIn: true,
    source: NIFT_SOURCE,
    notes: `B.Des = GAT Section A (CBT, 120 min, 100 questions) + CAT (paper-based, 180 min, 3 questions). Weightage: CAT 50%, GAT 30%, Situation Test 20% (Situation Test only for shortlisted candidates). ${NIFT_MARKING_NOTE}`,
    numericalTolerance: 0,
    msqScoring: 'all_or_nothing',
    dynamicSections: false,
    blocks: [{ name: 'GAT – Section A (CBT)', durationMin: 120, expectedQuestions: 100, sections: NIFT_GAT_SECTIONS() }],
    offline: [CAT_OFFLINE],
  },
  {
    id: 'nift-bftech-2027',
    family: 'NIFT',
    name: 'NIFTEE 2027 · B.F.Tech (GAT Sections A + B)',
    year: 2027,
    builtIn: true,
    source: NIFT_SOURCE,
    notes: `B.F.Tech = GAT Section A (CBT, 120 min, 100 questions) + GAT Section B (CBT, 60 min, 50 questions). No CAT. Weightage: GAT Sec-A 30%, Sec-B 70%. Each section has its own timer here, in order. ${NIFT_MARKING_NOTE}`,
    numericalTolerance: 0,
    msqScoring: 'all_or_nothing',
    dynamicSections: false,
    blocks: [
      { name: 'GAT – Section A (CBT)', durationMin: 120, expectedQuestions: 100, sections: NIFT_GAT_SECTIONS() },
      {
        name: 'GAT – Section B (CBT)', durationMin: 60, expectedQuestions: 50,
        sections: [{ ...nift('GAT Section B', ['section b', 'sec b', 'gat b']), expectedQuestions: 50 }],
      },
    ],
    offline: [],
  },
  {
    id: 'nift-bdes-bftech-2027',
    family: 'NIFT',
    name: 'NIFTEE 2027 · B.Des + B.F.Tech (GAT A + B, CAT)',
    year: 2027,
    builtIn: true,
    source: NIFT_SOURCE,
    notes: `For candidates applying to both: Section A (2 hrs, CBT) + Section B (1 hr, CBT) + CAT (3 hrs, paper-based, separate sitting). ${NIFT_MARKING_NOTE}`,
    numericalTolerance: 0,
    msqScoring: 'all_or_nothing',
    dynamicSections: false,
    blocks: [
      { name: 'GAT – Section A (CBT)', durationMin: 120, expectedQuestions: 100, sections: NIFT_GAT_SECTIONS() },
      {
        name: 'GAT – Section B (CBT)', durationMin: 60, expectedQuestions: 50,
        sections: [{ ...nift('GAT Section B', ['section b', 'sec b', 'gat b']), expectedQuestions: 50 }],
      },
    ],
    offline: [CAT_OFFLINE],
  },
  {
    id: 'nift-mdes-2027',
    family: 'NIFT',
    name: 'NIFTEE 2027 · M.Des (GAT + CAT)',
    year: 2027,
    builtIn: true,
    source: NIFT_SOURCE,
    notes: `M.Des = GAT Section A (CBT, 120 min, 120 questions: CA&EC 50, QA 20, ALA 25, GK&CA 25) + CAT (3 hrs, paper-based). Weightage: CAT 40%, GAT 30%, Personal Interview 30%. ${NIFT_MARKING_NOTE}`,
    numericalTolerance: 0,
    msqScoring: 'all_or_nothing',
    dynamicSections: false,
    blocks: [{
      name: 'GAT – Section A (CBT)', durationMin: 120, expectedQuestions: 120,
      sections: NIFT_GAT_SECTIONS().map((s, i) => ({ ...s, expectedQuestions: [50, 20, 25, 25][i] })),
    }],
    offline: [CAT_OFFLINE],
  },
  {
    id: 'nift-mfm-2027',
    family: 'NIFT',
    name: 'NIFTEE 2027 · M.F.M. (GAT Sections A + B)',
    year: 2027,
    builtIn: true,
    source: NIFT_SOURCE,
    notes: `M.F.M. = GAT, 180 min, 150 questions: Section A (2 hrs: CA&EC 50, QA 20, ALA 25, GK&CA 25) + Section B Case Study (1 hr, 30). Weightage: GAT 70%, Personal Interview 30%. ${NIFT_MARKING_NOTE}`,
    numericalTolerance: 0,
    msqScoring: 'all_or_nothing',
    dynamicSections: false,
    blocks: [
      {
        name: 'GAT – Section A (CBT)', durationMin: 120, expectedQuestions: 120,
        sections: NIFT_GAT_SECTIONS().map((s, i) => ({ ...s, expectedQuestions: [50, 20, 25, 25][i] })),
      },
      {
        name: 'GAT – Section B Case Study (CBT)', durationMin: 60, expectedQuestions: 30,
        sections: [{ ...nift('Case Study', ['section b', 'case', 'gat section b']), expectedQuestions: 30 }],
      },
    ],
    offline: [],
  },
  {
    id: 'nift-mftech-2027',
    family: 'NIFT',
    name: 'NIFTEE 2027 · M.F.Tech (GAT)',
    year: 2027,
    builtIn: true,
    source: NIFT_SOURCE,
    notes: `M.F.Tech = GAT (CBT, 180 min, 150 questions), with some engineering questions. The section counts here (CA&EC 45, Case Study 25, QA 30, ALA 25, GK&CA 25) were read from a table whose PDF layout was garbled, so check them against the bulletin. ${NIFT_MARKING_NOTE}`,
    numericalTolerance: 0,
    msqScoring: 'all_or_nothing',
    dynamicSections: false,
    blocks: [{
      name: 'GAT (CBT)', durationMin: 180, expectedQuestions: 150,
      sections: [
        { ...NIFT_GAT_SECTIONS()[0], expectedQuestions: 45 },
        { ...nift('Case Study', ['case']), expectedQuestions: 25 },
        { ...NIFT_GAT_SECTIONS()[1], expectedQuestions: 30 },
        { ...NIFT_GAT_SECTIONS()[2], expectedQuestions: 25 },
        { ...NIFT_GAT_SECTIONS()[3], expectedQuestions: 25 },
      ],
    }],
    offline: [],
  },
  {
    id: 'custom-practice',
    family: 'CUSTOM',
    name: 'Custom practice (any sections)',
    year: null,
    builtIn: true,
    source: '—',
    notes: 'Free-form practice: section names come from the CSV, and all question types are allowed. Marks come from the CSV, defaulting to +1 / 0.',
    numericalTolerance: 0,
    msqScoring: 'all_or_nothing',
    dynamicSections: true,
    defaultSection: { allowedTypes: [...QUESTION_TYPES], marks: 1, negative: 0, expectedQuestions: null },
    blocks: [{ name: 'Practice test (CBT)', durationMin: 60, expectedQuestions: null, sections: [] }],
    offline: [],
  },
];

export const FAMILY_LABELS = { JEE_BARCH: 'JEE Main B.Arch', NIFT: 'NIFT', CUSTOM: 'Custom' };

export const normKey = (s) =>
  String(s ?? '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();

/** Find which block/section a CSV section name belongs to. */
export function findSection(config, rawName) {
  const key = normKey(rawName);
  if (!key) return null;
  for (let b = 0; b < config.blocks.length; b++) {
    for (const s of config.blocks[b].sections) {
      const keys = [s.name, ...(s.aliases || [])].map(normKey);
      if (keys.includes(key)) return { blockIndex: b, section: s };
    }
  }
  return null;
}

export const blockDurationMs = (test, blockIndex) =>
  (test.durationOverrides?.[blockIndex] ?? test.config.blocks[blockIndex].durationMin) * 60000;

export const totalCbtMinutes = (test) =>
  test.config.blocks.reduce((sum, _b, i) => sum + blockDurationMs(test, i) / 60000, 0);

/** Light structural validation for the JSON config editor. Returns a list of problems. */
export function validateConfigShape(c) {
  const p = [];
  if (!c || typeof c !== 'object') return ['Config must be a JSON object'];
  if (!c.id || typeof c.id !== 'string') p.push('"id" (string) is required');
  if (!c.name) p.push('"name" is required');
  if (!Array.isArray(c.blocks) || c.blocks.length === 0) p.push('"blocks" must be a non-empty array');
  (c.blocks || []).forEach((b, i) => {
    if (!(b.durationMin > 0)) p.push(`blocks[${i}].durationMin must be > 0`);
    if (!Array.isArray(b.sections)) p.push(`blocks[${i}].sections must be an array`);
    (b.sections || []).forEach((s, j) => {
      if (!s.name) p.push(`blocks[${i}].sections[${j}].name is required`);
      if (!Array.isArray(s.allowedTypes) || s.allowedTypes.some((t) => !QUESTION_TYPES.includes(t)))
        p.push(`blocks[${i}].sections[${j}].allowedTypes must list types from ${QUESTION_TYPES.join(', ')}`);
      if (typeof s.marks !== 'number') p.push(`blocks[${i}].sections[${j}].marks must be a number`);
      if (typeof s.negative !== 'number') p.push(`blocks[${i}].sections[${j}].negative must be a number`);
      if (s.attemptLimit != null && (typeof s.attemptLimit !== 'object' || Object.values(s.attemptLimit).some((n) => !(Number.isInteger(n) && n > 0))))
        p.push(`blocks[${i}].sections[${j}].attemptLimit must map question types to positive whole numbers, e.g. {"NUMERICAL": 5}`);
    });
  });
  if (c.dynamicSections && !c.defaultSection) p.push('"defaultSection" is required when dynamicSections is true');
  (c.offline || []).forEach((o, i) => {
    if (!o.name) p.push(`offline[${i}].name is required`);
    if (!(o.durationMin > 0)) p.push(`offline[${i}].durationMin must be > 0`);
    if (!['within', 'separate'].includes(o.schedule)) p.push(`offline[${i}].schedule must be "within" or "separate"`);
  });
  return p;
}
