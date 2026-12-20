'use client';

import { useId, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';

// Só aceita caminhos internos, para o ?next= não virar redirecionamento aberto.
function destination() {
  const next = new URLSearchParams(window.location.search).get('next');
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

/** As etapas do funil, do topo (largo) à base: é o desenho do painel da esquerda. */
const ETAPAS = [
  { nome: 'Atração', largura: 'w-full', tom: 'bg-brand text-on-brand' },
  { nome: 'Interesse', largura: 'w-[84%]', tom: 'bg-brand/70 text-on-brand' },
  { nome: 'Decisão', largura: 'w-[68%]', tom: 'bg-brand/45 text-ink' },
  { nome: 'Relacionamento', largura: 'w-[56%]', tom: 'bg-pop text-on-pop' }
];

const CAMPO =
  'w-full min-h-12 px-4 border border-line-strong rounded-(--radius-control) bg-surface text-ink text-base placeholder:text-muted focus-visible:outline-2! focus-visible:outline-accent!';
const ROTULO = 'text-[0.875rem] font-semibold';

/** Marca do InterCert Studio: três hexágonos com o funil no vão. O vão é recortado por máscara, sobre qualquer fundo. */
function Marca() {
  const id = useId();
  return (
    <div className="flex items-center gap-3 text-ink">
      <svg aria-hidden="true" viewBox="42 10 660 660" className="size-14 flex-none">
        <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="720" height="720">
          <rect width="720" height="720" fill="#fff" />
          <path transform="translate(278 266) rotate(-29)" d="M-134,0H134L26,150V212L-26,232V150Z" fill="#000" stroke="#000" strokeWidth="46" strokeLinejoin="round" />
        </mask>
        <path d="M350,164L277,290.4L131,290.4L58,164L131,37.6L277,37.6ZM355,514L282,640.4L136,640.4L63,514L136,387.6L282,387.6ZM670,338L597,464.4L451,464.4L378,338L451,211.6L597,211.6Z" fill="currentColor" stroke="currentColor" strokeWidth="16" strokeLinejoin="round" mask={`url(#${id})`} />
        <g transform="translate(278 266) rotate(-29)" fill="#FF6B1A" stroke="#FF6B1A" strokeWidth="10" strokeLinejoin="round">
          <path d="M-134,0H134L101.5,46H-101.5Z" />
          <path d="M-88.8,64H88.8L56.2,110H-56.2Z" />
          <path d="M-43.5,128H43.5L26,150V212L-26,232V150Z" />
        </g>
      </svg>
      <span className="font-display text-[1.375rem] font-bold tracking-[-0.01em]">
        InterCert <span className="font-normal text-[#FF6B1A]">Studio</span>
      </span>
    </div>
  );
}

export default function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setError('');
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || 'Não foi possível entrar.');
      }
      // Navegação completa para recarregar layout e dados já autenticados.
      window.location.assign(destination());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível entrar.');
      setSending(false);
    }
  }

  return (
    <main className="grid min-h-dvh bg-background text-foreground min-[900px]:grid-cols-[1.15fr_1fr]">
      <aside className="hidden min-[900px]:flex flex-col justify-between gap-10 p-12 border-r border-line bg-[radial-gradient(90%_60%_at_0%_0%,color-mix(in_srgb,var(--brand)_28%,transparent),transparent_70%)]">
        <Marca />
        <div className="flex flex-col gap-5 max-w-[34rem]">
          <p className="font-display text-[2.75rem] font-bold leading-[1.08] tracking-[-0.02em]">
            Sua agência de marketing, <span className="text-brand-text">com IA</span>.
          </p>
          <p className="text-muted text-[1.0625rem]">Posts, arte, legenda e funil em um só lugar. Nada vai ao ar sem a sua aprovação.</p>
          <ul aria-label="Etapas do funil" className="flex flex-col items-center gap-1.5 m-0 mt-4 p-0 list-none max-w-[26rem]">
            {ETAPAS.map((etapa) => (
              <li key={etapa.nome} className={`${etapa.largura} ${etapa.tom} py-2.5 rounded-lg text-center text-[0.875rem] font-semibold`}>
                {etapa.nome}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-muted text-[0.8125rem]">Acesso restrito à equipe.</p>
      </aside>

      <section className="flex flex-col items-center justify-center gap-8 p-6">
        <div className="min-[900px]:hidden">
          <Marca />
        </div>
        <form method="post" onSubmit={handleSubmit} className="flex flex-col gap-5 w-full max-w-[23rem]">
          <div>
            <h1 className="text-[2rem] font-bold leading-[1.15]">Entrar</h1>
            <p className="mt-1 text-muted">Use o e-mail e a senha do painel.</p>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className={ROTULO}>E-mail</span>
            <input className={CAMPO} type="email" name="email" autoComplete="username" placeholder="voce@empresa.com.br" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>

          <div className="flex flex-col gap-1.5">
            <label className={ROTULO} htmlFor="senha">Senha</label>
            <div className="relative">
              <input id="senha" className={`${CAMPO} pr-12`} type={show ? 'text' : 'password'} name="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Esconder a senha' : 'Mostrar a senha'} aria-pressed={show} className="absolute top-1/2 right-1 -translate-y-1/2 grid place-items-center size-10 rounded-lg text-muted cursor-pointer hover:text-ink">
                {show ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="px-4 py-3 border border-danger rounded-(--radius-control) bg-danger-wash text-[0.875rem]">
              {error}
            </p>
          )}

          <button type="submit" disabled={sending} className="flex items-center justify-center gap-2 min-h-12 rounded-full bg-accent text-on-accent font-semibold cursor-pointer hover:bg-accent-hover disabled:opacity-60 disabled:cursor-wait">
            {sending && <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />}
            {sending ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
      </section>
    </main>
  );
}
