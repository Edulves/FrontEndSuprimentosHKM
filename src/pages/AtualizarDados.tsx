import React, { useRef, useState } from 'react';
import axios from 'axios';
import { importarPlanilhas } from '../services/suprimentosApi';
import type { ResultadoImportacao, TabelaImportacao } from '../types/suprimentos';
import { fmtInt } from '../utils/format';
import { CartaoGrafico, Erro, Etiqueta, PageHeader } from '../components/dashboard/Ui';

// Na ordem em que a API grava (tabelas pai antes das filhas).
const TABELAS: { id: TabelaImportacao; nome: string; planilha: string; icone: string }[] = [
  { id: 'cotacoes', nome: 'Cotações', planilha: '2_', icone: 'request_quote' },
  { id: 'solicitacoes', nome: 'Solicitações', planilha: '1_', icone: 'assignment' },
  { id: 'negociacoes', nome: 'Negociações', planilha: '3_', icone: 'handshake' },
  { id: 'ordens_de_compras', nome: 'Ordens de Compra', planilha: '4_', icone: 'shopping_cart_checkout' },
  { id: 'compras', nome: 'Compras', planilha: '5_', icone: 'inventory' },
  { id: 'compras_ordemcompras', nome: 'Compras × Ordens de Compra', planilha: '6_', icone: 'link' },
];

const NOME_TABELA = Object.fromEntries(TABELAS.map((t) => [t.id, t.nome])) as Record<TabelaImportacao, string>;

const fmtTamanho = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;

const mensagemDeErro = (err: unknown): string => {
  if (axios.isAxiosError(err)) {
    const detalhe = err.response?.data?.detail;
    if (typeof detalhe === 'string') return detalhe;
    if (err.response?.status === 403) return 'Acesso restrito a administradores.';
    if (err.response?.status === 413) return 'Arquivo grande demais para o servidor.';
    if (!err.response) return 'Não foi possível conectar ao servidor.';
  }
  return 'Erro ao atualizar os dados. Nenhuma tabela foi alterada.';
};

