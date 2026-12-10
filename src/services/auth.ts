import axios from 'axios';

const CHAVE_TOKEN = 'hkm_token';
const CHAVE_USUARIO = 'hkm_usuario';
const CHAVE_ADMIN = 'hkm_admin';

const ler = (chave: string): string | null => {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
};

export const getToken = () => ler(CHAVE_TOKEN);
export const getUsuario = () => ler(CHAVE_USUARIO);
/** Admin pode usar a tela "Atualizar dados". A API confere de novo em cada envio. */
export const isAdmin = () => ler(CHAVE_ADMIN) === '1';

export const setAdmin = (admin: boolean) => {
  if (isAdmin() === admin) return;
  try {
    localStorage.setItem(CHAVE_ADMIN, admin ? '1' : '0');
  } catch {
    /* ignora */
  }
  window.dispatchEvent(new Event('hkm-auth'));
};

export const sair = () => {
  try {
    localStorage.removeItem(CHAVE_TOKEN);
    localStorage.removeItem(CHAVE_USUARIO);
    localStorage.removeItem(CHAVE_ADMIN);
  } catch {
    /* ignora */
  }
  window.dispatchEvent(new Event('hkm-auth'));
};

export const entrar = async (usuario: string, senha: string): Promise<void> => {
  const { data } = await axios.post<{ token: string; usuario: string; admin: boolean }>('/suprimentos/auth/login', {
    usuario,
    senha,
  });
  localStorage.setItem(CHAVE_TOKEN, data.token);
  localStorage.setItem(CHAVE_USUARIO, data.usuario);
  localStorage.setItem(CHAVE_ADMIN, data.admin ? '1' : '0');
  window.dispatchEvent(new Event('hkm-auth'));
};
