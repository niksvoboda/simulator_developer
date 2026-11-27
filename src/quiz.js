/** Сборка теста из пула вариантов одного вопроса и строгий скоринг. */

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const sample = (arr, n) => shuffle(arr).slice(0, Math.max(0, Math.min(n, arr.length)));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * question: { id, text, correct: [{text,why}], incorrect: [{text,why}], show }
 * Берём 6–7 вариантов из пула, из них 3–4 верных, порядок каждый раз новый.
 */
export function buildQuestion(question, defaultSize = 6) {
  if (!question || !question.correct?.length || !question.incorrect?.length) return null;

  const correct = question.correct.map((o) => ({ text: o.text, why: o.why || '', correct: true }));
  const incorrect = question.incorrect.map((o) => ({ text: o.text, why: o.why || '', correct: false }));

  const size = question.show || defaultSize || 6;
  const total = Math.min(size + (Math.random() < 0.5 ? 1 : 0), correct.length + incorrect.length);
  const ratio = correct.length / (correct.length + incorrect.length);

  // jitter: иногда 3 верных, иногда 4 — чтобы нельзя было заучить «правильных всегда 3»
  const nc = clamp(Math.round(total * ratio + (Math.random() * 0.6 - 0.3)), 1, Math.min(correct.length, total - 1));
  const nw = Math.min(total - nc, incorrect.length);

  if (nc + nw < 4) return null;

  return {
    id: question.id,
    text: question.text,
    options: shuffle([...sample(correct, nc), ...sample(incorrect, nw)]),
    correctCount: nc,
  };
}

/** picked — массив индексов выбранных вариантов. */
export function scoreSelection(options, picked) {
  const set = new Set(picked);
  let hits = 0;
  let missedN = 0;
  let wrongN = 0;
  options.forEach((o, i) => {
    const on = set.has(i);
    if (o.correct && on) hits++;
    else if (o.correct) missedN++;
    else if (on) wrongN++;
  });
  const max = options.filter((o) => o.correct).length;
  return { hits, max, missedN, wrongN, ok: missedN === 0 && wrongN === 0 };
}
