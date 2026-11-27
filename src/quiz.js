/** Сборка теста из пула и подсчёт результата. Чистые функции. */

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
 * Возвращает { question, options:[{text, correct, why}], auto, correctCount } или null.
 * Пул 5 верных + 5 неверных, показываем 6–7, из них 3–4 верных.
 */
export function buildQuestion(card, allCards = [], defaultSize = 6) {
  let correct = [];
  let incorrect = [];
  const question = (card.quiz && card.quiz.question) || card.front;
  let auto = false;

  if (card.quiz) {
    correct = card.quiz.correct.map((o) => ({ text: o.text, why: o.why || '', correct: true }));
    incorrect = card.quiz.incorrect.map((o) => ({ text: o.text, why: o.why || '', correct: false }));
  } else {
    const pts = (card.points || []).slice(0, 4);
    if (pts.length < 2) return null;
    const pool = [];
    for (const c of allCards) {
      if (c.id === card.id) continue;
      for (const p of c.points || []) if (!pts.includes(p)) pool.push(p);
    }
    const uniq = [...new Set(pool)];
    if (uniq.length < 2) return null;
    correct = pts.map((text) => ({ text, why: '', correct: true }));
    incorrect = sample(uniq, 4).map((text) => ({ text, why: '', correct: false }));
    auto = true;
  }

  if (!correct.length || !incorrect.length) return null;

  const size = (card.quiz && card.quiz.show) || defaultSize || 6;
  const total = Math.min(size + (Math.random() < 0.5 ? 1 : 0), correct.length + incorrect.length);
  const ratio = correct.length / (correct.length + incorrect.length);

  // jitter, чтобы иногда было 3 верных, иногда 4 — защита от заучивания набора
  const nc = clamp(Math.round(total * ratio + (Math.random() * 0.6 - 0.3)), 1, Math.min(correct.length, total - 1));
  const nw = Math.min(total - nc, incorrect.length);

  if (nc + nw < 4) return null;

  return {
    question,
    options: shuffle([...sample(correct, nc), ...sample(incorrect, nw)]),
    auto,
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
