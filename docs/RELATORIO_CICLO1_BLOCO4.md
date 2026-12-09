# Relatório de execução do Ciclo 1 Bloco 4

Data: 27/11/2026

## Resultado

O mapa OpenStreetMap usa as coordenadas consultadas ou as do registro aberto, mantém marcador e atribuição visível, e ocupa a largura disponível da tela. A revisão da cobertura encontrou e corrigiu uma incompatibilidade entre a variável `PROJ_LIB` do PostgreSQL e o Rasterio, que impedia a leitura dos rasters.

## Cobertura dos arquivos

As extensões do MDE, da declividade e do GeoPackage de aptidão agrícola se cruzam no envelope geográfico aproximado longitude `-54,6192` a `-52,5846` e latitude `-25,6955` a `-23,9817`. O GeoPackage de solos é mais amplo; por isso, sua extensão isolada não define a área monitorada. A classificação de ponto fora da cobertura usa o envelope comum das camadas principais. Pontos dentro dele continuam consultando cada camada separadamente, de modo que a ausência em uma camada permanece como resultado parcial.

Consultas reais produziram estes resultados:

- Toledo: altitude 556,01 m, declividade 5,13%, solo “Área Urbana”, sem classe de aptidão.
- Cascavel: altitude 784,46 m, declividade 2,62%, solo “Área Urbana”, sem classe de aptidão.
- Santa Helena: altitude 252,23 m, declividade 4,31%, solo “Área Urbana”, sem classe de aptidão.
- Palotina, usada como município adjacente: altitude 337,93 m, declividade 4,81%, solo “Área Urbana”, sem classe de aptidão.
- Laranjeiras do Sul, fora do envelope comum: identificada fora da cobertura. A consulta foi interrompida antes de ler a camada de solos mais ampla.

## Alterações

- A leitura dos rasters agora usa a base PROJ empacotada com Rasterio, evitando conflito com `PROJ_LIB` definido pela instalação local do PostgreSQL/PostGIS.
- O backend calcula o envelope comum das camadas de altitude, declividade e aptidão. Consultas fora dele retornam estado sem resultados, sem consultar fontes de extensão mais ampla.
- Adicionado `fora_area_monitorada` à resposta e ao registro histórico. Registros antigos ficam com valor nulo quando não há evidência armazenada.
- Pontos fora da área não criam registro temporário. A interface diferencia esse resultado de uma consulta dentro da área com campos ausentes.
- O PDF identifica a situação de cobertura quando ela é conhecida.

## Banco e validação

Antes da alteração de esquema, foi validado um backup customizado com dados de usuários e registros:

`C:\Users\Codigos\AppData\Local\Temp\lesolo-geodados-pre-bloco4-20261127.dump`

A migração `f4a5b6c7d8e9` adicionou a coluna anulável de cobertura. Ela foi aplicada; o banco está nessa revisão, única cabeça. `alembic check` confirmou que não há divergência entre os modelos e o esquema.

- Backend: 66 testes executados, 65 aprovados e 1 ignorado por falta de `TEST_DATABASE_URL`.
- Frontend: 5 testes aprovados e build de produção aprovado.
- Mapa: origem e atribuição conferidas no código; coordenadas são atualizadas ao abrir registros. A verificação manual em navegadores desktop e móveis não foi executada.

## Avaliação do bloco

Os critérios de cobertura, marcador, atribuição e distinção entre ponto externo e camada sem dados estão cobertos por código e validação automatizada. O envelope é uma delimitação conservadora baseada nas extensões comuns; ainda não existe um polígono oficial mais preciso para a fronteira monitorada. A validação visual do mapa em dispositivos reais permanece pendente.
