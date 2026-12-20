import type { ArtMode } from '@/lib/samples';
import type { Provider, Step } from './screen-types';

export const ART_MODE_OPTIONS: { id: ArtMode; label: string; hint: string }[] = [
  {
    id: 'referencias',
    label: 'IA com referências',
    hint: 'A IA de imagem cria a arte inteira (foto, textos, cards e logo) inspirada nos seus posts de exemplo, com composição própria do tema.'
  },
  {
    id: 'template',
    label: 'Por template',
    hint: 'A IA cria só a foto de fundo e a arte é montada por código, em um dos layouts fixos da marca.'
  }
];

export const PROVIDERS: { id: Provider; label: string }[] = [
  { id: 'openai', label: 'OpenAI' },
  { id: 'gemini', label: 'Gemini' },
  { id: 'claude', label: 'Claude' }
];

export const OCCASIONS = [
  'Ano Novo',
  'Dia da Mulher',
  'Dia do Trabalho',
  'Dia das Mães',
  'Dia dos Namorados',
  'Dia dos Pais',
  'Independência do Brasil',
  'Dia das Crianças',
  'Dia do Professor',
  'Black Friday',
  'Natal'
];

export const STEP_MESSAGES: Record<Exclude<Step, 'idle'>, string> = {
  texto: 'Escrevendo o texto…',
  arte: 'Montando a arte…'
};
