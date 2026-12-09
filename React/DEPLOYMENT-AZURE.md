# Preparação para Azure Static Web Apps

- Comando de build: `npm run build`.
- Diretório gerado pelo Vite: `dist`.
- Pasta do frontend no repositório: `React` (app location); a saída estática é `dist`.
- `public/staticwebapp.config.json` é copiado para a raiz de `dist` e define fallback SPA sem reescrever arquivos estáticos nem `/api/*`.
- O frontend precisa receber `VITE_API_URL` no build de publicação somente quando houver uma API acessível a partir dos navegadores dos usuários. Nenhuma URL pública foi definida nesta etapa.

## Limite da API local

O backend FastAPI, o PostgreSQL/PostGIS e o Ollama continuam locais. Uma página publicada no Azure é executada no navegador de cada visitante e não consegue acessar automaticamente o FastAPI que está rodando no computador de desenvolvimento. A configuração local de `VITE_API_URL` é carregada apenas durante o desenvolvimento; sem uma URL de API fornecida ao build de produção, o frontend não embute um endereço `localhost` fictício. A publicação do frontend, por si só, não disponibiliza as consultas, a autenticação ou a interpretação da IA.

Esta etapa não publica o site e não altera nem expõe o backend.
