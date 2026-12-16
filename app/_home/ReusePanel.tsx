import type { Brand } from '@/lib/brand';
import CopyBlock from './CopyBlock';
import type { GeneratedPost } from './types';

/** Prompts e JSON para gerar a arte pronta em outra IA. Fica recolhido: abre com um toque, sem sair da tela. */
export default function ReusePanel({ current, brand }: { current: GeneratedPost; brand: Brand }) {
  return (
    <details className="cp-card cp-reuse">
      <summary>
        <span className="cp-title">Para gerar a arte pronta em outra IA</span>
        <span className="cp-sub">Prompt e JSON do post, para colar no ChatGPT ou no Gemini</span>
      </summary>
      <div className="cp-reuse-body">
        {current.postPrompt ? (
          <>
            <p className="cp-hint">
              Cole no ChatGPT ou no Gemini com a <strong>logo</strong> e 2 ou 3 <strong>posts de referência</strong> anexados.
              Este prompt descreve o post inteiro: foto, textos, cards, logo e desenho de fundo.
            </p>
            {brand.logo && (
              <div>
                <a
                  className="cp-btn cp-btn-ghost cp-btn-sm"
                  href={brand.logo}
                  download={`logo-${brand.nome.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`}
                >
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
          <p className="cp-hint">Este post foi salvo antes do prompt completo existir. Gere de novo para obtê-lo.</p>
        )}

        <details className="cp-more cp-more-inner">
          <summary>
            <span>Só a foto de fundo (sem textos nem logo) e identidade usada</span>
          </summary>
          <div className="cp-more-body">
            <p className="cp-hint">Fundo gerado por {current.imageProvider}. Use isto se quiser apenas a foto e montar a arte aqui no app.</p>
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
          </div>
        </details>
      </div>
    </details>
  );
}
