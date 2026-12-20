import { redirect } from 'next/navigation';

// A tela de Insights virou a tela Posts; o endereço antigo continua levando até ela.
export default function InsightsPage() {
  redirect('/posts');
}
