# Kamby — auditoria cumulativa de entrega R1–R20

Data: 1 de Dezembro de 2026. Pacote verificado: `Kamby-R20-ARRANQUE-VERIFICADO.zip`.
SHA-256: `5d9046234210910048244b48a4aa1987d058afba30f3f4f80dd845e639345c0c`.

## Conclusão
O pacote já entregue contém os 774 ficheiros da R20, todos byte por byte idênticos, mais três ficheiros de arranque. Total 777. Todos os 20 ZIPs de referência foram abertos, verificados por CRC e comparados por SHA-256 de cada ficheiro. Nenhum ficheiro de frontend, testes/fixtures ou docs presente numa revisão R1–R20 está ausente da R20. Os 77 ficheiros de testes/fixtures da R20 preservam todos os anteriores sem modificação. Código-fonte actualizado incrementalmente; isto não implica que cada alteração histórica se mantenha literalmente igual.

## Verificação independente nesta execução
- Extração nova do ZIP de entrega; sem usar uma pasta de trabalho anterior como fonte.
- 184 ficheiros frontend/dist validados pelo iniciador antes e depois de `npm run build`. Compilação reproduzida byte por byte; 47 recursos essenciais, 552483 bytes. Node v22.16.0, dependências locais já instaladas reutilizadas (sem instalar de novo).
- 424/424 testes frontend; 10/10 testes dirigidos à promoção; 45 verificações SQL locais e 8 verificações de auditoria; 11/11 critérios de build.
- Iniciador executado com porta efémera de loopback. Seis respostas HTTP 200 (/, index.html, commerce.css, sw.js, merchant.js, product-action-sheet.js) com conteúdo idêntico ao dist verificado.
- Formulário `profileLoginForm`, normalização das rotas antigas e código `variant-promotion` presentes; o login duplicado é excluído pelo gate.

## Limites
A auditoria confirma a composição e coerência do pacote, não a ausência de regressões na aplicação real. Não acede ao computador do utilizador, à sua sessão ou à sua base de dados. Não executou uma nova jornada integral no navegador. O build inclui a configuração pública existente do Supabase; abrir a aplicação pode contactar produção. Nenhum serviço remoto foi alterado nesta verificação. A R21 incremental encontrada no ambiente não foi misturada: o escopo pedido é o acumulado R1–R20. Não é Release Candidate. O ZIP não inclui node_modules, por desenho; o arranque do dist não necessita deles.

## Reprodução no computador do utilizador
Extrair numa pasta nova. `python3 iniciar-kamby.py --verificar`, seguido de `python3 iniciar-kamby.py`. Abrir http://127.0.0.1:41820/ no Chrome normal. A saída deve mostrar 184 ficheiros e SHA-256 do dist/index.html `2d75a9c7b1dcf6da0c10cd4fc3a92c572c182ce0c687dba826473fdd87e9df93`. A porta nova usa outra origem e sessão; OAuth pode exigir autorização do redirect. Não apagar dados nem pedir ao Copilot que altere o projecto antes do teste.
