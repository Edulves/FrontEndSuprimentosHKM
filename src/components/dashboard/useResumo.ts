import { useEffect, useState } from 'react';
import type { FiltroResumo } from '../../types/suprimentos';
import { filtroDoPreset, type Preset } from './Ui';

// Filtro único das telas de Acompanhamento: ao trocar de tela, os filtros aplicados são mantidos.
// Fica num módulo (sobrevive à troca de rota) e no sessionStorage (sobrevive ao recarregar a página).
interface EstadoFiltro {
  preset: Preset;
  filtro: FiltroResumo;
}

const CHAVE_STORAGE = 'hkm-filtro-acompanhamento';
const ouvintes = new Set<() => void>();
let estadoGlobal: EstadoFiltro | null = null;

const carregarEstado = (inicial: Exclude<Preset, 'custom'>): EstadoFiltro => {
  try {
    const salvo = sessionStorage.getItem(CHAVE_STORAGE);
    if (salvo) {
      const e = JSON.parse(salvo) as EstadoFiltro;
      // presets relativos (30 dias, 12 meses...) são recalculados a partir de hoje
      if (e.preset !== 'custom') {
        e.filtro = { ...filtroDoPreset(e.preset), cod_empresa: e.filtro.cod_empresa, cancelados: e.filtro.cancelados };
      }
      return e;
    }
  } catch {
    // storage indisponível ou conteúdo inválido: usa o padrão
  }
  return { preset: inicial, filtro: filtroDoPreset(inicial) };
};

const salvarEstado = (e: EstadoFiltro) => {
  estadoGlobal = e;
  try {
    sessionStorage.setItem(CHAVE_STORAGE, JSON.stringify(e));
  } catch {
    // ignora: o estado em memória continua valendo
  }
  ouvintes.forEach((o) => o());
};

/** Estado do filtro de período compartilhado entre resumo, tabela e as telas de Acompanhamento. */
export const useFiltroPeriodo = (inicial: Exclude<Preset, 'custom'> = '12m') => {
  if (!estadoGlobal) estadoGlobal = carregarEstado(inicial);
  const [estado, setEstado] = useState<EstadoFiltro>(estadoGlobal);

  useEffect(() => {
    const atualizar = () => estadoGlobal && setEstado(estadoGlobal);
    ouvintes.add(atualizar);
    atualizar();
    return () => {
      ouvintes.delete(atualizar);
    };
  }, []);

  const alterar = (p: Preset, f: FiltroResumo) => {
    const atual = estadoGlobal ?? estado;
    // os botões de período devolvem um filtro novo: mantém a escolha de empresa e cancelados
    salvarEstado({
      preset: p,
      filtro: {
        ...f,
        cod_empresa: 'cod_empresa' in f ? f.cod_empresa : atual.filtro.cod_empresa,
        cancelados: 'cancelados' in f ? f.cancelados : atual.filtro.cancelados,
      },
    });
  };
  return { preset: estado.preset, filtro: estado.filtro, alterar };
};

/** Carrega um resumo agregado sempre que o filtro muda. */
export function useResumo<T>(buscar: (f: FiltroResumo) => Promise<T>, filtro: FiltroResumo) {
  const [dados, setDados] = useState<T | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setErro(null);
    buscar(filtro)
      .then((d) => ativo && setDados(d))
      .catch((e) => {
        console.error('Erro ao carregar resumo:', e);
        if (ativo) setErro('Erro ao carregar o resumo. Verifique se a API de suprimentos está rodando.');
      })
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
  }, [buscar, filtro]);

  return { dados, carregando, erro };
}
