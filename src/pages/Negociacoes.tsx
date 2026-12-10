import React, { useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { Negociacao } from '../types/suprimentos';
import { fmtData, fmtMoeda, fmtNum } from '../utils/format';
import TabelaRegistros, { type Coluna } from '../components/dashboard/TabelaRegistros';
import { ChipEtapa } from '../components/dashboard/Rastreio';
import { urlRastreio } from '../components/dashboard/rastreioUtils';
import { Etiqueta, FiltroPeriodo, PageHeader } from '../components/dashboard/Ui';
import { useFiltroPeriodo } from '../components/dashboard/useResumo';
import { FILTROS_LINK, lerFiltroLink, lerPeriodo, type FiltroLink, type ItemFiltro } from '../utils/linkNegociacoes';

const SEM_OC = { cod_ordem_compra__nulo: true };
const COM_OC = { cod_ordem_compra__nulo: false };

const COLUNAS: Coluna<Negociacao>[] = [
  {
    cabecalho: 'Cotação',
    campo: 'cod_cotacao', filtro: { tipo: 'numero', campo: 'cod_cotacao' },
    render: (n) => (
      <ChipEtapa
        etapa="cotacoes"
        numero={n.cod_cotacao}
        para={urlRastreio('cotacoes', { etapa: 'cotacoes', numero: n.cod_cotacao, empresa: n.cod_empresa })}
      />
    ),
  },
  {
    cabecalho: 'Negociação',
    campo: 'n_negociacao', filtro: { tipo: 'numero', campo: 'n_negociacao' },
    render: (n) => <span className="font-mono text-[13px]">{n.n_negociacao ?? '—'}</span>,
  },
  { cabecalho: 'Data', campo: 'data', filtro: { tipo: 'data', campo: 'data' }, render: (n) => fmtData(n.data), className: 'whitespace-nowrap' },
  {
    cabecalho: 'Produto',
    campo: 'produto', filtro: { tipo: 'texto', campo: 'produto' },
    render: (n) => (
      <div className="flex flex-col max-w-[380px]">
        <span className="font-medium truncate" title={n.produto ?? ''}>{n.produto ?? '—'}</span>
        <span className="font-mono text-[11px] text-outline">{n.cod_produto}</span>
      </div>
    ),
  },
  {
    cabecalho: 'Fornecedor',
    campo: 'fornecedor', filtro: { tipo: 'texto', campo: 'fornecedor' },
    render: (n) => (
      <div className="flex flex-col max-w-[280px]">
        <span className="font-medium truncate" title={n.fornecedor ?? ''}>{n.fornecedor ?? '—'}</span>
        <span className="font-mono text-[11px] text-outline">
          {n.cod_fornecedor}
          {n.telefone && ` · ${n.telefone}`}
        </span>
      </div>
    ),
  },
  { cabecalho: 'Qtde', campo: 'qtde_solicitada', filtro: { tipo: 'faixa', campo: 'qtde_solicitada' }, alinhar: 'dir', className: 'whitespace-nowrap', render: (n) => fmtNum(n.qtde_solicitada) },
  { cabecalho: 'Valor', campo: 'valor', filtro: { tipo: 'faixa', campo: 'valor' }, alinhar: 'dir', className: 'whitespace-nowrap', render: (n) => fmtMoeda(n.valor) },
  { cabecalho: 'Custo à vista', campo: 'custo_a_vista', filtro: { tipo: 'faixa', campo: 'custo_a_vista' }, alinhar: 'dir', className: 'whitespace-nowrap', render: (n) => fmtMoeda(n.custo_a_vista) },
  {
    cabecalho: 'Ordem de compra',
    campo: 'cod_ordem_compra',
    filtro: { tipo: 'opcoes', opcoes: [{ rotulo: 'Com OC', params: COM_OC }, { rotulo: 'Sem OC', params: SEM_OC }] },
    render: (n) =>
      n.cod_ordem_compra != null ? (
        <ChipEtapa
          etapa="ordens_de_compras"
          numero={n.cod_ordem_compra}
          para={urlRastreio('ordens_de_compras', { etapa: 'ordens_de_compras', numero: n.cod_ordem_compra, empresa: n.cod_empresa })}
        />
      ) : (
        <Etiqueta tom="alerta">Sem OC</Etiqueta>
      ),
  },
  { cabecalho: 'Empresa', campo: 'cod_empresa', filtro: { tipo: 'numero', campo: 'cod_empresa' }, render: (n) => n.cod_empresa },
];

const Negociacoes: React.FC = () => {
  const { preset, filtro, alterar } = useFiltroPeriodo('12m');
  const [params, setParams] = useSearchParams();

  // Link vindo do Localizador: aplica o período dele uma vez e deixa na URL só o fornecedor
  const periodoDoLink = lerPeriodo(params);
  useEffect(() => {
    if (!periodoDoLink) return;
    alterar(periodoDoLink.preset, periodoDoLink.filtro);
    const resto = new URLSearchParams(params);
    ['preset', 'dt_inicio', 'dt_fim', 'cod_empresa'].forEach((k) => resto.delete(k));
    setParams(resto, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  // filtros fixos do link (fornecedor e produto), mandados à API como cod_fornecedor / cod_produto
  const ativos = (Object.keys(FILTROS_LINK) as FiltroLink[])
    .map((tipo) => ({ tipo, item: lerFiltroLink(params, tipo) }))
    .filter((f): f is { tipo: FiltroLink; item: ItemFiltro } => f.item != null);
  const chaveAtivos = ativos.map((f) => `${f.tipo}:${f.item.codigo}`).join('|');
  const filtroExtra = useMemo(
    () => (ativos.length ? Object.fromEntries(ativos.map((f) => [FILTROS_LINK[f.tipo].campo, f.item.codigo])) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chaveAtivos],
  );
  const semFiltro = (tipo: FiltroLink) => {
    const resto = new URLSearchParams(params);
    resto.delete(FILTROS_LINK[tipo].campo);
    resto.delete(tipo);
    const q = resto.toString();
    return q ? `/negociacoes?${q}` : '/negociacoes';
  };

  return (
    <div className="flex flex-col w-full gap-6">
      <PageHeader
        icone="handshake"
        etiqueta="Etapa 2 · Negociações"
        titulo="Negociações"
        descricao="Propostas de cada fornecedor consultado nas cotações: valores negociados e se a negociação virou ordem de compra."
        endpoint="GET /negociacoes"
      />

      <FiltroPeriodo preset={preset} filtro={filtro} onChange={alterar} />

      {ativos.length > 0 && (
        <div className="px-6 py-3 flex flex-wrap items-center gap-2 rounded-xl bg-primary/5 border border-surface-container-high font-body-sm text-body-sm text-on-surface">
          <span className="material-symbols-outlined text-primary text-[18px]">filter_alt</span>
          Mostrando só as negociações de
          {ativos.map(({ tipo, item }) => (
            <span
              key={tipo}
              className="inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 rounded-full bg-surface-container-lowest border border-surface-container-high"
            >
              {FILTROS_LINK[tipo].rotulo} <strong className="font-mono">{item.codigo}</strong>
              {item.nome && <span className="max-w-[320px] truncate" title={item.nome}>— {item.nome}</span>}
              <Link
                to={semFiltro(tipo)}
                title={`Remover filtro do ${FILTROS_LINK[tipo].rotulo}`}
                aria-label={`Remover filtro do ${FILTROS_LINK[tipo].rotulo}`}
                className="h-5 w-5 rounded-full flex items-center justify-center text-secondary hover:bg-surface-container hover:text-primary"
              >
                <span className="material-symbols-outlined text-[14px]">close</span>
              </Link>
            </span>
          ))}
          <Link to="/negociacoes" className="ml-auto text-primary font-label-md text-label-md hover:underline">
            Remover filtros
          </Link>
        </div>
      )}

      {/* espera o período do link ser aplicado para não buscar duas vezes */}
      {!periodoDoLink && (
        <TabelaRegistros<Negociacao>
          tabela="negociacoes"
          titulo="Negociações"
          icone="list_alt"
          colunas={COLUNAS}
          chave={(n) => n.guid_linha}
          filtro={filtro}
          campoData="data"
          opcoesFiltro={[
            { rotulo: 'Com OC', params: COM_OC },
            { rotulo: 'Sem OC', params: SEM_OC },
          ]}
          filtroExtra={filtroExtra}
        />
      )}
    </div>
  );
};

export default Negociacoes;
