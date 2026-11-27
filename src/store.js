const KEY = 'sa-trainer:v1';

const DEFAULT_CONFIG = {
  repo: '',           // "nickname/repo-с-контентом"
  branch: 'main',
  path: 'content',
  useLocal: true,     // сначала пробовать ./content рядом с приложением
  quizSize: 6,
  perCard: 1,         // вопросов на карточку в режиме «только тесты»; 0 = все
};

function blank() {
  return {
    version: 1,
    config: { ...DEFAULT_CONFIG },
    runs: [],
    localLessons: [],
    lessonCache: null,   // последняя удачная загрузка — для офлайна
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return blank();
    const p = JSON.parse(raw);
    return {
      ...blank(),
      ...p,
      config: { ...DEFAULT_CONFIG, ...(p.config || {}) },
      runs: Array.isArray(p.runs) ? p.runs : [],
      localLessons: Array.isArray(p.localLessons) ? p.localLessons : [],
    };
  } catch (e) {
    console.warn('store: сброс состояния', e);
    return blank();
  }
}

export const state = load();

let t = 0;

export function commit() {
  clearTimeout(t);
  t = setTimeout(flush, 300);
}

export function flush() {
  clearTimeout(t);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    // квота кончилась — режем историю и пробуем снова
    state.runs = state.runs.slice(-Math.max(20, Math.floor(state.runs.length / 2)));
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e2) {
      console.warn('store: сохранить не удалось', e2);
    }
  }
}

export function addRun(run) {
  state.runs.push(run);
  if (state.runs.length > 400) state.runs = state.runs.slice(-400);
  flush();
}

export const lessonRuns = (lessonId) => state.runs.filter((r) => r.lessonId === lessonId);

export function exportAll() {
  return JSON.stringify({ exportedAt: new Date().toISOString(), ...state }, null, 2);
}

export function importAll(text) {
  const p = JSON.parse(text);
  if (!p || typeof p !== 'object') throw new Error('это не JSON-объект');
  if (Array.isArray(p.runs)) state.runs = p.runs;
  if (p.config) state.config = { ...DEFAULT_CONFIG, ...p.config };
  if (Array.isArray(p.localLessons)) state.localLessons = p.localLessons;
  flush();
}

export function clearRuns() {
  state.runs = [];
  flush();
}

export { DEFAULT_CONFIG, KEY };
