import React, { useEffect, useState } from 'react';
import axios from 'axios';
import HeaderBanner from '../components/HeaderBanner';
import ProductSearch from '../components/ProductSearch';
import ProductInfo from '../components/ProductInfo';
import SuppliersTable from '../components/SuppliersTable';
import { FiltroPeriodo, type Preset } from '../components/dashboard/Ui';
import { getFornecedoresDoProduto, getProduto } from '../services/api';
import { separarProduto, type FornecedorDoProduto, type ProdutoNegociado } from '../types/api';
import type { FiltroResumo } from '../types/suprimentos';

const LocalizadorFornecedores: React.FC = () => {
  // Período próprio do localizador (começa em "Tudo"), independente do filtro dos painéis
  const [preset, setPreset] = useState<Preset>('tudo');
  const [filtro, setFiltro] = useState<FiltroResumo>({});

  // Produto escolhido na busca e os totais dele dentro do período
  const [selecionado, setSelecionado] = useState<ProdutoNegociado | null>(null);
  const [produto, setProduto] = useState<ProdutoNegociado | null>(null);
  const [fornecedores, setFornecedores] = useState<FornecedorDoProduto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Recarrega produto e fornecedores sempre que muda o produto ou o período
  useEffect(() => {
    setProduto(selecionado);
    setFornecedores([]);
    if (!selecionado) return;

    let ativo = true;
    const cod = selecionado.cod_produto;
    setIsLoading(true);
    setError(null);

    Promise.all([
      getProduto(cod, filtro).catch((err) => {
        // 404: produto sem negociações no período -> mantém o nome, zera os totais
        if (axios.isAxiosError(err) && err.response?.status === 404) {
          return { ...selecionado, qtde_fornecedores: 0, qtde_negociacoes: 0 };
        }
        throw err;
      }),
      getFornecedoresDoProduto(cod, filtro),
    ])
      .then(([p, lista]) => {
        if (!ativo) return;
        setProduto(p);
        setFornecedores(lista);
      })
      .catch((err) => {
        console.error('Erro ao buscar fornecedores:', err);
        if (ativo) setError('Erro ao buscar fornecedores. Verifique se o backend Python está rodando.');
      })
      .finally(() => ativo && setIsLoading(false));

    return () => {
      ativo = false;
    };
  }, [selecionado, filtro]);

  // Cópia do objeto para que "Consultar" no mesmo produto refaça a consulta
  const handleSearch = (p: ProdutoNegociado | null) => setSelecionado(p ? { ...p } : null);

  const alterarPeriodo = (p: Preset, f: FiltroResumo) => {
    setPreset(p);
    setFiltro(f);
  };

  return (
    <div className="flex flex-col w-full gap-6">
      <HeaderBanner />

      <FiltroPeriodo preset={preset} filtro={filtro} onChange={alterarPeriodo} />

      {error && (
        <div className="bg-error-container border border-error rounded-lg p-4 flex items-center gap-3">
          <span className="material-symbols-outlined text-error">error</span>
          <div className="flex-1">
            <p className="font-title-sm text-on-error-container">{error}</p>
            <p className="font-body-sm text-on-error-container/80 mt-1">
              Backend esperado em: http://localhost:8000 (proxy /suprimentos)
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col bg-surface-container-lowest rounded-xl shadow-sm overflow-visible">
        <ProductSearch onSearch={handleSearch} isLoading={isLoading} filtro={filtro} />
        {produto && <ProductInfo produto={produto} />}
      </div>

      <SuppliersTable
        fornecedores={fornecedores}
        codProduto={produto?.cod_produto ?? null}
        codInterno={separarProduto(produto?.produto ?? null).codInterno}
        nomeProduto={produto?.produto ?? null}
        isLoading={isLoading}
        preset={preset}
        filtro={filtro}
      />
    </div>
  );
};

export default LocalizadorFornecedores;
