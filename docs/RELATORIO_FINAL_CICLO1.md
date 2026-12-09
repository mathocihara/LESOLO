# Relatório final de execução — Ciclo 1

| Campo | Registro |
|---|---|
| Projeto | LESOLO |
| Ciclo | 1 — Consolidação e correções da versão atual |
| Data de referência | 27/11/2026 |
| Situação | Entregas técnicas executadas; aceitação operacional com pendências |

## Resumo executivo

Os cinco blocos do plano foram executados no código e no ambiente local. As verificações automatizadas finais passaram, as migrações estão aplicadas e as limitações de validação manual e configuração estão registradas.

A aceitação operacional ainda depende da configuração da conta gestora e da validação dos fluxos visuais nos dispositivos e navegadores de destino.

## Entregas do ciclo

| Bloco | Entrega registrada |
|---|---|
| Banco de dados e relatos | Grafo de migrações corrigido; tabela `relatos_problema` aplicada; criação, persistência, campos e vínculo autenticado testados; listagem protegida pela conta definida em `GESTOR_EMAIL`. |
| Integração com IA | Geração manual baseada em dados geográficos armazenados; resposta guardada no registro, reutilizada ao reabrir e removida quando os dados são atualizados. Consulta real em Toledo passou por geoprocessamento, RAG e Ollama. |
| Relatórios em PDF | Geração do PDF, download e compartilhamento compatível; conteúdo baseado nos dados salvos, com ausências e resultados parciais. Consultas pendentes são recusadas. |
| Mapa e cobertura | Marcador e atribuição OpenStreetMap conferidos; compatibilidade Rasterio/PROJ corrigida; pontos fora da cobertura são informados e não geram registros vazios. |
| Consolidação e testes | Suítes e build executados; diferenças de ambiente e validações manuais restantes documentadas. |

## Banco de dados e backups

O ambiente conectado é o PostgreSQL local `geodados`, em `development`, com PostGIS ativo. As migrações `d2e3f4a5b6c7`, `e3f4a5b6c7d8` e `f4a5b6c7d8e9` foram aplicadas após revisão e backup. O Alembic está na revisão `f4a5b6c7d8e9`; `alembic check` não detectou operações pendentes.

Backups customizados validados:

- `C:\Users\Codigos\AppData\Local\Temp\lesolo-geodados-pre-ciclo1-20261127.dump`
- `C:\Users\Codigos\AppData\Local\Temp\lesolo-geodados-pre-bloco2-20261127.dump`
- `C:\Users\Codigos\AppData\Local\Temp\lesolo-geodados-pre-bloco4-20261127.dump`

As migrações adicionaram tabelas e colunas e não removeram registros existentes.

## Validação final registrada

| Área | Evidência registrada |
|---|---|
| Backend | 66 testes executados; 65 aprovados e 1 ignorado porque `TEST_DATABASE_URL` não está configurada. |
| Frontend | 5 testes aprovados; build de produção aprovado. |
| Banco | Conexão e PostGIS verificados; migrações alinhadas ao modelo. |
| Geoprocessamento | Toledo, Cascavel, Santa Helena e Palotina consultados; resultados parciais preservam os dados retornados. Um ponto fora do envelope comum foi identificado sem consulta à camada de solos mais ampla. |
| IA | Ollama local e modelo configurado disponíveis; geração real retornou explicação parcial validada e referência canônica. |
| PDF | Estrutura, conteúdo, acentos, ausência de valores inventados e bloqueio de consultas pendentes cobertos por testes automatizados. |

## Pendências para aceitação operacional

- [ ] Definir o e-mail da conta gestora em `GESTOR_EMAIL` no `.env` do ambiente de execução. A listagem fica negada até essa configuração; nenhuma conta foi escolhida sem instrução do responsável.
- [ ] Validar o acesso à listagem protegida da API com a conta autorizada. O projeto não tem interface administrativa para consultar relatos.
- [ ] Configurar `TEST_DATABASE_URL` para executar o teste PostgreSQL isolado de sessões.
- [ ] Validar manualmente o mapa em desktop e celular, o compartilhamento Web Share e o PDF nos navegadores de destino.
- [ ] Fazer validação real de offline/rede em dispositivos. Os testes atuais cobrem a lógica e o código bloqueia a geração do PDF quando `navigator.onLine` informa ausência de conexão.

As limitações acima não alteram os requisitos aprovados e não foram apresentadas como testes aprovados.
