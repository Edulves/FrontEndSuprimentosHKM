import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { getVinculos, listar, type Tabela } from '../../services/suprimentosApi';
import type { Etapa, FiltroResumo, Pagina, Vinculos } from '../../types/suprimentos';
import { fmtInt } from '../../utils/format';
import { ChipEtapa } from './Rastreio';
import { ETAPAS, META_ETAPA, chaveOrigem, urlRastreio, useOrigemRastreio, type OrigemRastreio } from './rastreioUtils';
import { Carregando } from './Ui';

export interface Coluna<T> {
  cabecalho: string;
  campo?: string; // nome técnico mostrado em cinza (mesmo padrão da tabela de fornecedores)
  render: (linha: T) => ReactNode;
  className?: string;
  alinhar?: 'esq' | 'dir';
  filtro?: FiltroColuna;
}

export interface OpcaoFiltro {
  rotulo: string;
  params: Record<string, string | boolean>;
}

/** Filtro da coluna, aberto pelo ícone de funil no cabeçalho. */
export type FiltroColuna =
  | { tipo: 'texto'; campo: string } // campo__contem
  | { tipo: 'numero'; campo: string } // campo = valor (inteiro)
  | { tipo: 'faixa'; campo: string } // campo__min / campo__max (números)
  | { tipo: 'data'; campo: string } // campo__min / campo__max (datas)
  | { tipo: 'opcoes'; opcoes: OpcaoFiltro[] };

/** Chave no estado de filtros: o próprio nome do parâmetro, ou `#cabeçalho` para as opções. */
const chaveOpcoes = (cabecalho: string) => `#${cabecalho}`;

const estiloFiltro =
  'h-9 w-full min-w-0 px-3 rounded-lg bg-surface-container-lowest text-on-surface font-body-sm text-body-sm border border-surface-container-high focus:border-primary-container focus:ring-2 focus:ring-primary-container outline-none';
const LARGURA_POPOVER = 260;

/** Chaves de estado usadas pelo filtro da coluna (para saber se está ativo e para limpar). */
function chavesDoFiltro(coluna: { cabecalho: string; filtro?: FiltroColuna }): string[] {
  const f = coluna.filtro;
  if (!f) return [];
  if (f.tipo === 'opcoes') return [chaveOpcoes(coluna.cabecalho)];
  if (f.tipo === 'texto') return [`${f.campo}__contem`];
  if (f.tipo === 'numero') return [f.campo];
  return [`${f.campo}__min`, `${f.campo}__max`];
}

function montarParams<T>(colunas: Coluna<T>[], valores: Record<string, string>) {
  const params: Record<string, string | boolean> = {};
  for (const [k, v] of Object.entries(valores)) if (v && !k.startsWith('#')) params[k] = v;
  for (const c of colunas) {
    const f = c.filtro;
    if (f?.tipo === 'data' && params[`${f.campo}__max`]) params[`${f.campo}__max`] += 'T23:59:59';
    if (f?.tipo === 'opcoes') {
      const i = valores[chaveOpcoes(c.cabecalho)];
      if (i) Object.assign(params, f.opcoes[Number(i)]?.params);
    }
  }
  return params;
}

interface FiltroCelulaProps {
  coluna: { cabecalho: string; filtro?: FiltroColuna };
  valores: Record<string, string>;
  alterar: (chave: string, valor: string, imediato?: boolean) => void;
}

const Rotulo = ({ texto, children }: { texto: string; children: ReactNode }) => (
  <label className="flex flex-col gap-1 font-label-sm text-label-sm text-secondary">
    {texto}
    {children}
  </label>
);