const AtualizarDados: React.FC = () => {
  const [arquivos, setArquivos] = useState<Partial<Record<TabelaImportacao, File>>>({});
  const [enviando, setEnviando] = useState(false);
  const [progresso, setProgresso] = useState(0);
  const [erro, setErro] = useState('');
  const [resultado, setResultado] = useState<ResultadoImportacao[] | null>(null);
  const inputs = useRef<Partial<Record<TabelaImportacao, HTMLInputElement | null>>>({});

  const selecionados = TABELAS.filter((t) => arquivos[t.id]);

  const escolher = (tabela: TabelaImportacao, arquivo: File | undefined) =>
    setArquivos((a) => ({ ...a, [tabela]: arquivo }));

  const remover = (tabela: TabelaImportacao) => {
    escolher(tabela, undefined);
    const input = inputs.current[tabela];
    if (input) input.value = '';
  };

  const enviar = async () => {
    setErro('');
    setResultado(null);
    setProgresso(0);
    setEnviando(true);
    try {
      setResultado(await importarPlanilhas(arquivos, setProgresso));
      setArquivos({});
      Object.values(inputs.current).forEach((i) => i && (i.value = ''));
    } catch (err) {
      setErro(mensagemDeErro(err));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="flex flex-col w-full gap-6">
      <PageHeader
        icone="admin_panel_settings"
        etiqueta="Administração"
        titulo="Atualizar dados"
        descricao={
          <>
            Envie as planilhas <strong>.xlsx</strong> das tabelas que quer atualizar (não precisa enviar todas).
            Linhas novas são inseridas e as que já existem (mesmo <code>guid_linha</code>) são atualizadas.{' '}
            <strong>Nenhuma linha é apagada.</strong> Se alguma planilha tiver erro, nada é alterado.
          </>
        }
        endpoint="POST /importacao/arquivos"
      />

      <CartaoGrafico titulo="Planilhas" subtitulo="Uma planilha por tabela" icone="upload_file">
        <ul className="divide-y divide-surface-container-high">
          {TABELAS.map((t) => {
            const arq = arquivos[t.id];
            return (
              <li key={t.id} className="px-6 py-3 flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-3 w-72 min-w-0">
                  <span className="material-symbols-outlined text-primary text-[20px]">{t.icone}</span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title-sm text-title-sm text-on-surface">{t.nome}</span>
                    <span className="font-mono text-[11px] text-outline">
                      {t.id} · planilha {t.planilha}*.xlsx
                    </span>
                  </div>
                </div>

                <div className="flex-1 min-w-0 flex items-center gap-2">
                  {arq ? (
                    <>
                      <Etiqueta tom="info">{arq.name}</Etiqueta>
                      <span className="text-[12px] text-secondary">{fmtTamanho(arq.size)}</span>
                      <button
                        type="button"
                        onClick={() => remover(t.id)}
                        disabled={enviando}
                        title="Remover"
                        className="material-symbols-outlined text-[18px] text-secondary hover:text-error disabled:opacity-50"
                      >
                        close
                      </button>
                    </>
                  ) : (
                    <span className="text-[13px] text-outline">Nenhum arquivo</span>
                  )}
                </div>

                <label
                  className={`flex items-center gap-1 px-3 h-8 rounded border border-outline-variant font-label-md text-label-md text-primary hover:bg-surface-container-low cursor-pointer ${
                    enviando ? 'pointer-events-none opacity-50' : ''
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">attach_file</span>
                  {arq ? 'Trocar' : 'Escolher'}
                  <input
                    ref={(el) => (inputs.current[t.id] = el)}
                    type="file"
                    accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    className="hidden"
                    onChange={(e) => escolher(t.id, e.target.files?.[0])}
                  />
                </label>
              </li>
            );
          })}
        </ul>

        <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-3 bg-surface-container-low/50 border-t border-surface-container-high">
          <span className="text-[13px] text-secondary">
            {enviando
              ? progresso < 100
                ? `Enviando planilhas… ${progresso}%`
                : 'Atualizando o banco… isso pode levar alguns minutos.'
              : selecionados.length
                ? `${selecionados.length} planilha(s) selecionada(s)`
                : 'Escolha ao menos uma planilha'}
          </span>
          <button
            type="button"
            onClick={enviar}
            disabled={enviando || selecionados.length === 0}
            className="flex items-center gap-2 bg-primary-container text-on-primary rounded px-4 h-9 font-title-sm text-title-sm hover:bg-primary transition-colors disabled:opacity-60"
          >
            <span className={`material-symbols-outlined text-[18px] ${enviando ? 'animate-spin' : ''}`}>
              {enviando ? 'progress_activity' : 'cloud_upload'}
            </span>
            {enviando ? 'Atualizando…' : 'Atualizar dados'}
          </button>
        </div>
      </CartaoGrafico>

      {erro && <Erro mensagem={erro} />}

      {resultado && (
        <CartaoGrafico titulo="Resultado" subtitulo="Dados atualizados com sucesso" icone="task_alt">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="text-left text-secondary font-label-sm uppercase">
                <tr className="border-b border-surface-container-high">
                  <th className="px-6 py-2">Tabela</th>
                  <th className="px-3 py-2 text-right">Lidas</th>
                  <th className="px-3 py-2 text-right">Novas</th>
                  <th className="px-3 py-2 text-right">Atualizadas</th>
                  <th className="px-3 py-2 text-right">Sem alteração</th>
                  <th className="px-3 py-2 text-right">Descartadas</th>
                  <th className="px-3 py-2">Referências não encontradas</th>
                  <th className="px-6 py-2 text-right">Tempo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-high">
                {resultado.map((r) => {
                  const orfas = Object.entries(r.fks_orfas_anuladas).filter(([, n]) => n > 0);
                  return (
                    <tr key={r.tabela}>
                      <td className="px-6 py-2">
                        <div className="flex flex-col">
                          <span className="font-medium text-on-surface">{NOME_TABELA[r.tabela] ?? r.tabela}</span>
                          <span className="font-mono text-[11px] text-outline">{r.arquivo}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right">{fmtInt(r.linhas_lidas)}</td>
                      <td className="px-3 py-2 text-right font-semibold text-primary">{fmtInt(r.linhas_inseridas)}</td>
                      <td className="px-3 py-2 text-right font-semibold">{fmtInt(r.linhas_atualizadas)}</td>
                      <td className="px-3 py-2 text-right text-secondary">{fmtInt(r.linhas_sem_alteracao)}</td>
                      <td
                        className="px-3 py-2 text-right text-secondary"
                        title="Linhas sem guid_linha ou com guid_linha repetido na planilha"
                      >
                        {fmtInt(r.duplicadas_descartadas)}
                      </td>
                      <td className="px-3 py-2" title="Gravadas sem o vínculo (NULL) porque o registro pai não existe">
                        {orfas.length ? (
                          <span className="text-secondary">
                            {orfas.map(([fk, n]) => `${fk}: ${fmtInt(n)}`).join(' · ')}
                          </span>
                        ) : (
                          <span className="text-outline">—</span>
                        )}
                      </td>
                      <td className="px-6 py-2 text-right text-secondary whitespace-nowrap">{r.segundos.toFixed(1)} s</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CartaoGrafico>
      )}
    </div>
  );
};

export default AtualizarDados;
