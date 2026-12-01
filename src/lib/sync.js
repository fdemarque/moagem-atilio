import { readSyncState, applyRemote } from './storage.js';
import { ENTITIES } from './document.js';

const CONNECTION_KEY = 'moagem-conexao';
const BATCH_BYTES = 8 * 1024 * 1024;

// Connection code = base64url(JSON {u: Apps Script /exec URL, t: token}).
export function parseConnectionCode(code) {
  const clean = String(code || '').trim().replace(/^.*#conectar=/, '').replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  try {
    const value = JSON.parse(atob(clean + '='.repeat((4 - clean.length % 4) % 4)));
    if (/^https:\/\/script\.google(usercontent)?\.com\/.+\/exec$/.test(value.u) && typeof value.t === 'string' && value.t.length >= 16) return { url: value.u, token: value.t };
  } catch { /* invalid below */ }
  throw new Error('Código de conexão inválido. Confira se copiou o código inteiro.');
}
// The spreadsheet connection is built into the app (VITE_CONEXAO_PLANILHA on
// Vercel): no device ever depends on someone typing a code (loss of 11/2026).
function embedded() {
  try { const code = import.meta.env?.VITE_CONEXAO_PLANILHA; return code ? parseConnectionCode(code) : null; } catch { return null; }
}
export const EMBEDDED_CONNECTION = embedded();
export function storedConnection() {
  try { const value = JSON.parse(localStorage.getItem(CONNECTION_KEY)); return value?.url && value?.token ? value : null; } catch { return null; }
}
export function chooseConnection(stored, builtIn) { return stored || builtIn || null; }
export function readConnection() { return chooseConnection(storedConnection(), EMBEDDED_CONNECTION); }
export function saveConnection(connection) { localStorage.setItem(CONNECTION_KEY, JSON.stringify(connection)); }
export function forgetConnection() { localStorage.removeItem(CONNECTION_KEY); }

// Pending records grouped in batches below the request budget.
export function pendingBatches(document, meta) {
  const batches = [], acks = [];
  let current = { clientes: [], movimentacoes: [] }, ack = [], size = 0;
  for (const entity of ENTITIES) for (const row of document?.payload[entity] || []) {
    const k = `${entity}:${row.uuid}`;
    if (meta.pending[k] !== row.updated_at) continue;
    const bytes = JSON.stringify(row).length;
    if (size && size + bytes > BATCH_BYTES) { batches.push(current); acks.push(ack); current = { clientes: [], movimentacoes: [] }; ack = []; size = 0; }
    current[entity].push(row); ack.push([k, row.updated_at]); size += bytes;
  }
  batches.push(current); acks.push(ack);
  return { batches, acks };
}

const STATUS = {
  setup: 'Salvo neste aparelho. Ainda não conectado à planilha.',
  offline: 'Salvo neste aparelho. Sem internet: envio para a planilha quando voltar.',
  sending: 'Salvo neste aparelho. Enviando para a planilha…',
  saved: 'Salvo neste aparelho e na planilha.',
  access: 'Salvo neste aparelho. O código de conexão foi recusado: conecte de novo.',
  error: 'Salvo neste aparelho. A planilha não respondeu; nova tentativa em breve.',
  refused: 'Salvo neste aparelho. A planilha recusou registro(s); veja a aba Registro da planilha.',
};

export function startSync(onStatus, { fetchImpl = (...args) => fetch(...args), interval = 60000 } = {}) {
  let stopped = false, running = false, again = false, timer, retry = interval, pendingNow = 0;
  // `pending`: saved here and not yet confirmed by the spreadsheet. Always shown.
  const status = (kind, detail) => onStatus({ kind, text: STATUS[kind], detail, pending: pendingNow });
  const countPending = async () => { try { pendingNow = Object.keys((await readSyncState()).meta.pending).length; } catch { /* keep last */ } };
  async function call(connection, body) {
    // text/plain avoids a CORS preflight, which Apps Script does not answer.
    const response = await fetchImpl(connection.url, { method: 'POST', body: JSON.stringify({ token: connection.token, ...body }), redirect: 'follow', credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(120000) });
    const result = await response.json().catch(() => ({ ok: false, erro: 'Resposta inválida da planilha.' }));
    if (!result.ok) { const error = new Error(result.erro || 'Falha na planilha.'); error.access = result.codigo === 'acesso'; throw error; }
    return result;
  }
  function schedule(delay = 1500) { clearTimeout(timer); if (!stopped) timer = setTimeout(run, delay); }
  async function run() {
    if (stopped) return;
    if (running) { again = true; return; }
    const connection = readConnection();
    // After the await, re-check: a connection or the network may have arrived meanwhile
    // (never push back a send that was just scheduled).
    if (!connection) { await countPending(); if (readConnection()) { schedule(0); return; } status('setup'); schedule(interval); return; }
    if (globalThis.navigator?.onLine === false) { await countPending(); if (globalThis.navigator?.onLine !== false) { schedule(0); return; } status('offline'); schedule(interval); return; }
    running = true; again = false;
    try {
      const { document, meta } = await readSyncState();
      const { batches, acks } = pendingBatches(document, meta);
      pendingNow = acks.flat().length;
      if (pendingNow) status('sending');
      let cursor = meta.cursor, more = true, rejected = 0;
      for (let i = 0; i < batches.length || more; i++) {
        const result = await call(connection, { acao: 'sincronizar', desde: cursor, ...(batches[i] || {}) });
        // A refused record stays pending: it is never acknowledged as saved.
        const refused = new Set((result.rejeitados || []).map(r => r.uuid));
        rejected += refused.size;
        await applyRemote(result, (acks[i] || []).filter(([k]) => !refused.has(k.split(':')[1])));
        cursor = result.cursor; more = result.mais;
        if (refused.size) console.warn('Registros recusados pela planilha:', result.rejeitados);
      }
      retry = interval;
      await countPending();
      if (rejected) status('refused', `${rejected} registro(s) recusado(s) pela planilha.`);
      else status('saved');
      schedule(again ? 0 : interval);
    } catch (error) {
      await countPending();
      // A refused stored code falls back to the built-in connection.
      if (error.access && EMBEDDED_CONNECTION && connection.token !== EMBEDDED_CONNECTION.token) { forgetConnection(); retry = interval; schedule(0); return; }
      status(error.access ? 'access' : 'error', error.message);
      schedule(retry); retry = Math.min(retry * 2, 10 * interval);
    } finally { running = false; }
  }
  const changed = event => { if (!event?.detail?.remote) schedule(); };
  const online = () => schedule(0), offline = () => { countPending().then(() => status('offline')); };
  const visible = () => { if (globalThis.document?.visibilityState !== 'hidden') schedule(0); };
  window.addEventListener('moagem-change', changed); window.addEventListener('online', online); window.addEventListener('offline', offline); window.addEventListener('focus', visible);
  globalThis.document?.addEventListener?.('visibilitychange', visible);
  schedule(0);
  return {
    retry: () => { retry = interval; schedule(0); },
    async connect(code) {
      const connection = parseConnectionCode(code);
      await call(connection, { acao: 'verificar' });
      saveConnection(connection); schedule(0);
    },
    stop: () => { stopped = true; clearTimeout(timer); window.removeEventListener('moagem-change', changed); window.removeEventListener('online', online); window.removeEventListener('offline', offline); window.removeEventListener('focus', visible); globalThis.document?.removeEventListener?.('visibilitychange', visible); },
  };
}
