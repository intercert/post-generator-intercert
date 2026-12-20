'use client';

import { confirmDialog } from '@/components/ui/ConfirmDialog';
import PageHeader from '@/components/ui/PageHeader';
import { useEffect, useRef, useState } from 'react';
import { CAL_TOOL, CAL_TOOL_QUIET, HINT, MASTHEAD, NOTICE_OK, SHELL, btn } from '@/styles/conta';
import BrandModal from '@/components/layout/BrandModal';
import ComeceAqui from '@/components/ui/ComeceAqui';
import { formatKindOfSize, type Brand } from '@/lib/brand';
import { cropToPng, dominantColors, fileToJpeg, type LogoBox } from '@/lib/image-tools';
import { isPdf, renderPdfPages } from '@/lib/pdf-tools';
import { resetBrand, saveBrand, useBrand, useBrandConfigured, useBrandStatus } from '@/hooks/use-brand';
import { errorFrom, readKeepAliveJson } from '@/lib/api-client';
import { useProviders } from '@/hooks/use-providers';
import { type SampleInput } from '@/lib/samples';
import { clearSampleCounts, saveSamples, useSampleCounts } from '@/hooks/use-samples';
import IdentityBoard from './_components/IdentityBoard';
import UploadPanel from './_components/UploadPanel';
import { MAX_IMAGES } from './limits';
import { PROVIDERS } from './providers';
import { buildSamples } from './samples';
import type { Draft, Provider, Upload } from './types';

