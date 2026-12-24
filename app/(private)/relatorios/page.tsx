import LegacyRedirect from '@/screens/Resultados/_components/LegacyRedirect';

// Relatórios viraram a exportação de Resultados; o endereço antigo abre a janela de exportar.
export default function ReportsPage({ searchParams }: PageProps<'/relatorios'>) {
  return <LegacyRedirect from="relatorios" searchParams={searchParams} />;
}
