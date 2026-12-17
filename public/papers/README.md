# Previous-year practice papers

These are previous-year papers for the JEE Main B.Arch (Paper 2A) and NIFT B.Des GAT exams, ready to import into the portal. Every question comes from a real exam paper, and none were written or filled in by hand.

- **Excluded:** JEE Drawing Test questions and NIFT CAT questions are not included, and neither are any B.Planning-only or B.F.Tech questions.
- **Images:** Most questions are images cut directly from the source PDF, so formulas, figures, tables and blanks look as they did in the exam. Each CSV points to its images under `img/<year>/`.

## How to use

1. Open **Create test** and choose the exam format from the table below.
2. Upload the CSV.
3. Questions flagged `needs_verification` import normally, but the import screen lists them as warnings.

| File | Exam format to choose |
|---|---|
| `jee_barch/jee_barch_2022.csv`, `jee_barch_2023.csv`, `jee_barch_2024.csv` | JEE Main 2022–2024 · B.Arch (Paper 2A, previous-year pattern) |
| `jee_barch/jee_barch_2025.csv` | JEE Main 2026 · B.Arch (Paper 2A) |
| `nift/nift_bdes_2022.csv` … `nift_bdes_2026.csv` | NIFTEE 2027 · B.Des (GAT + CAT) |

### Pattern changes across years

- **JEE B.Arch, 2022–2024:**
  - Mathematics had 20 MCQs and 10 numerical questions, and candidates answered any 5 of the numericals.
  - The 2022–2024 format scores only the first 5 numerical answers. Any further numerical answers show as "Not considered".
  - The maximum score for Parts I & II is 300.
- **JEE B.Arch, 2025:** 20 MCQs and 5 numerical questions, all compulsory. This is the same pattern as the 2026 format.
- **NIFT B.Des GAT, 2022–2023:**
  - 100 questions: Communication/English 50, Quantitative 20, Analytical 15, GK 15.
  - Marking: +1 for a correct answer, −0.25 for a wrong one.
- **NIFT B.Des GAT, 2024–2026:**
  - 100 questions: Communication/English 40, Quantitative 20, Analytical 15, GK 25.
  - Marking: +1 / −0.25.
- **Marks per question:** stored in each row, so a score is computed with the scheme of that year.

### Extra CSV columns

- `year`.
- `source`: which paper, date and shift.
- `source_url`: where the question paper was taken from.
- `needs_verification`:
  - `no` means the answer was checked against the official NTA final answer key.
  - Anything starting with `yes` says why the answer is not officially confirmed.

## Papers

"Verified" means the answer matches the official NTA final answer key. Questions NTA dropped are keyed `BONUS`, so every candidate gets full marks for them.

| File | Paper | Questions | Verified | To verify |
|---|---|---|---|---|
| `jee_barch_2022.csv` | B.Arch Paper 2A, 23 Jun 2022, Slot 1 | 80 (Maths 20 MCQ + 10 numerical, Aptitude 50) | 0 | 80 |
| `jee_barch_2023.csv` | B.Arch Paper 2A, 28 Jan 2023, Shift 2 | 80 (Maths 20 + 10, Aptitude 50) | 80 (1 dropped: BONUS) | 0 |
| `jee_barch_2024.csv` | B.Arch Paper 2A, 24 Jan 2024, Shift 2 | 80 (Maths 20 + 10, Aptitude 50) | 80 | 0 |
| `jee_barch_2025.csv` | Paper 2, 9 Apr 2025, Shift 1 (Maths & Aptitude) | 75 (Maths 20 + 5, Aptitude 50) | 75 | 0 |
| `nift_bdes_2022.csv` | NIFT B.Des GAT, 6 Feb 2022, Shift 1 | 100 (QA 20, ALA 15, GK 15, English 50) | 0 | 100 |
| `nift_bdes_2023.csv` | NIFT B.Des GAT, 5 Feb 2023, Shift 1 | 100 (English 50, QA 20, ALA 15, GK 15) | 0 | 100 |
| `nift_bdes_2024.csv` | NIFT B.Des GAT, 5 Feb 2024, Shift 1 | 100 (English 40, QA 20, ALA 15, GK 25) | 100 | 0 |
| `nift_bdes_2025.csv` | NIFT B.Des GAT, 9 Feb 2025, Shift 1 | 100 (English 40, QA 20, ALA 15, GK 25) | 0 | 100 |
| `nift_bdes_2026.csv` | NIFT B.Des GAT, 8 Feb 2026, Shift 1 | 100 (English 40, QA 20, ALA 15, GK 25) | 99 | 1 |
| **Total** | | **815** | **434** | **381** |

**No JEE B.Arch 2026 paper is included** (`jee_barch_2026.csv` is not provided).

- NTA has not published the JEE Main 2026 Paper 2A question paper. Only the answer key is out, and an answer key without the questions cannot be used.
- The 2026 papers online are memory-based reconstructions by coaching sites, for example a 14-question partial paper with no answers. Those are not the real paper, so they were not used.
- To practise the 2026 pattern, use `jee_barch_2025.csv`, which follows the same 20 + 5 + 50 pattern.

## Sources and limitations, by paper

