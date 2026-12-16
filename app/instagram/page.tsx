import InstagramConnect from './InstagramConnect';

export const metadata = { title: 'Instagram' };

export default function InstagramPage() {
  return (
    <main className="shell">
      <header className="masthead">
        <p className="eyebrow">Conexão</p>
        <h1>Instagram</h1>
        <p className="lead">
          Conecte a conta profissional da empresa. O painel guarda o token cifrado no servidor e o usa só para publicar e
          medir os posts que você aprovar.
        </p>
      </header>
      <InstagramConnect />
    </main>
  );
}
