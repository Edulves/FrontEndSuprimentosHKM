import suprimentosApi from './suprimentosApi';
import type { FornecedorDoProduto, ProdutoNegociado } from '../types/api';
import type { FiltroResumo } from '../types/suprimentos';

// Localizador de Fornecedores — API Python (backendpython), dados da tabela de negociações.
// Todas as consultas aceitam o filtro de período (dt_inicio/dt_fim sobre negociacoes.data) e empresa.

const paramsDoFiltro = (filtro: FiltroResumo = {}) => ({
  dt_inicio: filtro.dt_inicio || undefined,
  dt_fim: filtro.dt_fim || undefined,
  cod_empresa: filtro.cod_empresa ?? undefined,
});

/** Busca produtos negociados por trecho do nome/código interno ou pelo cod_produto. */
export const buscarProdutos = async (busca: string, filtro?: FiltroResumo, limite = 20): Promise<ProdutoNegociado[]> => {
  const { data } = await suprimentosApi.get<ProdutoNegociado[]>('/localizador/produtos', {
    params: { busca, limite, ...paramsDoFiltro(filtro) },
  });
  return data;
};

/** Totais de um produto no período (404 quando não há negociações dele no período). */
export const getProduto = async (codProduto: number, filtro?: FiltroResumo): Promise<ProdutoNegociado> => {
  const { data } = await suprimentosApi.get<ProdutoNegociado>(`/localizador/produtos/${codProduto}`, {
    params: paramsDoFiltro(filtro),
  });
  return data;
};

/** Fornecedores que negociaram o produto no período. */
export const getFornecedoresDoProduto = async (
  codProduto: number,
  filtro?: FiltroResumo
): Promise<FornecedorDoProduto[]> => {
  const { data } = await suprimentosApi.get<FornecedorDoProduto[]>(
    `/localizador/produtos/${codProduto}/fornecedores`,
    { params: paramsDoFiltro(filtro) }
  );
  return data;
};
