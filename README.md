# Exam Practice Portal

A personal, single-user practice portal for **JEE Main B.Arch (Paper 2A)** and **NIFT** entrance exams. It runs locally in the browser.
You create tests by uploading a CSV and take them in an NTA-style computer-based-test (CBT) interface.

- React + Vite, frontend only. Data lives in the browser's **IndexedDB**, so it survives refreshes and restarts. There is no backend and no login.
- **Drawing Test (JEE) and CAT (NIFT) are timer only**: they are offline pen-and-paper practice, never scored, and shown as "Not evaluated".

## Run

```bash
cd ~/workspace/projects/exam-portal
source ~/.nvm/nvm.sh        # Node 20
npm install                 # first time only
npm run dev                 # open http://localhost:5173
```

Other commands: `npm test` runs the unit tests and the full UI workflow test, `npm run build` builds for production, and `npm run preview` serves the build.

Data is stored per browser and per URL (origin). Keep using the same browser and the same `http://localhost:5173` address.

## Workflow

1. **Create test**: pick an exam pattern, enter a name, upload the CSV (and any images), check the validation and preview, then save.
2. **Test library**: start, resume, restart, view attempts, or delete a test.
3. **Exam**: instructions, then the timed CBT. It has section tabs, a question palette with the 5 NTA states, Save & Next, Mark for Review & Next, Clear Response, Back/Next, and Submit with a confirmation dialog. It submits automatically when time runs out.
4. **Results**: score / max, correct, incorrect, unanswered, accuracy, time, a section-wise table, and a per-question review with explanations. You can mark subjective answers by hand.
5. **Attempts**: every attempt side by side, with section scores and the change from the previous attempt.
6. **Exam patterns**: edit the timings, sections, allowed question types, marking and offline timers as JSON, per year or programme.

## CSV format

Header (templates are in `public/templates/` and can be downloaded on the Create page):

```
question_id,section,question_type,question_text,option_a,option_b,option_c,option_d,correct_answer,marks,negative_marks,explanation,duration_seconds,image_url
```

| Column | Notes |
|---|---|
| `section` | Must match a section of the chosen pattern; aliases such as `Maths` and `QA` are accepted. "Custom practice" accepts any name. |
| `question_type` | `MCQ`, `MSQ` (multiple select), `NUMERICAL`, `SUBJECTIVE`, `IMAGE` (an MCQ that must have `image_url`) |
| `correct_answer` | MCQ `B` (or `A\|C` if either is accepted) · MSQ `A,C` · NUMERICAL `12`, `2.5\|2.6`, `2.5..2.7` · SUBJECTIVE optional model answer · `BONUS` for a dropped question |
| `option_a..d` | Only for MCQ/MSQ. They must be filled in order. `option_e` is also accepted. An option can be an image (`img:fig.png` or a URL ending in .png/.jpg/.svg). |
| `marks`, `negative_marks` | Leave blank to use the pattern's marking scheme |
| `duration_seconds` | Optional override of the timed part this section belongs to |
| `image_url` | Optional. A full URL, an image uploaded with the CSV (by file name), or a file in `public/images/` |
| `year`, `source`, `needs_verification` | Optional extra columns for previous-year papers. `needs_verification` produces a warning and is shown in the review. |

Validation flags missing columns, malformed rows (wrong number of fields), duplicate IDs, unknown sections, invalid types, types not allowed in a section, missing or invalid keys, and keys that point to empty options. Counts that differ from the official pattern are warnings only, so short practice tests are fine.

## Built-in patterns (editable)

| Pattern | CBT (scored) | Offline (timer only) | Marking |
|---|---|---|---|
| JEE Main 2026 B.Arch (Paper 2A) | Mathematics 20 MCQ + 5 numerical, Aptitude 50 MCQ: 3 h shared window | Drawing Test: 2 questions / 100 marks, inside the same 3 h window (60 min practice budget, editable) | +4 / −1 (MCQ and numerical) |
| NIFTEE 2027 B.Des | GAT Section A: 100 questions, 120 min | CAT: 180 min, separate sitting | +1 / −0.25 |
| NIFTEE 2027 B.F.Tech | GAT Section A: 100 q, 120 min, then Section B: 50 q, 60 min (timed separately) | — | +1 / −0.25 |
| NIFTEE 2027 B.Des + B.F.Tech | Sections A + B | CAT 180 min | +1 / −0.25 |
| NIFTEE 2027 M.Des / M.F.M. / M.F.Tech | per bulletin | CAT for M.Des | +1 / −0.25 |
| Custom practice | any sections and types | — | from the CSV |

Sources:
- NTA, *JEE (Main) 2026 Information Bulletin*: Paper 2A scheme and marking scheme (pp. 12-13) and duration table (3 h; 4 h for PwBD with scribe). The bulletin gives one 3-hour window for all three parts and no separate drawing time.
- NIFT, *Information Bulletin – NIFTEE 2027* (16.10.2026), nift.ac.in: §3.4 marking scheme, §3.6 weightages, §3.7 test structure. The bulletin notes that section-wise counts "may vary … year to year", so UG GAT section counts are left open.

## Timer rules

- The CBT clock is stored in the attempt and saved every second. A refresh resumes it with no time gained. A gap of more than 5 minutes (browser closed, laptop asleep) is not counted, so you can resume later.
- In patterns with several timed parts (NIFT B.F.Tech / M.F.M.), each part has its own clock. When a part ends or is submitted you move on and cannot go back. Parts with no questions are skipped.
- Offline timers (Drawing / CAT) are started from the bar at the top of the exam and are independent of navigation and scoring. "Within-window" timers (JEE Drawing) close with the exam window when time runs out. "Separate sitting" timers (NIFT CAT) can also be run from the results page.

## Not done yet

- Phase 4, previous-year papers: not collected yet. The CSV already supports `year`, `source` and `needs_verification` for them.
- No export or backup of the IndexedDB data yet.
- Math is plain text (no LaTeX rendering).
