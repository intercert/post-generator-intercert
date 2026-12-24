'use client';

import PageHeader from '@/components/ui/PageHeader';
import { Suspense, useCallback, useRef, useState } from 'react';
import type { BriefingFormat } from '@/lib/agents/order-types';
import './criar-post.css';
import ModePicker from './_components/ModePicker';
import OrderMode from './_components/OrderMode';
import PostMode from './_components/PostMode';
import ScriptMode from './_components/ScriptMode';
import UrlWatcher from './_components/UrlWatcher';
import { EMPTY_DRAFT, NOTHING_SEEN, dayHref, daySeen, modeHref, readArrival, withParams, type Draft, type Mode } from './modes';

/** Troca o endereço sem recarregar. Uma geração pode terminar com o dono já em outra tela: aí o endereço é dela. */
function replaceUrl(href: string) {
  if (window.location.pathname === '/') window.history.replaceState(window.history.state, '', href);
}

/**
 * Criar post: um lugar só para os três jeitos de criar. O tema e o objetivo são os mesmos nos três, e cada modo, depois de
 * aberto, continua montado (escondido): trocar não perde o que foi digitado nem interrompe o que está sendo gerado.
 */
export default function CriarPost() {
  // `null` até o endereço ser lido, para o modo errado não aparecer antes
  const [mode, setMode] = useState<Mode | null>(null);
  const [visited, setVisited] = useState<readonly Mode[]>([]);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [formato, setFormato] = useState<BriefingFormat | ''>('');
  const [scriptId, setScriptId] = useState<string | null>(null);
  // Conta os links que chegam com um texto ou um dia novo: o post aberto recomeça
  const [arrival, setArrival] = useState(0);
  const seen = useRef(NOTHING_SEEN);

  const show = useCallback((next: Mode) => {
    setMode(next);
    setVisited((list) => (list.includes(next) ? list : [...list, next]));
  }, []);

  const readUrl = useCallback(
    (search: string) => {
      const params = new URLSearchParams(search);
      const next = readArrival(params, seen.current);
      seen.current = next.seen;
      show(next.mode);
      setScriptId(params.get('id'));
      if (next.draft) setDraft(next.draft);
      if (next.formato !== null) setFormato(next.formato);
      if (next.fresh) setArrival((n) => n + 1);
    },
    [show]
  );

  function chooseMode(next: Mode) {
    show(next);
    replaceUrl(modeHref(window.location.search, next));
  }

  const openScript = useCallback((id: string | null) => {
    setScriptId(id);
    replaceUrl(withParams(window.location.search, { id }));
  }, []);

  const writeDay = useCallback((date: string, slot: number) => {
    // Anotado antes de mudar o endereço: este dia é desta tela, não um link que chegou
    seen.current = { content: '', day: daySeen(date, slot) };
    replaceUrl(dayHref(window.location.search, date, slot));
  }, []);

  const setTema = useCallback((tema: string) => setDraft((d) => ({ ...d, tema })), []);
  const setObjetivo = useCallback((objetivo: string) => setDraft((d) => ({ ...d, objetivo })), []);
  /** Depois de um pedido entregue, limpa o que foi enviado, a não ser que o dono já tenha escrito outra coisa. */
  const clearSent = useCallback(
    (sent: Draft) => setDraft((d) => (d.tema === sent.tema && d.objetivo === sent.objetivo ? EMPTY_DRAFT : d)),
    []
  );

  return (
    <main className="flex flex-col gap-5 w-full max-w-[1360px] mx-auto pt-3 pb-6 px-[clamp(16px,3vw,32px)]">
      <PageHeader href="/" description="Escolha como criar. O tema e o objetivo que você escrever valem para os três jeitos." />
      <ModePicker mode={mode} onMode={chooseMode} />
      <Suspense fallback={null}>
        <UrlWatcher onUrl={readUrl} />
      </Suspense>

      {visited.includes('post') && (
        <div className="flex flex-col gap-5" hidden={mode !== 'post'}>
          <PostMode draft={draft} onTema={setTema} onObjetivo={setObjetivo} arrival={arrival} onDayWritten={writeDay} />
        </div>
      )}
      {visited.includes('pedir') && (
        <div hidden={mode !== 'pedir'}>
          <OrderMode draft={draft} onTema={setTema} onObjetivo={setObjetivo} formato={formato} onFormato={setFormato} onSent={clearSent} />
        </div>
      )}
      {visited.includes('roteiro') && (
        <div hidden={mode !== 'roteiro'}>
          <ScriptMode draft={draft} onTema={setTema} onObjetivo={setObjetivo} openId={scriptId} onOpen={openScript} />
        </div>
      )}
    </main>
  );
}
