import type { Preset } from '../components/dashboard/Ui';
import type { FiltroResumo } from '../types/suprimentos';

// Link do Localizador para a tela de Negociações:
// /negociacoes?cod_fornecedor=62&fornecedor=NOME&cod_produto=10415&produto=NOME
//   &preset=12m&dt_inicio=...&dt_fim=...&cod_empresa=...

const PRESETS: Preset[] = ['30d', '90d', '12m', 'ano', 'tudo', 'custom'];

/** Código + nome (o nome só serve para exibir o filtro na tela). */
export interface ItemFiltro {
  codigo: number;
  nome: string | null;
}

/** Filtros fixos que o link pode levar: campo na API (cod_x) e parâmetro com o nome (x). */
export const FILTROS_LINK = {
  fornecedor: { campo: 'cod_fornecedor', rotulo: 'fornecedor' },
  produto: { campo: 'cod_produto', rotulo: 'produto' },
} as const;
export type FiltroLink = keyof typeof FILTROS_LINK;

/** URL da tela de Negociações filtrada por fornecedor (e produto), levando junto o período escolhido. */
export const urlNegociacoes = (filtros: Partial<Record<FiltroLink, ItemFiltro>>, preset: Preset, filtro: FiltroResumo) => {
  const q = new URLSearchParams();
  for (const [k, item] of Object.entries(filtros) as [FiltroLink, ItemFiltro | undefined][]) {
    if (!item) continue;
    q.set(FILTROS_LINK[k].campo, String(item.codigo));
    if (item.nome) q.set(k, item.nome);
  }
  q.set('preset', preset);
  if (filtro.dt_inicio) q.set('dt_inicio', filtro.dt_inicio);
  if (filtro.dt_fim) q.set('dt_fim', filtro.dt_fim);
  if (filtro.cod_empresa != null) q.set('cod_empresa', String(filtro.cod_empresa));
  return `/negociacoes?${q.toString()}`;
};

/** Filtro indicado na URL (ou null). */
export const lerFiltroLink = (params: URLSearchParams, tipo: FiltroLink): ItemFiltro | null => {
  const bruto = params.get(FILTROS_LINK[tipo].campo);
  const codigo = Number(bruto);
  if (!bruto || !Number.isInteger(codigo)) return null;
  return { codigo, nome: params.get(tipo) };
};

/** Período indicado na URL (ou null, quando o link não trouxe período). */
export const lerPeriodo = (params: URLSearchParams): { preset: Preset; filtro: FiltroResumo } | null => {
  const preset = params.get('preset') as Preset | null;
  if (!preset || !PRESETS.includes(preset)) return null;
  const empresa = params.get('cod_empresa');
  return {
    preset,
    filtro: {
      dt_inicio: params.get('dt_inicio') || undefined,
      dt_fim: params.get('dt_fim') || undefined,
      // chave sempre presente: sem empresa no link = todas as empresas
      cod_empresa: empresa ? Number(empresa) : undefined,
    },
  };
};
