// Tela provisória do fazedor de funil: a frente da tela a substitui (app/funil/*). Existe só para o atalho do dock não dar 404.
export const metadata = { title: 'Funil' };

export default function FunnelPage() {
  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-semibold">Funil</h1>
      <p className="mt-2 opacity-70">O Arquiteto de funil chega em breve.</p>
    </main>
  );
}
