# Relatório de execução do Ciclo 1 Bloco 1

Data: 27/11/2026

## Resultado

O ambiente de testes do backend está funcional. A migração de relatos foi revisada e aplicada no banco local `geodados` em ambiente `development`. O fluxo de criação, validação, associação ao usuário e data do servidor foi testado. A listagem administrativa exige a conta indicada por `GESTOR_EMAIL`.

## Alterações

- Resolvido o grafo com duas cabeças do Alembic. A migração `d2e3f4a5b6c7` agora sucede `c9d0e1f2a3b4`, deixando uma única cabeça.
- Aplicada a migração, que cria `relatos_problema`, sua chave estrangeira para `usuarios.id` com exclusão em cascata e um índice por usuário.
- Criada a listagem administrativa `GET /api/relatos`, protegida por comparação de e-mail sem distinção entre maiúsculas e minúsculas. O acesso é negado quando `GESTOR_EMAIL` não está configurado ou não corresponde à conta autenticada.
- Acrescentada a variável `GESTOR_EMAIL` ao modelo de configuração e ao `.env.example`. O arquivo `.env` local não foi alterado; portanto, nenhuma conta gestora foi designada nesta execução.
- Atualizado o teste de metadados para incluir o modelo de relatos e adicionados testes de criação, validação e autorização administrativa.

## Proteção e estado do banco

Antes da migração, foi criado e validado um backup PostgreSQL em formato customizado, contendo dados das tabelas `usuarios` e `registros_consulta`:

`C:\Users\Codigos\AppData\Local\Temp\lesolo-geodados-pre-ciclo1-20261127.dump`

A migração executou com DDL transacional. O banco está na revisão `d2e3f4a5b6c7`, única cabeça do Alembic. A verificação de gravação e leitura foi feita com uma transação revertida. As contagens de usuários e registros permaneceram iguais; nenhum registro de teste foi mantido.

## Validação

- PostgreSQL local: conexão confirmada com `geodados`.
- PostGIS: extensão ativa, versão 3.6.2.
- Migrações: uma cabeça; revisão `d2e3f4a5b6c7` aplicada.
- Testes backend: 60 executados, 59 aprovados e 1 ignorado. O teste PostgreSQL isolado de sessões exige `TEST_DATABASE_URL` e não foi executado.
- O teste de banco confirmou a inserção e recuperação de um relato, o vínculo com um usuário existente e a data gerada pelo servidor; a transação foi revertida.

## Avaliação do bloco

Os critérios técnicos do Bloco 1 foram atendidos, com a ressalva operacional de que o responsável gestor ainda precisa ser designado em `GESTOR_EMAIL` no ambiente apropriado. Sem essa variável, a listagem administrativa permanece fechada para todos. A aplicação não possui interface administrativa; a consulta é feita pela API autenticada.

Não foi alterado o escopo aprovado. Nenhuma migração de outro bloco foi aplicada.
