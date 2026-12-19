import { ART_THUMB, ART_THUMB_LG } from '@/app/_agencia/ui';

/** A miniatura de uma arte na caixa de Aprovações, pela rota de imagem que já existe (a imagem nunca vem no JSON). */
export default function ArtThumb({ imagem, large = false }: { imagem: { src: string; alt: string }; large?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={large ? ART_THUMB_LG : ART_THUMB} src={imagem.src} alt={imagem.alt} loading="lazy" />
  );
}
