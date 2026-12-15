import InsightsTable from './InsightsTable';

export const metadata = { title: 'Insights' };

export default function InsightsPage() {
  return (
    <main className="shell">
      <header className="masthead">
        <h1>Insights</h1>
        <p className="lead">
          Os números dos posts que o painel publicou no Instagram. O painel os coleta sozinho; use o botão para buscar agora.
        </p>
      </header>
      <InsightsTable />
    </main>
  );
}
