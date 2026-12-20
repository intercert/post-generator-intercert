import PageHeader from '@/components/ui/PageHeader';
import { MASTHEAD, SHELL } from '@/styles/conta';
import InstagramConnect from './_components/InstagramConnect';

export default function InstagramScreen() {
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
