import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import MainLayout from './components/Layout/MainLayout';
import LocalizadorFornecedores from './pages/LocalizadorFornecedores';
import Solicitacoes from './pages/Solicitacoes';
import Cotacoes from './pages/Cotacoes';
import Negociacoes from './pages/Negociacoes';
import OrdensCompra from './pages/OrdensCompra';
import Compras from './pages/Compras';
import Login from './pages/Login';
import AtualizarDados from './pages/AtualizarDados';
import { useEffect, useState } from 'react';
import { getToken, isAdmin } from './services/auth';
import { atualizarPerfil } from './services/suprimentosApi';

function App() {
  const [logado, setLogado] = useState(() => !!getToken());
  const [admin, setAdmin] = useState(isAdmin);

  useEffect(() => {
    const atualizar = () => {
      setLogado(!!getToken());
      setAdmin(isAdmin());
    };
    window.addEventListener('hkm-auth', atualizar);
    window.addEventListener('storage', atualizar);
    return () => {
      window.removeEventListener('hkm-auth', atualizar);
      window.removeEventListener('storage', atualizar);
    };
  }, []);

  // Confere o perfil (admin) na API ao entrar ou recarregar a página.
  useEffect(() => {
    if (logado) atualizarPerfil().catch(() => undefined);
  }, [logado]);

  if (!logado) return <Login />;

  return (
    <BrowserRouter>
      <MainLayout admin={admin}>
        <Routes>
          <Route path="/" element={<LocalizadorFornecedores />} />
          <Route path="/solicitacoes" element={<Solicitacoes />} />
          <Route path="/cotacoes" element={<Cotacoes />} />
          <Route path="/negociacoes" element={<Negociacoes />} />
          <Route path="/ordens-de-compra" element={<OrdensCompra />} />
          <Route path="/compras" element={<Compras />} />
          {admin && <Route path="/atualizar-dados" element={<AtualizarDados />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </MainLayout>
    </BrowserRouter>
  );
}

export default App;
