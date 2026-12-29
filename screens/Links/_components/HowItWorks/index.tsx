const STEPS = [
  { title: 'Crie um link', text: 'Um para cada lugar: um story, um anúncio, uma mensagem.' },
  { title: 'Divulgue', text: 'Copie o endereço e cole no lugar escolhido.' },
  { title: 'Receba o contato', text: 'A pessoa preenche nome e telefone ou e-mail e aparece no Quadro de leads, já com o lugar de onde veio.' }
];

/** A tela em três passos, sempre à vista. */
export default function HowItWorks() {
  return (
    <ol className="grid gap-x-6 gap-y-4 rounded-2xl border border-line bg-surface p-5 min-[760px]:grid-cols-3" aria-label="Como funciona">
      {STEPS.map((step, i) => (
        <li key={step.title} className="flex gap-3">
          <span className="grid size-7 flex-none place-items-center rounded-full bg-surface-variant font-mono text-[0.8125rem] font-medium text-accent-text" aria-hidden="true">
            {i + 1}
          </span>
          <div>
            <p className="font-semibold">{step.title}</p>
            <p className="text-[0.875rem] text-muted">{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
