import { LAYOUT_LABELS, type Brand } from '@/lib/brand';
import CopyBlock from './CopyBlock';
import type { CopyState, GeneratedPost } from './types';

/** O que sai depois de gerar: legenda, download e os prompts para gerar a arte em outra IA. */
export default function ResultPanel({
  current,
  generatedNow,
  brand,
  caption,
  copyState,
  onCaptionChange,
  onCaptionBlur,
  onCopy
}: {
  current: GeneratedPost;
  /** true quando o post acabou de ser gerado nesta tela; false quando é o post salvo do dia. */
  generatedNow: boolean;
  brand: Brand;
  caption: string;
  copyState: CopyState;
  onCaptionChange: (caption: string) => void;
  onCaptionBlur: () => void;
  onCopy: () => void;
}) {
  const captionFormat = current.format;
  const limit = captionFormat.captionLimit;
  const over = limit !== undefined && caption.length > limit;

  return (
    <>
      <span className="confirm">
        {generatedNow ? 'Pronto' : 'Post salvo deste dia'}, gerado com {current.usedProvider} ·{' '}
        {current.imageProvider.includes('arte completa')
          ? 'arte criada pela IA com referências'
          : `layout ${LAYOUT_LABELS[current.layout]}`}
      </span>
      {current.modoAviso && (
        <p role="alert" className="callout">
          <strong>{current.modo === 'template' ? 'A arte saiu pelo template.' : 'Confira a arte.'}</strong>{' '}
          {current.modoAviso}
        </p>
      )}
      {current.imageWarning && (
        <p role="alert" className="callout">
          <strong>A foto de fundo é um placeholder.</strong> {current.imageWarning} O prompt e o JSON abaixo
          continuam valendo para gerar a foto em outra IA.
        </p>
      )}

      <div>
        <div className="caption-head">
          <label className="q" htmlFor="legenda">
            {captionFormat.hasCaption ? 'Legenda do post' : 'Texto de apoio'}
          </label>
          <span className="counter" data-over={over} id="legenda-contador">
            {limit !== undefined
              ? `${caption.length} de ${limit} caracteres${over ? ', acima do limite' : ''}`
              : `${caption.length} caracteres`}
          </span>
        </div>
        <textarea
          id="legenda"
          className="input textarea"
          value={caption}
          onChange={(e) => onCaptionChange(e.target.value)}
          onBlur={onCaptionBlur}
          aria-describedby="legenda-contador"
        />
        {!captionFormat.hasCaption && (
          <p className="hint">Este formato não tem legenda. Use o texto de apoio se precisar de uma mensagem junto.</p>
        )}
        <div className="actions">
          <button
            type="button"
            className={`btn btn-quiet${copyState === 'copied' ? ' btn-ok' : ''}`}
            onClick={onCopy}
          >
            {copyState === 'copied'
              ? 'Copiado'
              : copyState === 'failed'
                ? 'Não foi possível copiar'
                : captionFormat.hasCaption
                  ? 'Copiar legenda'
                  : 'Copiar texto'}
          </button>
          <a className="btn btn-primary" href={current.imageUrl} download={current.fileName}>
            Baixar PNG
          </a>
        </div>
      </div>

      <section className="reuse" aria-labelledby="reuse-title">
        <h2 className="q" id="reuse-title">
          Para gerar a arte pronta em outra IA
        </h2>
        {current.postPrompt ? (
          <>
            <p className="hint">
              Cole no ChatGPT ou no Gemini com a <strong>logo</strong> e 2 ou 3 <strong>posts de referência</strong> anexados.
              Este prompt descreve o post inteiro: foto, textos, cards, logo e desenho de fundo.
            </p>
            {brand.logo && (
              <div className="actions">
                <a className="btn btn-quiet btn-small" href={brand.logo} download={`logo-${brand.nome.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`}>
                  Baixar a logo para anexar
                </a>
              </div>
            )}
            <CopyBlock
              label="Prompt do post completo"
              hint="Os textos estão escritos exatamente como devem aparecer na imagem."
              value={current.postPrompt}
              rows={14}
            />
            <CopyBlock
              label="JSON do post completo"
              hint="A mesma informação em formato estruturado, para ferramentas que aceitam JSON."
              value={current.postJson}
              mono
              rows={12}
            />
          </>
        ) : (
          <p className="hint">Este post foi salvo antes do prompt completo existir. Gere de novo para obtê-lo.</p>
        )}

        <details className="more">
          <summary>Só a foto de fundo (sem textos nem logo) e identidade usada</summary>
          <p className="hint">Fundo gerado por {current.imageProvider}. Use isto se quiser apenas a foto e montar a arte aqui no app.</p>
          <CopyBlock
            label="Prompt da foto"
            hint="Já inclui o estilo, as cores e o formato da marca."
            value={current.imagePrompt}
            rows={6}
          />
          <CopyBlock
            label="JSON da foto"
            hint="O mesmo prompt dividido em assunto, cena, luz, câmera e composição, com o prompt negativo."
            value={current.imageJson}
            mono
            rows={12}
          />
          <CopyBlock
            label="Identidade visual usada"
            hint="As configurações da marca que entraram neste post."
            value={current.brandJson}
            mono
            rows={8}
          />
        </details>
      </section>
    </>
  );
}
