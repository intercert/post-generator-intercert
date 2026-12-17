// Tela provisória dos leads: a frente dos leads a substitui (app/leads/*). Existe só para o atalho do dock não dar 404.
export const metadata = { title: 'Leads' };

export default function LeadsPage() {
  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-semibold">Leads</h1>
      <p className="mt-2 opacity-70">O quadro de leads chega em breve.</p>
    </main>
  );
}
