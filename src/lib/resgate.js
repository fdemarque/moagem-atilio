// EMERGÊNCIA (01/12/2026): copia TUDO o que este navegador guarda para o app
// (todos os bancos IndexedDB, todas as cópias automáticas e o localStorage) e
// envia para /api/resgate. Roda sozinho ao abrir o app e pelo botão na tela.
// Não altera nem apaga nada no aparelho.
const PART = 2.5 * 1024 * 1024;
const OK_KEY = 'moagem-resgate-ok';
let running = null;

export let lastStatus = { status: 'collecting' };
const emit = detail => { lastStatus = detail; try { window.dispatchEvent(new CustomEvent('moagem-resgate', { detail })); } catch { /* ignore */ } };

async function serialize(value) {
  if (value instanceof Blob) {
    return { __blob: value.type, data: await new Promise(resolve => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = () => resolve(null); r.readAsDataURL(value); }) };
  }
  if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) return serialize(new Blob([value]));
  if (value instanceof Date) return { __date: value.toISOString() };
  if (Array.isArray(value)) { const out = []; for (const v of value) out.push(await serialize(v)); return out; }
  if (value && typeof value === 'object') { const out = {}; for (const [k, v] of Object.entries(value)) out[k] = await serialize(v); return out; }
  return value;
}

function dumpDb(name) {
  return new Promise(resolve => {
    let request;
    try { request = indexedDB.open(name); } catch (error) { resolve({ name, erro: String(error) }); return; }
    // The database did not exist: do not create it.
    request.onupgradeneeded = () => { try { request.transaction.abort(); } catch { /* ignore */ } };
    request.onerror = () => resolve({ name, erro: String(request.error) });
    request.onblocked = () => resolve({ name, erro: 'blocked' });
    request.onsuccess = () => {
      const db = request.result, stores = [...db.objectStoreNames], result = { name, version: db.version, stores: {} };
      if (!stores.length) { db.close(); resolve(result); return; }
      let tx;
      try { tx = db.transaction(stores); } catch (error) { db.close(); resolve({ ...result, erro: String(error) }); return; }
      for (const store of stores) {
        const keys = tx.objectStore(store).getAllKeys(), values = tx.objectStore(store).getAll();
        values.onsuccess = () => { result.stores[store] = { keys: keys.result, values: values.result }; };
      }
      tx.oncomplete = () => { db.close(); resolve(result); };
      tx.onerror = tx.onabort = () => { db.close(); resolve({ ...result, erro: String(tx.error) }); };
    };
  });
}

export async function collect() {
  const local = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); local[k] = localStorage.getItem(k); } } catch { /* ignore */ }
  let names = [];
  try { names = (await indexedDB.databases()).map(d => d.name).filter(Boolean); } catch { /* not supported */ }
  if (!names.includes('moagem-atilio-local')) names.push('moagem-atilio-local');
  const bancos = [];
  for (const name of names) bancos.push(await serialize(await dumpDb(name)));
  let persisted = null, estimate = null;
  try { persisted = await navigator.storage?.persisted?.(); estimate = await navigator.storage?.estimate?.(); } catch { /* ignore */ }
  return { origem: location.origin, quando: new Date().toISOString(), ua: navigator.userAgent, standalone: Boolean(matchMedia?.('(display-mode: standalone)').matches), persisted, estimate, localStorage: local, bancos };
}

function summary(dump) {
  const db = dump.bancos.find(b => b.name === 'moagem-atilio-local');
  const docs = db?.stores?.documents, i = docs?.keys?.indexOf('state') ?? -1;
  const state = i >= 0 ? docs.values[i] : null;
  const movs = state?.payload?.movimentacoes || [];
  const last = movs.reduce((m, r) => (r.data_movimentacao > m ? r.data_movimentacao : m), '');
  return { registros: movs.length, clientes: (state?.payload?.clientes || []).length, ultimaData: last, copias: db?.stores?.backups?.keys?.length || 0, last_updated: state?.last_updated || '' };
}

async function post(id, parte, body) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const response = await fetch(`/api/resgate?id=${encodeURIComponent(id)}&parte=${encodeURIComponent(parte)}`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body, cache: 'no-store', credentials: 'omit' });
      if (response.ok) return;
    } catch { /* retry */ }
    await new Promise(r => setTimeout(r, 1500 * (attempt + 1)));
  }
  throw new Error('Sem resposta do servidor.');
}

// force: send even if this same content was already sent.
export function rescue({ force = false } = {}) {
  if (running) return running;
  running = (async () => {
    emit({ status: 'collecting' });
    const dump = await collect();
    const info = summary(dump);
    const fingerprint = JSON.stringify(info);
    if (!force && localStorage.getItem(OK_KEY) === fingerprint) { emit({ status: 'ok', info, already: true }); return info; }
    if (navigator.onLine === false) { emit({ status: 'offline', info }); throw new Error('offline'); }
    emit({ status: 'sending', info });
    const id = `${new Date().toISOString().replace(/[:.]/g, '-')}-${Math.random().toString(36).slice(2, 8)}`;
    // 1) Essential and small first: summary, localStorage and the current documents.
    const essential = { ...dump, resumo: info, bancos: dump.bancos.map(b => ({ ...b, stores: Object.fromEntries(Object.entries(b.stores || {}).filter(([s]) => s !== 'backups')) })) };
    await post(id, '00-essencial', JSON.stringify(essential));
    // 2) Everything (including all automatic copies), in slices.
    const all = JSON.stringify({ ...dump, resumo: info });
    const total = Math.ceil(all.length / PART);
    for (let i = 0; i < total; i++) await post(id, `completo-${String(i + 1).padStart(3, '0')}-de-${String(total).padStart(3, '0')}`, all.slice(i * PART, (i + 1) * PART));
    localStorage.setItem(OK_KEY, fingerprint);
    emit({ status: 'ok', info });
    return info;
  })().catch(error => { emit({ status: 'error', error: String(error?.message || error) }); throw error; })
    .finally(() => { running = null; });
  return running;
}

export function startRescue() {
  const attempt = () => rescue().catch(() => {});
  // Wait for the app to open its local database first.
  setTimeout(attempt, 2500);
  window.addEventListener('online', attempt);
  // Keep trying while the app is open, until it succeeds.
  setInterval(() => { attempt(); }, 120000);
}
