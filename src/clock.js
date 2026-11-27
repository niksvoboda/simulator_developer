let hiddenSince = null;
let hiddenTotal = 0;

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenSince = performance.now();
  } else if (hiddenSince !== null) {
    hiddenTotal += performance.now() - hiddenSince;
    hiddenSince = null;
  }
});

/** Миллисекунды «видимой» работы с момента загрузки страницы. */
export function now() {
  const t = performance.now();
  const paused = hiddenSince !== null ? t - hiddenSince : 0;
  return Math.round(t - hiddenTotal - paused);
}

export function fmtDur(ms) {
  const s = Math.max(0, Math.round((ms || 0) / 1000));
  if (s < 60) return `${s} с`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m < 60) return r ? `${m}:${String(r).padStart(2, '0')}` : `${m} мин`;
  return `${Math.floor(m / 60)} ч ${m % 60} мин`;
}
