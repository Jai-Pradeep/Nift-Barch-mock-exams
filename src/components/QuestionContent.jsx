import { isImageRef, resolveImage } from '../lib/answers';

/** Option text, or an image when the option is an image reference. */
export function OptionText({ text, images }) {
  if (isImageRef(text)) return <img className="opt-img" src={resolveImage(text, images)} alt="option" />;
  return <span className="pre">{text}</span>;
}

/** Question text and image (no answer controls). */
export function QuestionStem({ q, images }) {
  return (
    <div className="stem">
      {q.text && <div className="q-text pre">{q.text}</div>}
      {q.image && <img className="q-img" src={resolveImage(q.image, images)} alt={`Figure for question ${q.id}`} />}
    </div>
  );
}

/** Read-only options list with optional correct/selected highlighting. */
export function OptionsReadOnly({ q, images, selected = [], showCorrect = false }) {
  if (!q.options.length) return null;
  const correct = showCorrect && Array.isArray(q.correct) ? q.correct : [];
  return (
    <ol className="opts-ro">
      {q.options.map((o) => {
        const cls = [
          correct.includes(o.key) ? 'is-correct' : '',
          selected.includes(o.key) ? 'is-selected' : '',
          selected.includes(o.key) && showCorrect && !correct.includes(o.key) ? 'is-wrong' : '',
        ].join(' ');
        return (
          <li key={o.key} className={cls}>
            <span className="opt-key">({o.key})</span> <OptionText text={o.text} images={images} />
            {correct.includes(o.key) && <span className="tick"> ✔ correct</span>}
            {selected.includes(o.key) && <span className="you"> ← your answer</span>}
          </li>
        );
      })}
    </ol>
  );
}