function FiltroCelula({ coluna, valores, alterar }: FiltroCelulaProps) {
  const f = coluna.filtro;
  if (!f) return null;

  if (f.tipo === 'opcoes') {
    const chave = chaveOpcoes(coluna.cabecalho);
    return (
      <select autoFocus value={valores[chave] ?? ''} onChange={(e) => alterar(chave, e.target.value, true)} className={estiloFiltro}>
        <option value="">Todos</option>
        {f.opcoes.map((o, i) => (
          <option key={o.rotulo} value={i}>
            {o.rotulo}
          </option>
        ))}
      </select>
    );
  }
  if (f.tipo === 'texto') {
    const chave = `${f.campo}__contem`;
    return <input autoFocus value={valores[chave] ?? ''} onChange={(e) => alterar(chave, e.target.value)} placeholder="Contém..." className={estiloFiltro} />;
  }
  if (f.tipo === 'numero') {
    return (
      <input
        autoFocus
        value={valores[f.campo] ?? ''}
        onChange={(e) => alterar(f.campo, e.target.value.replace(/\D/g, ''))}
        inputMode="numeric"
        placeholder="Número exato"
        className={`${estiloFiltro} font-mono`}
      />
    );
  }
  const min = `${f.campo}__min`;
  const max = `${f.campo}__max`;
  if (f.tipo === 'data') {
    return (
      <div className="flex flex-col gap-2">
        <Rotulo texto="De">
          <input autoFocus type="date" value={valores[min] ?? ''} onChange={(e) => alterar(min, e.target.value, true)} className={estiloFiltro} />
        </Rotulo>
        <Rotulo texto="Até">
          <input type="date" value={valores[max] ?? ''} onChange={(e) => alterar(max, e.target.value, true)} className={estiloFiltro} />
        </Rotulo>
      </div>
    );
  }
  const numerico = (v: string) => v.replace(',', '.').replace(/[^\d.]/g, '');
  return (
    <div className="flex gap-2">
      <Rotulo texto="Mínimo">
        <input autoFocus value={valores[min] ?? ''} onChange={(e) => alterar(min, numerico(e.target.value))} inputMode="decimal" className={estiloFiltro} />
      </Rotulo>
      <Rotulo texto="Máximo">
        <input value={valores[max] ?? ''} onChange={(e) => alterar(max, numerico(e.target.value))} inputMode="decimal" className={estiloFiltro} />
      </Rotulo>
    </div>
  );
}

const posicaoPopover = (ancora: HTMLElement) => {
  const r = ancora.getBoundingClientRect();
  return { top: r.bottom + 6, left: Math.max(8, Math.min(r.left, window.innerWidth - LARGURA_POPOVER - 8)) };
};

/** Caixa flutuante com o filtro de uma coluna. Fica no body (position: fixed) para não ser cortada pelo scroll da tabela. */
function FiltroPopover({ ancora, titulo, fechar, limpar, children }: { ancora: HTMLElement; titulo: string; fechar: () => void; limpar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(() => posicaoPopover(ancora));

  useEffect(() => {
    const atualizar = () => setPos(posicaoPopover(ancora));
    const fora = (e: MouseEvent) => {
      const alvo = e.target as Node;
      if (!ref.current?.contains(alvo) && !ancora.contains(alvo)) fechar();
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || (e.key === 'Enter' && ref.current?.contains(e.target as Node))) fechar();
    };
    window.addEventListener('scroll', atualizar, true);
    window.addEventListener('resize', atualizar);
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', tecla);
    return () => {
      window.removeEventListener('scroll', atualizar, true);
      window.removeEventListener('resize', atualizar);
      document.removeEventListener('mousedown', fora);
      document.removeEventListener('keydown', tecla);
    };
  }, [ancora, fechar]);

  return createPortal(
    <div
      ref={ref}
      style={{ position: 'fixed', top: pos.top, left: pos.left, width: LARGURA_POPOVER }}
      className="z-50 p-3 flex flex-col gap-3 rounded-xl bg-surface-container-lowest shadow-lg border border-surface-container-high"
    >
      <span className="font-label-md text-label-md text-on-surface font-semibold">Filtrar {titulo.toLowerCase()}</span>
      {children}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={limpar} className="h-8 px-3 rounded-lg text-secondary font-label-md text-label-md hover:bg-surface-container">
          Limpar
        </button>
        <button type="button" onClick={fechar} className="h-8 px-3 rounded-lg bg-primary text-on-primary font-label-md text-label-md hover:opacity-90">
          OK
        </button>
      </div>
    </div>,
    document.body,
  );
}

interface TabelaRegistrosProps<T> {
  tabela: Tabela;
  titulo: string;
  icone: string;
  colunas: Coluna<T>[];
  chave: (linha: T) => string;
  filtro: FiltroResumo;
  campoData: string;
  opcoesFiltro?: OpcaoFiltro[];
  /** Parâmetros fixos somados ao período (ex.: cod_fornecedor vindo de um link). */
  filtroExtra?: Record<string, string | number>;
}

const TAMANHO = 25;

