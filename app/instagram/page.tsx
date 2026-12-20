import PageHeader from '@/components/PageHeader';
import { MASTHEAD, SHELL } from '@/app/_conta/estilos';
import InstagramConnect from './InstagramConnect';

export const metadata = { title: 'Instagram' };

export default function InstagramPage() {
  return (
    <main className={SHELL}>
      <PageHeader
        href="/instagram"
        className={MASTHEAD}
        description="Conecte a conta profissional da empresa. O painel guarda o token cifrado no servidor e o usa só para publicar e medir os posts que você aprovar."
      />
      <InstagramConnect />
    </main>
  );
}
