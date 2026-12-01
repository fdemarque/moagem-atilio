import React, { useEffect, useState } from 'react';
import Banner from './ui/Banner.jsx';
import Button from './ui/Button.jsx';
import { rescue, lastStatus } from '../lib/resgate.js';

// EMERGÊNCIA (01/12/2026): mostra o envio da cópia de todos os registros.
export default function RescueBanner() {
  const [state, setState] = useState(() => lastStatus);
  useEffect(() => { const on = e => setState(e.detail); window.addEventListener('moagem-resgate', on); return () => window.removeEventListener('moagem-resgate', on); }, []);
  const send = () => rescue({ force: true }).catch(() => {});
  const info = state.info;
  const count = info ? ` (${info.registros} registros${info.ultimaData ? `, último em ${info.ultimaData.split('-').reverse().join('/')}` : ''})` : '';
  if (state.status === 'ok') return <Banner kind="notice" action={<Button onClick={send}>Enviar de novo</Button>}>Cópia dos seus registros enviada{count}.</Banner>;
  if (state.status === 'sending' || state.status === 'collecting') return <Banner kind="note">Enviando a cópia dos seus registros{count}… Deixe o aplicativo aberto.</Banner>;
  const reason = state.status === 'offline' ? 'Sem internet. Ligue a internet e toque no botão.' : 'Não consegui enviar a cópia dos registros.';
  return <Banner kind="error" action={<Button variant="primary" onClick={send}>Enviar meus registros</Button>}>{reason}</Banner>;
}