function TabelaRegistros<T>({
  tabela,
  titulo,
  icone,
  colunas,
  chave,
  filtro,
  campoData,
  opcoesFiltro = [],
  filtroExtra,
}: TabelaRegistrosProps<T>) {
  const [pagina, setPagina] = useState(1);
  const [opcao, setOpcao] = useState(-1);
  // valores digitados nos filtros das colunas e os já aplicados (com debounce)
  const [entrada, setEntrada] = useState<Record<string, string>>({});
  const [aplicado, setAplicado] = useState<Record<string, string>>({});
  const [vinculos, setVinculos] = useState<Vinculos>({});
  // só as etapas da cadeia têm rastreio e coluna Fluxo (negociações não)
  const etapa: Etapa | null = (ETAPAS as string[]).includes(tabela) ? (tabela as Etapa) : null;
  const origemUrl = useOrigemRastreio();
  const origem = etapa ? origemUrl : null;
  const chaveRastreio = chaveOrigem(origem);
  const chaveAplicado = JSON.stringify(aplicado);
  const chaveExtra = JSON.stringify(filtroExtra ?? {});
  const temFiltroColuna = Object.values(entrada).some(Boolean);

  const alterarFiltro = (chave: string, valor: string, imediato = false) => {
    setEntrada((e) => ({ ...e, [chave]: valor }));
    if (imediato) setAplicado((a) => ({ ...a, [chave]: valor.trim() }));
  };
  const limparFiltros = () => {
    setEntrada({});
    setAplicado({});
  };
  // filtro de coluna aberto no momento (cabeçalho + botão onde a caixa se ancora)
  const [aberto, setAberto] = useState<{ cabecalho: string; ancora: HTMLElement } | null>(null);
  const fecharFiltro = useCallback(() => setAberto(null), []);
  const colunaAberta = aberto ? colunas.find((c) => c.cabecalho === aberto.cabecalho) : undefined;
  const limparColuna = (c: Coluna<T>) => {
    const chaves = chavesDoFiltro(c);
    const sem = (v: Record<string, string>) => Object.fromEntries(Object.entries(v).filter(([k]) => !chaves.includes(k)));
    setEntrada(sem);
    setAplicado(sem);
  };
  const idx = etapa ? ETAPAS.indexOf(etapa) : -1;
  const anterior = idx > 0 ? ETAPAS[idx - 1] : null;
  const proxima = idx >= 0 && idx < ETAPAS.length - 1 ? ETAPAS[idx + 1] : null;
  const [dados, setDados] = useState<Pagina<T> | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // debounce da busca
  useEffect(() => {
    const t = setTimeout(() => {
      const limpo = Object.fromEntries(Object.entries(entrada).map(([k, v]) => [k, v.trim()]));
      setAplicado((a) => (JSON.stringify(a) === JSON.stringify(limpo) ? a : limpo));
    }, 400);
    return () => clearTimeout(t);
  }, [entrada]);

  // volta para a página 1 quando qualquer filtro muda
  useEffect(() => setPagina(1), [chaveAplicado, opcao, filtro, chaveRastreio, chaveExtra]);

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setErro(null);
    listar<T>(tabela, {
      pagina,
      tamanho_pagina: TAMANHO,
      ordenar_por: campoData,
      ordem: 'desc',
      // no rastreio o período/empresa do painel não se aplicam: a cadeia manda
      ...(origem
        ? { rastreio_etapa: origem.etapa, rastreio_numero: origem.numero, rastreio_empresa: origem.empresa }
        : {
            [`${campoData}__min`]: filtro.dt_inicio,
            [`${campoData}__max`]: filtro.dt_fim ? `${filtro.dt_fim}T23:59:59` : undefined,
            cod_empresa: filtro.cod_empresa,
          }),
      cancelados: filtro.cancelados, // ignorado pela API nas tabelas sem coluna `cancelado`
      ...(opcao >= 0 ? opcoesFiltro[opcao]?.params : {}),
      ...filtroExtra,
      // filtros das colunas por último: um filtro de data na coluna substitui o período do painel
      ...montarParams(colunas, aplicado),
    })
      .then((d) => {
        if (!ativo) return;
        setDados(d);
        setVinculos({});
        if (!etapa) return;
        getVinculos(etapa, d.itens.map(chave))
          .then((v) => ativo && setVinculos(v))
          .catch(() => ativo && setVinculos({}));
      })
      .catch(() => ativo && setErro('Erro ao carregar os registros.'))
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabela, pagina, chaveAplicado, opcao, filtro, campoData, chaveRastreio, chaveExtra]);

  const totalPaginas = dados?.total_paginas ?? 0;

  // origem usada pelos links da linha: mantém o rastreio ativo ou começa um novo a partir da linha
  const origemDaLinha = (etapa: Etapa, linha: T): OrigemRastreio => {
    if (origem) return origem;
    const r = linha as unknown as Record<string, number>;
    return { etapa, numero: r[META_ETAPA[etapa].campoNumero], empresa: r.cod_empresa };
  };

  const colunaFluxo = (etapa: Etapa): Coluna<T> => ({
    cabecalho: 'Fluxo',
    render: (linha) => {
      const v = vinculos[chave(linha)];
      const o = origemDaLinha(etapa, linha);
      const r = linha as unknown as Record<string, number>;
      const proprio: OrigemRastreio = { etapa, numero: r[META_ETAPA[etapa].campoNumero], empresa: r.cod_empresa };
      return (
        <div className="flex flex-wrap items-center gap-1 min-w-[150px]">
          {anterior &&
            v?.anterior.map((n) => (
              <ChipEtapa key={`a-${n.cod_empresa}-${n.numero}`} etapa={anterior} numero={n.numero} seta="antes" para={urlRastreio(anterior, o)} />
            ))}
          {proxima &&
            (v ? (
              v.proxima.length ? (
                v.proxima.map((n) => (
                  <ChipEtapa key={`p-${n.cod_empresa}-${n.numero}`} etapa={proxima} numero={n.numero} seta="depois" para={urlRastreio(proxima, o)} />
                ))
              ) : (
                <span className="font-label-sm text-label-sm text-outline whitespace-nowrap">sem {META_ETAPA[proxima].curto.toLowerCase()}</span>
              )
            ) : (
              <span className="font-label-sm text-label-sm text-outline">…</span>
            ))}
          {!origem && (
            <Link
              to={urlRastreio(etapa, proprio)}
              title={`Rastrear ${META_ETAPA[etapa].nome.toLowerCase()} nº ${proprio.numero} em todas as etapas`}
              className="h-6 w-6 rounded flex items-center justify-center text-secondary hover:bg-surface-container hover:text-primary"
            >
              <span className="material-symbols-outlined text-[18px]">route</span>
            </Link>
          )}
        </div>
      );
    },
  });
  // Fluxo logo depois da coluna do número, para ficar sempre visível
  const todasColunas = etapa ? [...colunas.slice(0, 1), colunaFluxo(etapa), ...colunas.slice(1)] : colunas;

  return (
    <section className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden flex flex-col">
      <div className="px-6 py-3 flex flex-wrap items-center justify-between gap-3 bg-surface-container-low/50 border-b border-surface-container-high">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary text-[20px]">{icone}</span>
          <span className="font-title-md text-title-md text-on-surface font-semibold">{titulo}</span>
          {dados && (
            <span className="px-2 py-0.5 rounded bg-surface-container text-secondary font-label-sm text-label-sm">
              {fmtInt(dados.total)} registros
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {opcoesFiltro.length > 0 && (
            <select
              value={opcao}
              onChange={(e) => setOpcao(Number(e.target.value))}
              className="h-9 px-3 rounded-lg bg-surface-container-lowest text-on-surface font-body-sm text-body-sm border border-surface-container-high focus:border-primary-container outline-none"
            >
              <option value={-1}>Todas as situações</option>
              {opcoesFiltro.map((o, i) => (
                <option key={o.rotulo} value={i}>
                  {o.rotulo}
                </option>
              ))}
            </select>
          )}
          {temFiltroColuna && (
            <button
              type="button"
              onClick={limparFiltros}
              className="h-9 px-3 rounded-lg flex items-center gap-1 text-primary font-label-md text-label-md hover:bg-surface-container"
            >
              <span className="material-symbols-outlined text-[18px]">filter_alt_off</span>
              Limpar filtros
            </button>
          )}
        </div>
      </div>

      {origem && etapa && (
        <div className="px-6 py-2 flex flex-wrap items-center gap-2 bg-primary/5 border-b border-surface-container-high font-body-sm text-body-sm text-on-surface">
          <span className="material-symbols-outlined text-primary text-[18px]">route</span>
          Mostrando só as linhas ligadas à {META_ETAPA[origem.etapa].nome.toLowerCase()} nº{' '}
          <strong className="font-mono">{origem.numero}</strong>
          {origem.empresa != null && <> (empresa {origem.empresa})</>} — período e empresa do filtro acima não se aplicam.
          <Link to={META_ETAPA[etapa].rota} className="ml-auto text-primary font-label-md text-label-md hover:underline">
            Remover rastreio
          </Link>
        </div>
      )}

      {erro ? (
        <p className="p-8 text-center font-body-md text-error">{erro}</p>
      ) : carregando && !dados ? (
        <Carregando texto="Carregando registros..." />
      ) : (
        <div className={`w-full overflow-x-auto transition-opacity ${carregando ? 'opacity-50' : ''}`}>
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low text-secondary font-label-md text-label-md uppercase tracking-wider">
              <tr>
                {todasColunas.map((c) => {
                  const ativo = chavesDoFiltro(c).some((k) => entrada[k]);
                  const estaAberto = aberto?.cabecalho === c.cabecalho;
                  return (
                    <th
                      key={c.cabecalho}
                      className={`py-3 px-4 whitespace-nowrap ${c.alinhar === 'dir' ? 'text-right' : ''} ${c.className ?? ''}`}
                    >
                      <div className={`flex items-start gap-1 ${c.alinhar === 'dir' ? 'justify-end' : ''}`}>
                        <div>
                          {c.cabecalho}
                          {c.campo && (
                            <span className="block font-mono text-[10px] text-outline lowercase font-normal tracking-normal">
                              {c.campo}
                            </span>
                          )}
                        </div>
                        {c.filtro && (
                          <button
                            type="button"
                            onClick={(e) => setAberto(estaAberto ? null : { cabecalho: c.cabecalho, ancora: e.currentTarget })}
                            title={ativo ? 'Filtro ativo: clique para alterar' : `Filtrar ${c.cabecalho.toLowerCase()}`}
                            aria-label={`Filtrar ${c.cabecalho.toLowerCase()}`}
                            aria-expanded={estaAberto}
                            className={`h-6 w-6 shrink-0 rounded flex items-center justify-center transition-colors ${
                              ativo
                                ? 'bg-primary text-on-primary'
                                : estaAberto
                                  ? 'bg-surface-container text-primary'
                                  : 'text-outline hover:bg-surface-container hover:text-primary'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[16px]">filter_alt</span>
                          </button>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container-high/60 font-body-sm text-body-sm">
              {dados?.itens.length ? (
                dados.itens.map((linha) => (
                  <tr key={chave(linha)} className="hover:bg-surface-container-low/60 transition-colors">
                    {todasColunas.map((c) => (
                      <td
                        key={c.cabecalho}
                        className={`py-3 px-4 text-on-surface ${c.alinhar === 'dir' ? 'text-right font-tabular-nums' : ''} ${c.className ?? ''}`}
                      >
                        {c.render(linha)}
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={todasColunas.length} className="py-10 text-center text-secondary">
                    <span className="material-symbols-outlined text-[36px] text-outline block mb-2">search_off</span>
                    Nenhum registro encontrado para os filtros selecionados
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="px-6 py-3 flex flex-wrap items-center justify-between gap-3 bg-surface-container-low/30 border-t border-surface-container-high">
        <span className="font-label-md text-label-md text-secondary">
          Página <strong className="text-on-surface">{dados ? dados.pagina : '—'}</strong> de{' '}
          <strong className="text-on-surface">{fmtInt(totalPaginas)}</strong>
        </span>
        <div className="flex items-center gap-1">
          {[
            { icone: 'first_page', destino: 1, ativo: pagina > 1 },
            { icone: 'chevron_left', destino: pagina - 1, ativo: pagina > 1 },
            { icone: 'chevron_right', destino: pagina + 1, ativo: pagina < totalPaginas },
            { icone: 'last_page', destino: totalPaginas, ativo: pagina < totalPaginas },
          ].map((b) => (
            <button
              key={b.icone}
              type="button"
              disabled={!b.ativo || carregando}
              onClick={() => setPagina(b.destino)}
              className="h-8 w-8 rounded flex items-center justify-center text-secondary hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label={b.icone}
            >
              <span className="material-symbols-outlined text-[20px]">{b.icone}</span>
            </button>
          ))}
        </div>
      </div>
      {aberto && colunaAberta && !erro && (
        <FiltroPopover ancora={aberto.ancora} titulo={colunaAberta.cabecalho} fechar={fecharFiltro} limpar={() => limparColuna(colunaAberta)}>
          <FiltroCelula coluna={colunaAberta} valores={entrada} alterar={alterarFiltro} />
        </FiltroPopover>
      )}
    </section>
  );
}

export default TabelaRegistros;
