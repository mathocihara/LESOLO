# Matriz de rastreabilidade — auditoria ampla LESOLO

Referência solicitada: `# PROMPT 1 — AUDITORIA TÉCNICA E FU.txt`, lido em Downloads em 26/11/2026. O PDF de requisitos funcionais citado no prompt não foi encontrado na cópia do projeto; não foi alterado nem presumido conteúdo. RF05 permanece pendente de esclarecimento.

| ID | Descrição conforme prompt | Situação anterior observável | Implementação/evidência nesta etapa | Testes/evidências | Situação final |
|---|---|---|---|---|---|
| RF03 | Geolocalização automática | Implementada antes desta etapa; documentação de validação e testes já existiam | Fluxo existente preservado em `React/src/services/geolocalizacao.js` e `pages/Home.jsx` | Testes frontend existentes: 3 aprovados; geolocalização real depende de navegador/dispositivo | Implementado e testado (lógica); validação física pendente |
| RF09 | Visualização em mapa | Não havia mapa identificado | Mapa OpenStreetMap com marcador para consulta atual e registro aberto; origem/licença anotada no relatório | Build passou; mapa externo não foi validado em navegador | Implementado, aguardando validação manual |
| RF16 | Geração de PDF | Não havia gerador identificado | Relatório imprimível com consulta atual; navegador oferece “Salvar como PDF” | Build passou; nenhuma validação visual/manual do PDF | Parcialmente implementado |
| RF17 | Compartilhamento de PDF | Não identificado | Fluxo de impressão/baixar PDF pelo navegador | Web Share de arquivo não implementada | Parcialmente implementado |
| RF19 | Envio de relatos | Menu existia sem formulário de envio | Formulário autenticado e endpoint `POST /api/relatos`; validação e vínculo de usuário; migração `d2e3f4a5b6c7` criada | Build frontend passou; backend indisponível por dependências ausentes; migração não aplicada | Parcialmente implementado, aguarda migração e validação |
| RF20 | Acessibilidade | Preferências e elementos acessíveis existentes | Recursos existentes preservados; formulário novo usa labels e status acessível | Suíte frontend existente passou; auditoria completa de contraste/leitor/teclado não executada | Parcialmente implementado |
| RNF04 | Funcionamento offline | Sem PWA identificado | Manifest, service worker com cache do app shell/assets same-origin, aviso offline; não armazena API/histórico | Build passou; teste offline real pendente | Parcialmente implementado |
| RNF05 | Retenção/recuperação de dados | Prompt registra que RN05 já foi implementado e testado; migrações correspondentes presentes | Não refeito; código existente preservado | O teste backend desta etapa não iniciou por ausência de bibliotecas Python; evidência anterior está no prompt/documentação anterior | Implementado anteriormente; reteste pendente |
| RF05 | Descrição não disponível | Desconhecida | Nenhuma finalidade inferida | PDF de requisitos ausente | Pendente de esclarecimento |

| Grupo | Critério de aceitação verificável | Situação |
|---|---|---|
| Mapa | Coordenadas e marcador compatíveis com latitude/longitude, navegação mobile/desktop e atribuição visível | Código implementado; validação manual pendente |
| Relatório | Não incluir valores inventados; identificar status e dados ausentes; permitir consulta histórica | Dados consultados são exibidos; impressão de registro histórico depende de abrir o registro; PDF nativo não implementado |
| Relatos | Associar ao usuário, validar descrição/categoria/página e gravar data do servidor | Código e migração preparados; sem aplicação/teste de banco |
| Offline | Abrir shell sem rede, informar operações online e não executar cálculo local | Shell e aviso implementados; consulta e histórico offline indisponíveis, dados locais não armazenados |
| Integração | Verificar React/FastAPI/PostgreSQL/geoprocessamento/RAG | Build frontend aprovado; integração de ponta a ponta não testada |

## Relatos: consulta operacional

Relatos ficam na tabela `relatos_problema`, vinculados por `usuario_id` e removidos em cascata com a conta. Não existe perfil administrativo nem regra aprovada para expor relatos de outros usuários pela API. Responsáveis autorizados pelo banco podem consultar os registros após a migração com, por exemplo:

```sql
SELECT id, usuario_id, categoria, pagina, descricao, data_relato
FROM relatos_problema
ORDER BY data_relato DESC;
```

O acesso deve ser restrito ao operador responsável e seguir as políticas de acesso ao banco existentes. Não há encaminhamento automático por e-mail ou serviço externo.
