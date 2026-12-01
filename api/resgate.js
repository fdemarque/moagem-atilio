// EMERGÊNCIA (01/12/2026): recebe a cópia de tudo o que o navegador do
// aparelho guarda e grava no Vercel Blob (store privado), para resgatar os
// registros feitos depois de 07/11/2026 que não chegaram à planilha.
const MAX = 4 * 1024 * 1024;

async function readBody(req) {
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  if (req.body && typeof req.body === 'object') return JSON.stringify(req.body);
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}
const clean = (value, size) => String(value ?? '').replace(/[^A-Za-z0-9._-]/g, '_').slice(0, size);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) return res.status(500).json({ ok: false, erro: 'sem_token' });
  // Leitura pelo responsável: GET ?chave=...&listar=1 ou ?chave=...&arquivo=<pathname>
  if (req.method === 'GET') {
    if (!process.env.RESGATE_CHAVE || req.query?.chave !== process.env.RESGATE_CHAVE) return res.status(403).json({ ok: false });
    if (req.query.arquivo) {
      const list = await (await fetch(`https://blob.vercel-storage.com/?prefix=${encodeURIComponent(req.query.arquivo)}&limit=1`, { headers: { authorization: `Bearer ${token}`, 'x-api-version': '7' } })).json();
      const blob = list.blobs?.find(b => b.pathname === req.query.arquivo);
      if (!blob) return res.status(404).json({ ok: false });
      const file = await fetch(blob.url, { headers: { authorization: `Bearer ${token}` } });
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      return res.status(file.status).send(await file.text());
    }
    const all = []; let cursor;
    do {
      const page = await (await fetch(`https://blob.vercel-storage.com/?prefix=resgate/&limit=1000${cursor ? `&cursor=${cursor}` : ''}`, { headers: { authorization: `Bearer ${token}`, 'x-api-version': '7' } })).json();
      all.push(...(page.blobs || []).map(b => ({ pathname: b.pathname, size: b.size, uploadedAt: b.uploadedAt })));
      cursor = page.hasMore ? page.cursor : null;
    } while (cursor);
    return res.status(200).json({ ok: true, arquivos: all });
  }
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  try {
    const body = await readBody(req);
    if (!body || body.length > MAX) return res.status(413).json({ ok: false, erro: 'tamanho' });
    const host = clean(req.headers.host, 60);
    const id = clean(req.query?.id, 80) || `sem-id-${Date.now()}`;
    const parte = clean(req.query?.parte, 20) || '0';
    const pathname = `resgate/${host}/${id}/${parte}.json`;
    const response = await fetch(`https://blob.vercel-storage.com/${pathname}`, {
      method: 'PUT', body,
      headers: { authorization: `Bearer ${token}`, 'x-api-version': '7', 'x-vercel-blob-access': 'private', 'x-content-type': 'application/json', 'x-add-random-suffix': '0', 'x-allow-overwrite': '1' },
    });
    if (!response.ok) return res.status(502).json({ ok: false, erro: (await response.text()).slice(0, 300) });
    return res.status(200).json({ ok: true, pathname });
  } catch (error) {
    return res.status(500).json({ ok: false, erro: String(error?.message || error).slice(0, 300) });
  }
}
