# Espaço do Lojista

A experiência do comprador mantém os seus destinos. A conta com atribuição comercial activa abre um espaço próprio com Resumo, Produtos, Actividade e Loja. Desktop usa navegação lateral; mobile usa a barra da loja. A administração continua a criar e autorizar lojas.

## Catálogo e editor

A lista consulta páginas de 30 produtos no servidor e carrega progressivamente. Pesquisa por nome ou UUID completo, estado, categoria atribuída, disponibilidade, intervalo do preço inicial e ordenação. A posição e os filtros mantêm-se durante a edição. A configuração da loja apresenta apenas categorias activas e guarda a selecção através de `kg_set_store_categories`.

A criação simples reúne fotografia, nome, categoria e preço num formulário. A categoria ampla não determina as variantes: o lojista pode adicionar opções livremente e, opcionalmente, escolher sugestões por peso, volume, tamanho, cor ou outra medida. Publicar um produto com variantes apresenta uma revisão dos preços por opção. Os produtos publicados têm um acesso directo a «Preço e stock», que conserva os filtros da lista e restitui o foco ao regressar. Guardar um rascunho exige nome e categoria permitida. Publicar exige fotografia e preços positivos. Aceita até 10 imagens JPEG/PNG/WebP de 5 MiB e até 100 variantes, nomes únicos sem distinguir maiúsculas. O browser optimiza fotografias; a ordem da galeria define a capa. Cada variante pode seleccionar uma fotografia dessa galeria.

Preços usam inteiros em centavos e aceitam duas casas decimais na entrada. Preço anterior precisa de superar o actual. Quantidade em branco significa que unidades não são controladas; quantidade zero com controlo significa esgotado. Retirar uma variante desactiva-a sem eliminar o identificador ou a relação com carrinhos antigos. Cada variante pode associar uma fotografia da galeria; na ficha pública, escolher a opção mostra essa foto e mudar de foto escolhe a opção associada. Arquivar retira o produto da descoberta e dos novos contactos, conservando o registo. O lojista pode apagar definitivamente produtos publicados, rascunhos e arquivados sem restrições; a confirmação informa que a remoção também limpa referências nos carrinhos e guardados. Produtos bloqueados continuam sujeitos à administração.

## Escrita e isolamento

`kg_save_catalogue_product` recebe identificador do pedido, loja, produto, versão esperada e documento. O wrapper é invoker; a implementação em `kg_private` valida sessão, atribuição, aprovação, categoria, preços, variantes e ficheiros existentes. A gravação de produto, variantes, galeria e pedido é atómica. Um contexto privado limitado à transacção permite as alterações pelos triggers sem alargar as permissões directas. O mesmo identificador e documento permite confirmar respostas perdidas; reutilizá-lo com outros dados é recusado. Uma versão antiga recebe `40001`.

Ficheiros são enviados pela API Storage, sem upsert, antes de gravar referências. Não existe escrita directa nos metadados Storage. Uploads concluídos podem anteceder uma falha da gravação e ficar temporariamente sem referência; não há neste lançamento um processo automático de recolha de ficheiros órfãos. O formulário mantém os caminhos para repetir a gravação.

`kg_save_store_settings` permite identidade, contactos, localização, fotografias de perfil e de capa independentes e horário. A imagem enviada é assinada e verificada antes de a referência ser guardada; a capa é opcional e pode ser alterada ou removida sem afectar o perfil. Não permite aprovação, classificação de teste, criador ou permissões. A publicação da montra e a recepção de pedidos são estados distintos. Uma pausa mantém a montra pública. Quando há horário semanal, a recepção segue os períodos desse horário em hora de Moçambique. A loja escolhe entre as 21 categorias principais oficiais; a mesma lista curta é usada ao criar produtos. Não existem listas de tipos de produto nem categorias criadas pelo lojista.

## Indicadores

O Resumo apresenta o estado dos pedidos e as pendências accionáveis do catálogo. Actividade reúne visitas à loja e cliques no WhatsApp para 7, 30 ou 90 dias. As métricas contam eventos registados. O gráfico é acompanhado por uma tabela de valores diários.

## Verificação

- `npm run test:frontend`: validação de preços, pesquisa e conta.
- `npm test`: compila todas as migrações em PostgreSQL/PGlite e verifica isolamento, permissões, escrita atómica, rascunhos, retry, concorrência, promoções, galeria e variantes. Metadados Storage de teste existem apenas no banco local descartável.
- `tests/build-merchant-fixture.mjs`: ambiente de navegador isolado, com sessão e rede simuladas; inclui iframe de 390 px para testar media queries reais. As páginas QA nunca entram no pacote publicado.
- A migração `merchant_catalogue_editor` deve estar aplicada no projecto Supabase antes da publicação da interface. Um teste local não confirma a aplicação dessa migração no serviço hospedado.

Limites desta entrega: colaboradores adicionais ficam para uma fase posterior. Conflitos são detectados ao guardar, sem edição colaborativa em tempo real. Dados ainda não enviados mantêm-se no formulário enquanto a página permanece aberta; não são guardados automaticamente no dispositivo. O lojista pode arquivar, repor como rascunho ou apagar definitivamente um produto permitido pelo menu de opções, com confirmação.

## Compatibilidade da publicação seguinte

A revisão de compra separa a disponibilidade do editor avançado da publicação da interface do comprador. `merchant.js` detecta o contrato e carrega o módulo avançado apenas quando a coluna de versão existe; caso contrário mantém as ferramentas anteriores e o respectivo formulário. As consultas públicas retiram campos da migração ainda pendente ao usar o contrato anterior. Isto permite publicar produto e carrinhos sem declarar a migração aplicada.