export default function BrandPage() {
  const saved = useBrand();
  const configured = useBrandConfigured();
  const { status: brandStatus } = useBrandStatus();
  const loadingBrand = brandStatus === 'loading';
  const available = useProviders();
  const sampleCounts = useSampleCounts();

  const [uploads, setUploads] = useState<Upload[]>([]);
  const [provider, setProvider] = useState<Provider>('claude');
  const [reading, setReading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [wantsUpload, setWantsUpload] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
    };
  }, []);

  const activeProvider: Provider = available[provider]
    ? provider
    : (PROVIDERS.find((p) => available[p.id])?.id ?? provider);
  const showUpload = !loadingBrand && (!configured || wantsUpload);
  const busy = reading || analyzing;

  function flash(message: string) {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    setNotice(message);
    noticeTimer.current = setTimeout(() => setNotice(null), 4000);
  }

  async function addFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    setReading(true);
    try {
      let room = MAX_IMAGES - uploads.length;
      if (room <= 0) {
        setError(`Use no máximo ${MAX_IMAGES} imagens por análise (cada página de PDF conta como uma).`);
        return;
      }

      const loaded: Upload[] = [];
      const skipped: string[] = [];
      let cut = '';

      let leftOut = 0;
      for (const file of files) {
        if (room <= 0) {
          leftOut += 1;
          continue;
        }
        const id = `${file.name}-${file.size}-${file.lastModified}`;

        if (isPdf(file)) {
          const { pages, total } = await renderPdfPages(file, room);
          for (const page of pages) {
            loaded.push({ id: `${id}-p${page.page}-${Math.random()}`, name: file.name, caption: `pág. ${page.page}`, origem: 'manual', formato: 'feed', dataUrl: page.dataUrl });
          }
          room -= pages.length;
          if (total > pages.length) cut = `${file.name}: só as ${pages.length} primeiras de ${total} páginas foram lidas.`;
        } else if (file.type.startsWith('image/')) {
          const img = await fileToJpeg(file);
          loaded.push({
            id: `${id}-${Math.random()}`,
            name: file.name,
            caption: '',
            origem: 'post',
            formato: formatKindOfSize(img.width, img.height),
            dataUrl: img.dataUrl
          });
          room -= 1;
        } else {
          skipped.push(file.name);
        }
      }

      if (loaded.length === 0) {
        setError('Escolha imagens (JPG, PNG ou WebP) ou um manual em PDF.');
        return;
      }
      setUploads((current) => [...current, ...loaded]);
      const notes = [
        skipped.length ? `Ignorei: ${skipped.join(', ')} (formato não aceito).` : '',
        leftOut ? `${leftOut} ${leftOut === 1 ? 'arquivo não coube' : 'arquivos não couberam'} no limite de ${MAX_IMAGES} imagens. Remova algumas e envie de novo.` : '',
        cut
      ].filter(Boolean);
      if (notes.length) setError(notes.join(' '));
    } catch {
      setError('Não foi possível ler um dos arquivos. Se for um PDF, confira se ele abre normalmente e não tem senha.');
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function analyze() {
    if (uploads.length === 0 || busy) return;
    setError(null);
    setAnalyzing(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const urls = uploads.map((u) => u.dataUrl);
      const cores = await dominantColors(urls);

      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imagens: urls,
          origens: uploads.map((u) => u.origem),
          formatos: uploads.map((u) => u.formato),
          nomes: uploads.map((u) => (u.origem === 'manual' ? `${u.name}, ${u.caption}` : u.name)),
          cores,
          provider: activeProvider
        }),
        signal: controller.signal
      });
      if (!res.ok) throw new Error(await errorFrom(res, 'Não foi possível analisar os posts.'));
      const data = await readKeepAliveJson<{ perfil: Brand; logoBox: LogoBox | null; observacoes: string[]; usedProvider: string }>(
        res,
        'Não foi possível analisar os posts.'
      );

      let logo = '';
      const box = data.logoBox;
      const source = box ? urls[box.imagem - 1] : undefined;
      if (box && source) {
        try {
          logo = await cropToPng(source, box);
        } catch {
          // sem recorte: a pessoa envia a logo no modal
        }
      }

      const notes = [...data.observacoes];
      if (!logo) notes.push('Não consegui recortar a logo. Envie o arquivo da logo no passo "Logo".');

      // Ao reanalisar, o que a pessoa já preencheu à mão e a análise não traz não se perde.
      // E só se troca o padrão do tipo de post que foi enviado: stories sozinhos não apagam os layouts do feed,
      // e posts de feed sozinhos não apagam os de story.
      const sentFeed = uploads.some((u) => u.origem === 'post' && u.formato === 'feed');
      const sentStory = uploads.some((u) => u.origem === 'post' && u.formato === 'story');
      const found = data.perfil;
      const storyFound = found.layoutsStory.length ? found.layoutsStory : sentStory && !sentFeed ? found.layouts : [];
      const storyLogoFound = found.layoutsStory.length ? found.logoPosicaoStory : found.logoPosicao;

      const merged: Brand = configured
        ? {
            ...found,
            logo: logo || saved.logo,
            logoClara: saved.logoClara,
            conhecimento: saved.conhecimento,
            hashtags: saved.hashtags,
            instagram: found.instagram || saved.instagram,
            site: found.site || saved.site,
            layouts: sentFeed || !sentStory ? found.layouts : saved.layouts,
            logoPosicao: sentFeed || !sentStory ? found.logoPosicao : saved.logoPosicao,
            layoutsStory: storyFound.length ? storyFound : saved.layoutsStory,
            logoPosicaoStory: storyFound.length ? storyLogoFound : saved.logoPosicaoStory,
            paleta: found.paleta || saved.paleta,
            manual: found.manual || saved.manual
          }
        : { ...found, logo };
      let samples: SampleInput[] = [];
      try {
        samples = await buildSamples(uploads);
      } catch {
        notes.push('Não consegui guardar as miniaturas dos posts como referência; a identidade será salva sem elas.');
      }
      setDraft({ brand: merged, notes, source: `Analisado por ${data.usedProvider}`, samples });
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(
        err instanceof TypeError
          ? 'Não foi possível falar com o servidor. Verifique a conexão e tente de novo.'
          : err instanceof Error
            ? err.message
            : 'Erro desconhecido.'
      );
    } finally {
      if (abortRef.current === controller) setAnalyzing(false);
    }
  }

  async function handleSave(brand: Brand) {
    const samples = draft?.samples ?? [];
    const failure = await saveBrand(brand);
    setDraft(null);
    if (failure) {
      setError(failure);
      return;
    }
    const samplesFailure = await saveSamples(samples);
    setUploads([]);
    setWantsUpload(false);
    if (samplesFailure) {
      setError(`A identidade foi salva, mas as referências visuais não: ${samplesFailure}`);
      return;
    }
    flash('Identidade visual salva. Os próximos posts já seguem este padrão.');
  }

  async function handleReset() {
    if (!(await confirmDialog({ title: 'Restaurar o padrão?', text: 'A identidade salva, inclusive a logo, será excluída.', confirmLabel: 'Restaurar padrão', danger: true }))) return;
    const failure = await resetBrand();
    if (failure) setError(failure);
    else {
      clearSampleCounts();
      flash('Identidade restaurada para o padrão.');
    }
  }

  return (
    <main className={SHELL}>
      <PageHeader
        href="/marca"
        className={MASTHEAD}
        description="Envie posts que a empresa já publicou e a IA aprende o padrão para criar os próximos."
        actions={
          configured &&
          !wantsUpload && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btn('quiet', CAL_TOOL, CAL_TOOL_QUIET)} onClick={() => setWantsUpload(true)}>
                Analisar novos posts
              </button>
              <button type="button" className={btn('quiet', CAL_TOOL, CAL_TOOL_QUIET)} onClick={handleReset}>
                Restaurar padrão
              </button>
              <button type="button" className={btn('primary', CAL_TOOL)} onClick={() => setDraft({ brand: saved, notes: [], source: '', samples: [] })}>
                Editar identidade
              </button>
            </div>
          )
        }
      />

      <div className="mb-6">
        <ComeceAqui atual="marca" />
      </div>

      {loadingBrand && (
        <p className={HINT} role="status">
          Carregando a identidade visual…
        </p>
      )}

      {notice && (
        <p className={NOTICE_OK} role="status">
          {notice}
        </p>
      )}

      {configured && !wantsUpload && (
        <IdentityBoard saved={saved} sampleCounts={sampleCounts} />
      )}

      {showUpload && (
        <UploadPanel
          configured={configured}
          uploads={uploads}
          setUploads={setUploads}
          fileRef={fileRef}
          reading={reading}
          analyzing={analyzing}
          error={error}
          available={available}
          activeProvider={activeProvider}
          onFiles={(files) => void addFiles(files)}
          onProvider={setProvider}
          onAnalyze={analyze}
          onBack={() => setWantsUpload(false)}
        />
      )}

      {draft && (
        <BrandModal
          initial={draft.brand}
          notes={draft.notes}
          source={draft.source}
          onSave={handleSave}
          onCancel={() => setDraft(null)}
        />
      )}
    </main>
  );
}
