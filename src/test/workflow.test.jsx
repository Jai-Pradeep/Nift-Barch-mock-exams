// End-to-end workflow through the real UI (jsdom + fake IndexedDB):
// create test from CSV → library → instructions → answer/navigate → reload & resume → submit → results.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../App';
import { db } from '../lib/db';

const tpl = (f) => readFileSync(`${process.cwd()}/public/templates/${f}`, 'utf8');
const palette = () => within(document.querySelector('.palette'));
const keypad = () => within(document.querySelector('.keypad'));
const pause = (ms = 60) => act(() => new Promise((r) => setTimeout(r, ms)));

async function uploadCsv(text, fileName) {
  const input = await screen.findByLabelText('CSV file');
  const file = new File([text], fileName, { type: 'text/csv' });
  fireEvent.change(input, { target: { files: [file] } });
}

describe('complete workflow', () => {
  it('rejects an invalid CSV with clear errors', async () => {
    window.location.hash = '#/create';
    render(<App />);
    await screen.findByRole('option', { name: /B\.Arch/ });
    fireEvent.change(screen.getByLabelText('Exam format'), { target: { value: 'jee-barch-2026' } });
    await uploadCsv('question_id,section,question_type,question_text,correct_answer\nX1,Drawing,MCQ,Draw a house,A\n', 'bad.csv');
    expect(await screen.findByText(/Unknown section "Drawing"/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save test' }).disabled).toBe(true);
  });

  it('creates, takes, resumes, submits and scores a JEE B.Arch test', async () => {
    window.location.hash = '#/create';
    render(<App />);
    await screen.findByRole('option', { name: /B\.Arch/ });
    fireEvent.change(screen.getByLabelText('Exam format'), { target: { value: 'jee-barch-2026' } });
    await uploadCsv(tpl('jee_barch_2026_sample.csv'), 'jee_sample.csv');
    const saveBtn = await screen.findByRole('button', { name: 'Save test' });
    fireEvent.change(screen.getByLabelText('Test name'), { target: { value: 'Mock 1' } });
    await waitFor(() => expect(saveBtn.disabled).toBe(false));
    expect(screen.getByText('5. Preview (10 questions)')).toBeTruthy();
    fireEvent.click(saveBtn);

    // Library
    expect(await screen.findByText('Mock 1')).toBeTruthy();
    expect(screen.getByText('Not attempted')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Start test' }));

    // Instructions
    await screen.findByText('General Instructions');
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'I am ready to begin' }));

    // Q1 (M1): choose A (correct)
    await screen.findByText('Question 1');
    expect(screen.getByTestId('cbt-timer').textContent).toMatch(/0[23]:[05]\d:\d\d/);
    expect(screen.getByText('Drawing Test (Part III)')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('radio')[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Save & Next' }));

    // Q2 (M2): choose B (wrong)
    await screen.findByText('Question 2');
    fireEvent.click(screen.getAllByRole('radio')[1]);

    // Jump with the palette to Q5 (numerical) and use the keypad
    fireEvent.click(palette().getByRole('button', { name: '5' }));
    await screen.findByText('Question 5');
    fireEvent.click(keypad().getByRole('button', { name: '2' }));
    fireEvent.click(keypad().getByRole('button', { name: '1' }));
    fireEvent.click(keypad().getByRole('button', { name: '0' }));
    expect(screen.getByLabelText('Numerical answer').value).toBe('210');
    fireEvent.click(screen.getByRole('button', { name: 'Mark for Review & Next' }));
    await screen.findByText('Question 6');

    // Back to Q2: the earlier answer is still there
    fireEvent.click(palette().getByRole('button', { name: '2' }));
    await screen.findByText('Question 2');
    expect(screen.getAllByRole('radio')[1].checked).toBe(true);

    // Switch section: Aptitude Test, answer A1 = B (correct)
    fireEvent.click(screen.getByRole('button', { name: 'Aptitude Test' }));
    await screen.findByText('Question 7');
    fireEvent.click(screen.getAllByRole('radio')[1]);

    // Start the offline drawing timer
    fireEvent.click(screen.getByRole('button', { name: /Start Drawing Test timer/ }));
    expect(screen.getByRole('button', { name: 'Finished early' })).toBeTruthy();

    // Simulate a page refresh: unmount and render again at the same URL
    await pause();
    cleanup();
    render(<App />);
    await screen.findByText('Question 7');
    expect(screen.getAllByRole('radio')[1].checked).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Mathematics' }));
    await screen.findByText('Question 1');
    expect(screen.getAllByRole('radio')[0].checked).toBe(true);

    // Submit with confirmation
    fireEvent.click(screen.getByRole('button', { name: 'Submit Test' }));
    expect(await screen.findByText('Submit test?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, submit' }));

    // Results: M1 +4, M2 −1, M5 +4 (answered & marked is evaluated), A1 +4 = 11 / 40
    await screen.findByText('Result: Mock 1');
    expect(screen.getByTestId('stat-score').textContent).toBe('11 / 40');
    expect(screen.getByTestId('stat-correct').textContent).toBe('3');
    expect(screen.getByTestId('stat-incorrect').textContent).toBe('1');
    expect(screen.getByTestId('stat-unanswered').textContent).toBe('6');
    expect(screen.getByTestId('stat-accuracy').textContent).toBe('75%');
    expect(screen.getAllByText(/Not evaluated/).length).toBeGreaterThan(0);
    expect(screen.getByText(/f\(x\) = \(x - 2\)\^2 - 1/)).toBeTruthy(); // explanation shown

    const attempts = await db.all('attempts');
    expect(attempts).toHaveLength(1);
    expect(attempts[0]).toMatchObject({ status: 'submitted', autoSubmitted: false });
    expect(attempts[0].result.score).toBe(11);
  });
});
