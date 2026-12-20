// Artes das camadas da estratégia: a interface, a versão sobre o Prisma e a de memória. Tudo leva `workspaceId`.
import type { ArtMeta } from './types';

export interface NewArt {
  estrategiaId: string;
  camada: number;
  versao: number;
  titulo: string;
  legenda: string;
  aviso: string;
  fileName: string;
  mime: string;
  imagem: Uint8Array<ArrayBuffer>;
}

export interface ArtImage {
  mime: string;
  fileName: string;
  imagem: Uint8Array;
}

export interface ArtRepo {
  list(workspaceId: string, estrategiaId: string, camada: number): Promise<ArtMeta[]>;
  /** Grava a versão no lugar da que havia; `substituir` apaga antes todas as versões da camada (nova geração). */
  save(workspaceId: string, art: NewArt, substituir: boolean): Promise<string>;
  image(workspaceId: string, id: string): Promise<ArtImage | null>;
  choose(workspaceId: string, id: string): Promise<boolean>;
  remove(workspaceId: string, estrategiaId: string, camada: number): Promise<void>;
}

const META = { id: true, versao: true, titulo: true, legenda: true, aviso: true, fileName: true, escolhida: true } as const;

export function prismaArtRepo(): ArtRepo {
  const db = async () => (await import('@/lib/prisma')).getPrisma();
  return {
    async list(workspaceId, estrategiaId, camada) {
      return (await db()).strategyArt.findMany({ where: { workspaceId, estrategiaId, camada }, orderBy: { versao: 'asc' }, select: META });
    },
    async save(workspaceId, art, substituir) {
      const { estrategiaId, camada, versao } = art;
      return (await db()).$transaction(async (tx) => {
        await tx.strategyArt.deleteMany({ where: { workspaceId, estrategiaId, camada, ...(substituir ? {} : { versao }) } });
        return (await tx.strategyArt.create({ data: { workspaceId, ...art }, select: { id: true } })).id;
      });
    },
    async image(workspaceId, id) {
      return (await db()).strategyArt.findFirst({ where: { id, workspaceId }, select: { mime: true, fileName: true, imagem: true } });
    },
    async choose(workspaceId, id) {
      const prisma = await db();
      const row = await prisma.strategyArt.findFirst({ where: { id, workspaceId }, select: { estrategiaId: true, camada: true } });
      if (!row) return false;
      await prisma.$transaction([
        prisma.strategyArt.updateMany({ where: { workspaceId, ...row }, data: { escolhida: false } }),
        prisma.strategyArt.updateMany({ where: { id, workspaceId }, data: { escolhida: true } })
      ]);
      return true;
    },
    async remove(workspaceId, estrategiaId, camada) {
      await (await db()).strategyArt.deleteMany({ where: { workspaceId, estrategiaId, camada } });
    }
  };
}

export function memoryArtRepo(): ArtRepo {
  let items: (NewArt & { id: string; workspaceId: string; escolhida: boolean })[] = [];
  let seq = 0;
  const layer = (ws: string, estrategiaId: string, camada: number) => (i: (typeof items)[number]) =>
    i.workspaceId === ws && i.estrategiaId === estrategiaId && i.camada === camada;
  const get = (ws: string, id: string) => items.find((i) => i.id === id && i.workspaceId === ws);
  return {
    async list(ws, estrategiaId, camada) {
      return items
        .filter(layer(ws, estrategiaId, camada))
        .sort((a, b) => a.versao - b.versao)
        .map(({ id, versao, titulo, legenda, aviso, fileName, escolhida }) => ({ id, versao, titulo, legenda, aviso, fileName, escolhida }));
    },
    async save(ws, art, substituir) {
      const same = layer(ws, art.estrategiaId, art.camada);
      items = items.filter((i) => !(same(i) && (substituir || i.versao === art.versao)));
      const id = `art_${++seq}`;
      items.push({ ...art, id, workspaceId: ws, escolhida: false });
      return id;
    },
    async image(ws, id) {
      const art = get(ws, id);
      return art ? { mime: art.mime, fileName: art.fileName, imagem: art.imagem } : null;
    },
    async choose(ws, id) {
      const art = get(ws, id);
      if (!art) return false;
      for (const i of items.filter(layer(ws, art.estrategiaId, art.camada))) i.escolhida = i.id === id;
      return true;
    },
    async remove(ws, estrategiaId, camada) {
      const same = layer(ws, estrategiaId, camada);
      items = items.filter((i) => !same(i));
    }
  };
}
