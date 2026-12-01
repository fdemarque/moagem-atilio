import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Production must ship already connected to the spreadsheet (loss of 11/2026):
// the build fails if VITE_CONEXAO_PLANILHA is missing or invalid on Vercel production.
const code = process.env.VITE_CONEXAO_PLANILHA || '';
if (process.env.VERCEL_ENV === 'production') {
  let ok = false;
  try { const v = JSON.parse(Buffer.from(code.trim().replace(/^.*#conectar=/, '').replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')); ok = /^https:\/\/script\.google(usercontent)?\.com\/.+\/exec$/.test(v.u) && typeof v.t === 'string' && v.t.length >= 16; } catch { ok = false; }
  if (!ok) throw new Error('VITE_CONEXAO_PLANILHA ausente ou inválida: o app não pode ir para produção sem conexão com a planilha.');
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true
  }
});
