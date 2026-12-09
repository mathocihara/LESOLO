# LESOLO — Validação da geolocalização

## Implementação

A tela inicial oferece a ação **Usar minha localização atual**. Ao acioná-la, o navegador solicita acesso por meio da API Geolocation. As coordenadas retornadas são validadas e preenchidas nos campos existentes antes de serem enviadas ao fluxo já usado pelo botão de consulta (`consultarCoordenada` → `POST /api/consultas/consultar`). A decisão de consultas repetidas continua no fluxo atual.

A entrada manual de latitude e longitude permanece disponível. A interface informa quando o navegador exige HTTPS e apresenta mensagens específicas para permissão negada, localização indisponível, tempo excedido ou API não suportada.

## Validação executada

- `npm.cmd test` (React): 3 testes aprovados, cobrindo limites e valores inválidos, sucesso da API do navegador, timeout, e tratamento de erros de permissão/disponibilidade.
- `npm.cmd run build` (React/Vite): build de produção aprovado.
- `python -m unittest discover -s tests -v` na suíte backend: 58 testes aprovados; 1 teste PostgreSQL isolado ignorado porque `TEST_DATABASE_URL` não está configurada.

Os testes automatizados validam a lógica e a compilação. A confirmação de permissão e obtenção de sinal GPS em dispositivos reais depende de execução no navegador, em contexto seguro (HTTPS ou localhost), e não foi simulada nesta validação.

## Escopo

Este registro documenta a etapa de geolocalização identificável no trecho recebido da solicitação. A mensagem fornecida foi interrompida no fim do item A, antes da lista completa de requisitos e etapas; portanto, não representa validação da matriz funcional e não funcional completa.