### JEE Main B.Arch 2022
- **Question paper:** NTA official, https://nta.ac.in/Download/ExamPaper/Paper_20230320103234.pdf
- **Answers:** Collegedunia's solved paper (unofficial), https://image-static.collegedunia.com/public/questions/jee-main/2022/1796303461_jee-main-2022-paper-2a-b-arch-jun-23-shift-1-question-paper-with-solutions.pdf
- **Why every answer is flagged:**
  - NTA's 2022 paper labels questions with item codes, while the official 2022 answer key uses different question IDs. The two cannot be matched reliably.
  - Collegedunia's separate answer-key PDF contradicts its own worked solutions. The worked solutions were used, because a spot-check by solving supports them.
- **Marking:** +4/−1 is from the 2022 bulletin.

### JEE Main B.Arch 2023
- **Question paper:** NTA official. It is the combined B.Planning and B.Arch paper; only the Mathematics and Aptitude parts were taken. https://www.nta.ac.in/Download/ExamPaper/Paper_20231107233810.pdf
- **Answers:** NTA final key, https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2023/02/2023022713.pdf
- **Dropped question:** NTA dropped one question, so it is keyed `BONUS`.

### JEE Main B.Arch 2024
- **Question paper:** NTA official, https://nta.ac.in/Download/ExamPaper/Paper_20250910115325.pdf
- **Answers:** NTA final key, https://nta.ac.in/Download/Notice/Notice_20240304205411.pdf

### JEE Main B.Arch 2025
- **Question paper:** NTA official B.Planning paper of the same shift, https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/11/20261120181105606.pdf
- **Why the B.Planning paper:** NTA's own B.Arch PDF for this shift is damaged on NTA's server (…/uploads/2026/11/2026112089207731.pdf). Some of its questions are missing or broken, and re-downloading gives the same broken file.
- **Why it matches B.Arch:** The Mathematics and Aptitude parts are common to both papers.
  - 62 of 75 questions are identical in both PDFs.
  - The other 13 are exactly the questions that are broken in the B.Arch file.
  - All 75 match NTA's final key for the shift.
- **Answers:** NTA final key, https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2025/05/2025052254.pdf

### NIFT B.Des 2022 and 2023
- **Question papers:** Copies of the computer-based test papers hosted by Prepp.
  - 2022: https://cdn-images.prepp.in/public/image/nift-2022-bdes-gat-question-paper-pdf-feb-06-2022-shift-1-1782889919.pdf
  - 2023: https://cdn-images.prepp.in/public/image/nift-2023-bdes-gat-question-paper-pdf-feb-05-2023-shift-1-1782889920.pdf
- **Answers:** Prepp's answer keys (unofficial), so all answers are flagged. No official NIFT answer key for these years could be found online.
  - 2022: https://cdn-images.prepp.in/public/image/nift-2022-bdes-answer-key-pdf-feb-06-2022-1782898193.pdf
  - 2023: https://cdn-images.prepp.in/public/image/nift-2023-bdes-gat-answer-key-pdf-feb-05-2023-1782898194.pdf
- **Image format:**
  - Each question, with its four options, is shown as one image from the printout.
  - The options in the app read "Option 1" to "Option 4", which correspond to A to D.
  - The site's logo and web address are blanked out.

### NIFT B.Des 2024
- **Question paper:** NTA paper, copy hosted by Prepp, https://cdn-images.prepp.in/public/image/nift-2024-bdes-gat-question-paper-pdf-feb-05-2024-shift-1-1782889923.pdf
- **Answers:** NTA final answer key (copy), https://nift.careerguide.com/wp-content/uploads/2025/09/final-answer-key-1-027ec8a8c2781.pdf
- **Two accepted answers:** NTA accepts A or B for Q006, so either is marked correct.

### NIFT B.Des 2025
- **Question paper:** NTA paper, copy hosted by Prepp, https://cdn-images.prepp.in/public/image/nift-2025-bdes-gat-question-paper-pdf-feb-09-2025-shift-1-1782889926.pdf
- **Answers:** Prepp's answer key (unofficial), so all answers are flagged. https://cdn-images.prepp.in/public/image/nift-2025-bdes-gat-answer-key-pdf-feb-09-2025-1782898194.pdf
- **Why no official key:** The official 2025 key was published only inside the candidate login.

### NIFT B.Des 2026
- **Question paper:** NTA has not published the question paper itself, so the questions come from Collegedunia's transcription of the paper, https://image-static.collegedunia.com/public/image/NIFT_2026_B_Des_Question_Paper_with_Solutions_b0d3fb30e5016274a0b49368214a2ecc.pdf
- **Images:** Every question is shown as an image from that PDF, and options with figures are image-only.
- **Answers:** Official NTA final answer key, https://nta.ac.in/Download/Notice/Notice_20260323114447.pdf
  - The key lists answers by option number, so it depends on the transcription keeping NTA's option order.
  - Collegedunia's own answers agree with the official key for 99 of 100 questions, which confirms the order for those.
  - Q069 is flagged because the two disagree.

## Checking

`src/test/papers.test.js` imports every CSV here with the app's own importer, using the formats above. It checks for:

- 0 errors.
- The expected question count.
- Unique IDs.
- No unknown columns.
- Marks matching the format.
- An answer key on every question.
- A `year` and `source_url` on every row.
- Every referenced image file existing.

Run it with `npm test`.
