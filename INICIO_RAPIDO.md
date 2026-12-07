# 🚀 Guia de Início Rápido

## Pré-requisitos

✅ Node.js 18 ou superior instalado  
✅ API Python (`../backendSuprimentosPy`) rodando em `http://localhost:8000`  
✅ Git (opcional)

## Instalação e Execução

### 1. Instalar Dependências

```bash
npm install
```

### 2. Rodar em Desenvolvimento

```bash
npm run dev
```

O aplicativo estará disponível em: **http://localhost:3000**

### 3. Build para Produção

```bash
npm run build
```

Os arquivos otimizados estarão em `/dist`

### 4. Preview da Build

```bash
npm run preview
```

## 🔧 Configuração do Backend

O frontend acessa a API Python pelo proxy `/suprimentos` do Vite, que aponta para `http://localhost:8000`.

Se a API estiver em outro endereço, defina no `.env`:

```bash
SUPRIMENTOS_API_URL=http://localhost:SUAPORTA
```

Como o proxy deixa tudo na mesma origem (`localhost:3000`), não é preciso configurar CORS.

## 📡 Endpoints Utilizados (Localizador)

1. **GET** `/localizador/produtos?busca=...` - Busca de produtos negociados
2. **GET** `/localizador/produtos/{cod_produto}/fornecedores` - Fornecedores de um produto

## 🐛 Resolução de Problemas

### Backend não conecta
1. Verifique se a API está rodando (`.venv/bin/python -m uvicorn app.main:app --reload` em `../backendSuprimentosPy`)
2. Teste direto no navegador: `http://localhost:8000/health`
3. Verifique o console do navegador (F12) para erros detalhados

### Erro 401
Faça login de novo. O token expira depois de `AUTH_HORAS_TOKEN` horas (padrão 12).

## 📂 Estrutura do Projeto

```
src/
├── components/         # Componentes React
│   ├── Layout/        # Layout (Sidebar, MainLayout)
│   ├── HeaderBanner.tsx
│   ├── ProductSearch.tsx
│   ├── ProductInfo.tsx
│   └── SuppliersTable.tsx
├── pages/             # Páginas
│   └── LocalizadorFornecedores.tsx
├── services/          # Serviços API
│   └── api.ts
├── types/             # Tipos TypeScript
│   └── api.ts
└── App.tsx            # Componente raiz
```

## 🎨 Personalização

### Alterar Cores
Edite `tailwind.config.js` na seção `extend.colors`

### Alterar Espaçamentos
Edite `tailwind.config.js` na seção `extend.spacing`

### Adicionar Novos Componentes
```bash
# Criar novo componente
touch src/components/MeuComponente.tsx
```

## 📚 Comandos Úteis

```bash
npm run dev      # Desenvolvimento
npm run build    # Build produção
npm run preview  # Preview build
npm run lint     # Verificar código
```

## 💡 Dicas

- Use a extensão **Tailwind CSS IntelliSense** no VS Code
- Use **React Developer Tools** para debug
- Console do navegador (F12) mostra erros de API
- Hot reload está ativado - mudanças aparecem automaticamente

## 🎯 Próximos Passos

1. Testar com dados reais do backend
2. Adicionar mais filtros na tabela
3. Implementar paginação
4. Adicionar exportação de dados (Excel/CSV)
5. Implementar autenticação

## 📞 Suporte

Para problemas técnicos, verifique:
- Console do navegador (F12)
- Terminal onde o `npm run dev` está rodando
- Logs do backend

---

**Versão**: 1.0.0  
**Última atualização**: Outubro 2026
