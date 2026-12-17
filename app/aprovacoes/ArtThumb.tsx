import '../pedidos/arte.css';

/** A miniatura de uma arte na caixa de Aprovações, pela rota de imagem que já existe (a imagem nunca vem no JSON). */
export default function ArtThumb({ imagem, large = false }: { imagem: { src: string; alt: string }; large?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={large ? 'pa-thumb pa-thumb-lg' : 'pa-thumb'} src={imagem.src} alt={imagem.alt} loading="lazy" />
  );
}
