import { EYEBROW, LEAD, MASTHEAD, MASTHEAD_H1, SHELL } from '@/app/_conta/estilos';
import InstagramConnect from './InstagramConnect';

export const metadata = { title: 'Instagram' };

export default function InstagramPage() {
  return (
    <main className={SHELL}>
      <header className={MASTHEAD}>
        <p className={EYEBROW}>Conexão</p>
        <h1 className={MASTHEAD_H1}>Instagram</h1>
        <p className={LEAD}>
          Conecte a conta profissional da empresa. O painel guarda o token cifrado no servidor e o usa só para publicar e
          medir os posts que você aprovar.
        </p>
      </header>
      <InstagramConnect />
    </main>
  );
}
