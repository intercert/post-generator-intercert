import { ACTIONS, ACTION_BTN, CARD, ERROR, FACE, FACE_PILL, HINT, PICK, PICK_INPUT, Q, btn } from '@/styles/conta';
import { FORMAT_KIND_LABELS } from '@/lib/brand';
import { MAX_SAMPLES_PER_KIND } from '@/lib/samples';
import { MAX_IMAGES } from '../../limits';
import { PROVIDERS } from '../../providers';
import type { UploadPanelProps } from './types';

const THUMB_BTN = 'absolute top-1 right-1 h-[26px] w-[26px] rounded-full bg-[rgba(11,19,43,0.82)] text-white text-[1rem] leading-none cursor-pointer';

export default function UploadPanel({
  configured,
  uploads,
  setUploads,
  fileRef,
  reading,
  analyzing,
  error,
  available,
  activeProvider,
  onFiles,
  onProvider,
  onAnalyze,
  onBack
}: UploadPanelProps) {
  const feedCount = uploads.filter((u) => u.origem === 'post' && u.formato === 'feed').length;
  const storyCount = uploads.filter((u) => u.origem === 'post' && u.formato === 'story').length;
  const pageCount = uploads.filter((u) => u.origem === 'manual').length;
  const busy = reading || analyzing;

  return (
    <section className={`${CARD} flex flex-col gap-5 max-w-[760px] p-7`} aria-labelledby="upload-title">
      <h2 id="upload-title" className={Q}>
        {configured ? 'Analisar novos posts' : 'Comece enviando alguns posts da empresa'}
      </h2>
      <p className={HINT}>
        Envie de 3 a 8 posts já publicados, de preferência de temas diferentes e em boa resolução. Misture posts de feed e <strong>stories</strong>: a IA aprende o padrão de cada um separadamente. Ela reconhece o tipo pela proporção da imagem, e você pode trocar clicando na etiqueta &quot;Feed&quot;/&quot;Story&quot; de cada miniatura. Se a empresa tem um{' '}
        <strong>manual de identidade visual em PDF</strong>, envie também: as regras dele (cores oficiais, fontes, uso da
        logo) valem mais que os posts e ficam salvas na identidade. Os arquivos em si não ficam guardados, mas ao salvar a
        identidade guardamos miniaturas de até {MAX_SAMPLES_PER_KIND} posts de feed, {MAX_SAMPLES_PER_KIND} stories e{' '}
        {MAX_SAMPLES_PER_KIND} páginas do manual: a IA de imagem usa algumas delas como referência visual para criar a
        arte completa de cada post.
      </p>

      <label
        className="flex flex-col items-center gap-1 px-5 py-8 border-2 border-dashed border-line-strong rounded-[14px] text-center cursor-pointer hover:border-accent-text hover:bg-accent-wash focus-within:border-accent-text focus-within:bg-accent-wash data-[busy=true]:cursor-progress"
        data-busy={reading}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          onFiles(e.dataTransfer.files);
        }}
      >
        <input
          className="absolute h-px w-px opacity-0"
          ref={fileRef}
          type="file"
          accept="image/*,application/pdf,.pdf"
          multiple
          disabled={busy || uploads.length >= MAX_IMAGES}
          onChange={(e) => onFiles(e.target.files)}
        />
        <strong>{reading ? 'Lendo os arquivos…' : 'Escolha os posts e o manual (PDF) ou arraste para cá'}</strong>
        <span className="text-[0.875rem] text-muted">
{feedCount} de feed · {storyCount} stories · {pageCount} páginas de manual (limite de {MAX_IMAGES} imagens)
        </span>
      </label>

      {uploads.length > 0 && (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-2.5">
          {uploads.map((u) => (
            <li key={u.id} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="block w-full aspect-square object-cover border border-line rounded-lg" src={u.dataUrl} alt={`${u.origem === 'manual' ? 'Página do manual' : 'Post enviado'}: ${u.name} ${u.caption}`} />
              {u.origem === 'manual' ? (
                <span className="absolute left-1 bottom-1 px-[7px] py-px rounded-[999px] bg-[rgba(11,19,43,0.82)] text-white text-[0.6875rem] font-[650]">Manual · {u.caption}</span>
              ) : (
                <button
                  type="button"
                  className={`${THUMB_BTN} left-1 bottom-1 px-2 py-px font-bold data-[kind=story]:bg-pop data-[kind=story]:text-on-pop`}
                  data-kind={u.formato}
                  disabled={busy}
                  aria-label={`${u.name}: ${FORMAT_KIND_LABELS[u.formato]}. Clique para trocar.`}
                  onClick={() =>
                    setUploads((cur) =>
                      cur.map((x) => (x.id === u.id ? { ...x, formato: x.formato === 'story' ? 'feed' : 'story' } : x))
                    )
                  }
                >
                  {FORMAT_KIND_LABELS[u.formato]}
                </button>
              )}
              <button
                type="button"
                className={THUMB_BTN}
                aria-label={`Remover ${u.name}`}
                disabled={busy}
                onClick={() => setUploads((cur) => cur.filter((x) => x.id !== u.id))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <fieldset className="min-w-0">
        <legend className={Q}>Qual IA faz a análise?</legend>
        <div className="flex flex-wrap gap-2">
          {PROVIDERS.map((p) => (
            <label key={p.id} className={PICK}>
              <input
                className={PICK_INPUT}
                type="radio"
                name="analise"
                value={p.id}
                checked={activeProvider === p.id}
                disabled={busy || !available[p.id]}
                onChange={() => onProvider(p.id)}
              />
              <span className={`${FACE} ${FACE_PILL}`}>{available[p.id] ? p.label : `${p.label} (sem chave)`}</span>
            </label>
          ))}
        </div>
        <p className={HINT}>Se esse modelo falhar, o próximo disponível assume.</p>
      </fieldset>

      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}

      <div className={ACTIONS}>
        <button
          type="button"
          className={btn('primary', ACTION_BTN)}
          onClick={onAnalyze}
          aria-disabled={uploads.length === 0 || busy}
          disabled={uploads.length === 0 || busy}
        >
          {analyzing ? 'Analisando os posts…' : 'Analisar posts'}
        </button>
        {configured && (
          <button type="button" className={btn('quiet', ACTION_BTN)} disabled={busy} onClick={onBack}>
            Voltar
          </button>
        )}
      </div>
      {analyzing && (
        <p className={HINT} role="status">
          A IA está olhando cada post, em detalhes. Isso leva de 20 a 60 segundos.
        </p>
      )}
    </section>
  );
}
