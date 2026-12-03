import {writeFileSync} from 'node:fs';

writeFileSync('dist/merchant-layout-qa.html', String.raw`<!doctype html>
<meta charset="utf-8">
<title>Kamby · Revisão do catálogo</title>
<style>body{margin:18px;background:#ddd;font:13px system-ui}button{padding:10px}main{display:flex;gap:18px;align-items:start}iframe{width:390px;height:844px;border:0;flex:none}pre{max-width:650px;white-space:pre-wrap}</style>
<button id="run">Verificar catálogo</button>
<main><iframe title="Catálogo móvel" src="/merchant-qa.html?fixture=category-picker#lojista/s1"></iframe><pre>Pronto</pre></main>
<script type="module">
const frame=document.querySelector('iframe'),out=document.querySelector('pre');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const doc=()=>frame.contentDocument, find=selector=>doc()?.querySelector(selector);
const report=[];
async function until(predicate){
  const start=Date.now();
  while(!predicate()){
    if(Date.now()-start>15000)throw Error('Tempo excedido');
    await pause(50);
  }
}
function check(ok,label){
  report.push((ok?'PASSOU ':'FALHOU ')+label);
  out.textContent=report.join('\n');
  if(!ok)throw Error(label);
}
const click=selector=>find(selector).click();
const fill=(selector,value)=>{
  const field=find(selector);
  field.value=value;
  field.dispatchEvent(new Event('input',{bubbles:true}));
};
document.querySelector('#run').onclick=async()=>{
  report.length=0;
  try{
    await until(()=>find('#kpiProductsCount')?.textContent==='2');
    check(doc().querySelectorAll('.merchant-own-nav button').length===4,'quatro destinos próprios do lojista');
    for(const width of [390,1040]){
      frame.style.width=width+'px';
      for(const [tab,label] of [['resumo','Resumo'],['actividade','Atividade'],['loja','Loja'],['produtos','Produtos']]){
        click('[data-destination="'+tab+'"]');
        const panel=find('[data-mw="'+tab+'"]');
        await until(()=>!panel.hidden);
        const workspace=find('#viewMerchant .merchant-workspace').getBoundingClientRect();
        const content=find('#viewMerchant .mw-content').getBoundingClientRect();
        check(Math.abs(content.top-workspace.top)<1,label+' começa no topo da área útil a '+width+' px');
      }
    }
    const workspaceView=find('#viewMerchant');
    const workspaceStyle=doc().defaultView.getComputedStyle(workspaceView);
    const previousScroll=workspaceView.scrollTop;
    workspaceView.scrollTop=workspaceView.scrollHeight;
    check(workspaceStyle.scrollbarWidth==='none'&&workspaceStyle.overflowY==='auto'&&
      (workspaceView.scrollHeight<=workspaceView.clientHeight||workspaceView.scrollTop>previousScroll),
      'workspace continua rolável sem apresentar uma barra de rolagem visível');
    workspaceView.scrollTop=previousScroll;
    const createAction=find('#btnOpenNewProductModal');
    const filterAction=find('#merchantFilterButton');
    check(createAction.getAttribute('aria-label')==='Novo produto'&&createAction.textContent.trim()==='Novo produto'&&
      doc().defaultView.getComputedStyle(createAction).position==='fixed',
      'criação de produto flutua no catálogo com nome acessível');
    check(filterAction.getAttribute('aria-label')==='Filtros do catálogo'&&filterAction.textContent.trim()==='Filtros',
      'filtros reutilizam o padrão da loja pública com um rótulo claro');
    click('[data-destination="loja"]');
    check(Boolean(find('#merchantStoreLogo .mw-profile-placeholder svg'))&&!find('#merchantStoreLogo img:not([hidden])'),
      'perfil da loja usa o símbolo de loja quando não tem fotografia');
    click('#merchantManageCategories');
    await until(()=>find('#merchantCategoryEditor')?.open&&find('#merchantCategoryOptions .mw-category-toggle'));
    const categoryToggles=[...doc().querySelectorAll('#merchantCategoryOptions .mw-category-toggle')];
    check(categoryToggles.length===2&&!find('#merchantCategorySearch')&&
      [...doc().querySelectorAll('#merchantCategoryOptions .mw-category-name')].map(node=>node.textContent).join('|')==='Casa e jardim|Alimentação e bebidas',
      'loja mostra uma lista curta e directa de categorias principais');
    const categoryToggle=categoryToggles[0];
    check(categoryToggle.getAttribute('role')==='switch'&&categoryToggle.getAttribute('aria-label')==='Vender Casa e jardim nesta loja','categoria usa interruptor acessível com âmbito da loja');
    const initialActive=categoryToggle.getAttribute('aria-checked')==='true';
    const categoryId=categoryToggle.dataset.categoryId;
    const selectedCategoryToggle=()=>[...doc().querySelectorAll('#merchantCategoryOptions .mw-category-toggle')].find(toggle=>toggle.dataset.categoryId===categoryId);
    const initialSelection=find('#merchantCategorySelectionStatus').textContent;
    selectedCategoryToggle().click();
    check(selectedCategoryToggle().getAttribute('aria-checked')===String(!initialActive),'interruptor alterna a categoria nesta loja');
    check(find('#merchantCategorySelectionStatus').textContent!==initialSelection,'contador acompanha a seleção antes de guardar');
    selectedCategoryToggle().click();
    check(selectedCategoryToggle().getAttribute('aria-checked')===String(initialActive),'reverter a categoria repõe o estado do interruptor');
    check(find('#merchantCategorySelectionStatus').textContent===initialSelection,'reverter o botão repõe a seleção original');
    selectedCategoryToggle().click();
    const otherCategoryId=categoryToggles[1].dataset.categoryId;
    const otherCategoryToggle=()=>[...doc().querySelectorAll('#merchantCategoryOptions .mw-category-toggle')].find(toggle=>toggle.dataset.categoryId===otherCategoryId);
    otherCategoryToggle().click();
    click('#merchantSaveCategories');
    await until(()=>!find('#merchantCategoryEditor').open&&doc().documentElement.dataset.qaCategorySave);
    const savedCategories=JSON.parse(doc().documentElement.dataset.qaCategorySave);
    const initialCount=Number(initialSelection.match(/\d+/)?.[0]||0);
    check(savedCategories.p_store_id==='s1'&&savedCategories.p_expected_categories.length===initialCount&&savedCategories.p_categories.length===initialCount&&savedCategories.p_categories.includes(otherCategoryId),'guardar envia a selecção alterada para a loja sem remover a última categoria');
    frame.style.width='390px';
    click('[data-destination="resumo"]');
    click('#merchantSummaryPublished');
    await until(()=>doc()?.querySelectorAll('.mw-product-row').length===2);
    check(find('#merchantProductsList').classList.contains('products-grid'),'catálogo do lojista reutiliza a grelha da loja pública');
    await until(()=>find('#merchantProductsList .mw-product-row .product-img-wrap'));
    const card=find('#merchantProductsList .mw-product-row');
    check(card.classList.contains('product-card')&&card.querySelector('.product-img-wrap')&&card.querySelector('.product-card-title'),'artigos do lojista reutilizam a estrutura visual de produto público');
    await until(()=>card.querySelector('.product-img-wrap img:not([hidden])'));
    check(!card.querySelector('.product-img-placeholder'),'fotografia carregada substitui o ícone de exemplo');
    check(doc().defaultView.getComputedStyle(find('#merchantProductsList')).gridTemplateColumns.split(' ').length===2,'grelha do catálogo mantém duas colunas no telemóvel');
    check(find('#floatingNavbar').classList.contains('is-hidden'),'painel recolhe a navegação do comprador');
    click('#merchantFilterButton');
    check(!find('.mw-filter-dialog select[name="available"]'),'catálogo sem filtro de stock');
    click('.mw-filter-extra > summary');
    fill('.mw-filter-dialog [name="min"]','200');
    fill('.mw-filter-dialog [name="max"]','100');
    find('.mw-filter-dialog[open] form').requestSubmit();
    const maxPrice=find('.mw-filter-dialog [name="max"]');
    check(maxPrice.getAttribute('aria-invalid')==='true'&&doc().activeElement===maxPrice,'intervalo inválido leva ao campo a corrigir');
    click('.mw-filter-dialog[open] header button');
    click('#merchantFilterButton');
    check(find('#merchantFilterPriceError').hidden&&maxPrice.value==='','reabertura limpa a validação e restaura os filtros aplicados');
    click('.mw-filter-dialog[open] header button');

    let productOptions;
    await until(()=>productOptions=find('[data-product-id="p1"] .mw-product-actions > button'));
    frame.style.width='375px';
    productOptions.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));
    const menu=find('[data-product-id="p1"] .mw-context-menu');
    check(menu&&!menu.contains(doc().activeElement),'toque abre o menu sem mover o foco para a primeira opção');
    const menuRect=menu.getBoundingClientRect();
    const actionRect=productOptions.getBoundingClientRect();
    const workspaceRect=find('#viewMerchant').getBoundingClientRect();
    const navRect=find('#floatingNavbar').getBoundingClientRect();
    const safeBottom=navRect.top>actionRect.bottom?Math.min(workspaceRect.bottom,navRect.top):workspaceRect.bottom;
    check(menuRect.left>=15&&menuRect.right<=doc().documentElement.clientWidth-15,
      'menu fica totalmente dentro do viewport a 375 px');
    check(menuRect.top>=workspaceRect.top&&menuRect.bottom<=safeBottom+1,
      'menu não fica cortado verticalmente no telemóvel');
    const targetStyle=doc().defaultView.getComputedStyle(productOptions);
    check(parseFloat(targetStyle.minWidth)>=44&&parseFloat(targetStyle.minHeight)>=44,
      'ação do artigo mantém alvo tátil mínimo de 44 px');
    const editPrice=Array.from(menu.querySelectorAll('button')).find(button=>button.textContent==='Editar preço');
    editPrice.click();
    const editor=find('#modalNewProduct');
    check(editor.open&&find('#modalNewProdTitle').textContent.includes('Preço'),'Editar preço abre o editor rápido');
    check(!find('.editor-stock-fields'),'editor rápido sem campos de stock');
    check(frame.contentWindow.getComputedStyle(editor).animationName==='none','editor abre sem deslocamento');
    Object.defineProperty(doc().defaultView.navigator,'onLine',{configurable:true,value:false});
    try{
      click('#btnSubmitNewProduct');
      const offline=find('.editor-footer #newProductError');
      check(!offline.hidden&&offline.textContent.includes('Sem ligação')&&!doc().documentElement.dataset.qaProduct,'falha sem ligação aparece no rodapé antes de enviar');
    }finally{
      delete doc().defaultView.navigator.onLine;
    }
    const promotion='#editorPrices input[role="switch"]';
    check(!find(promotion).checked&&find('.editor-promo-fields').hidden,'preço abre com configuração da promoção recolhida');
    check(find(promotion).offsetWidth===42&&find(promotion).offsetHeight===24,'interruptor mantém 42 × 24 px');
    check(find('.editor-navigation.pdp-top-bar')&&find('.editor-footer.pdp-sticky-bar'),'editor usa o cabeçalho e o rodapé partilhados');
    click(promotion);
    check(!find('.editor-promo-fields').hidden,'interruptor revela preço promocional');
    click('.editor-schedule-trigger');
    check(find('.editor-schedule-sheet').open,'calendário abre numa folha própria');
    const start=new Date(Date.now()+2*86400000).toISOString().slice(0,10);
    const end=new Date(Date.now()+3*86400000).toISOString().slice(0,10);
    fill('[data-product-value="promoPrice"]','100,25');
    fill('[data-product-value="promotionStartDate"]',start);
    fill('[data-product-value="promotionEndDate"]',end);
    click('.editor-schedule-sheet[open] footer button');

    for(const theme of ['light','dark']){
      doc().documentElement.dataset.theme=theme;
      for(const width of [320,390,1040]){
        frame.style.width=width+'px';
        await pause(120);
        check(editor.scrollWidth<=editor.clientWidth,'editor sem transbordo, '+theme+', '+width+' px');
      }
    }
    frame.style.width='390px';
    click('#btnSubmitNewProduct');
    check(find('.editor-footer #newProductProgress').textContent==='A guardar alterações…','edição de produto publicado mostra gravação no rodapé');
    await until(()=>!editor.open&&doc().documentElement.dataset.qaProduct);
    const saved=JSON.parse(doc().documentElement.dataset.qaProduct);
    check(saved.price_minor===10025&&saved.previous_price_minor===12500,'promoção enviada com os dois preços em cêntimos');
    check(saved.promotion_starts_at?.endsWith('22:00:00.000Z')&&saved.promotion_ends_at?.endsWith('22:00:00.000Z'),'intervalo por dias convertido da hora de Moçambique');
    await until(()=>find('[data-product-id="p1"] .mw-product-price')?.textContent.includes('125'));
    check(true,'catálogo conserva o preço normal antes do início');
    await until(()=>doc().activeElement===find('[data-product-id="p1"] .mw-product-actions > button'));
    check(!find('[data-product-id="p1"]').hidden,'foco regressa ao produto que continua no filtro');

    click('[aria-controls="merchantSearchPanel"]');
    fill('#merchantSearch','Arroz');
    await until(()=>doc().querySelectorAll('.mw-product-row').length===1);
    check(find('.mw-product-name').textContent==='Arroz','pesquisa actua apenas no catálogo atribuído');
    const searchField=find('#merchantSearch');
    searchField.dispatchEvent(new (doc().defaultView.KeyboardEvent)('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    check(find('#merchantSearchPanel').hidden&&searchField.value==='Arroz'&&find('#merchantSearchQuery').textContent==='Arroz','Esc recolhe a pesquisa e mantém o termo à vista');
    check(find('.mw-product-state').textContent==='Publicado','loja pública identifica produto publicado');
    frame.style.width='1040px';
    await pause(120);
    const distance=find('.mw-product-row').getBoundingClientRect().top-find('#viewMerchant > header').getBoundingClientRect().bottom;
    const summaryHeight=find('#merchantSearchSummary').getBoundingClientRect().height;
    check(distance>=summaryHeight&&distance-summaryHeight<120,'resultado único começa perto dos controlos no computador');
    frame.style.width='390px';
    click('.mw-product-entry');
    await until(()=>editor.open&&!find('#editorCategoryTrigger').disabled);
    click('#editorCategoryTrigger');
    const categoryPicker=find('#editorCategoryPicker');
    await until(()=>categoryPicker.open);
    const pickerRect=categoryPicker.getBoundingClientRect();
    check(pickerRect.left>=0&&pickerRect.right<=doc().documentElement.clientWidth&&
      pickerRect.top>=0&&pickerRect.bottom<=doc().defaultView.innerHeight+1,
      'selector próprio de categorias respeita os limites do ecrã móvel');
    fill('#editorCategorySearch','alimentacao');
    await until(()=>find('.editor-category-option'));
    check(doc().querySelectorAll('.editor-category-option').length===1&&
      find('.editor-category-option').textContent==='Alimentação e bebidas',
      'pesquisa do selector ignora acentos e filtra as categorias da loja');
    const chosenCategory=find('.editor-category-option');
    chosenCategory.click();
    check(find('#selectNewProdCat').value===chosenCategory.dataset.categoryId&&
      find('#editorCategoryValue').textContent==='Alimentação e bebidas',
      'seleccionar categoria actualiza o campo usado pelo editor');
    click('#btnCloseNewProductModal');
    await until(()=>find('.editor-exit-dialog[open]'));
    click('.editor-exit-dialog button:last-child');
    await until(()=>!editor.open);
    click('.mw-product-entry');
    await until(()=>editor.open&&!find('#editorCategoryTrigger').disabled);
    check(find('#editorEnableVariants').checked&&doc().querySelectorAll('#editorVariants .editor-variant').length===3,'variantes existentes continuam ativas com os respectivos preços');
    check(!find('.editor-stock-fields'),'edição completa também omite stock');
    click('#btnCloseNewProductModal');
    click('#merchantClearSearch');
    await until(()=>doc().querySelectorAll('.mw-product-row').length===2);
    check(searchField.value===''&&find('#merchantSearchSummary').hidden,'Limpar pesquisa repõe a lista explicitamente');
    click('[data-destination="actividade"]');
    await until(()=>find('.mw-activity-svg'));
    check(doc().querySelectorAll('.mw-series').length===2,'gráfico inclui visitas e cliques');
    click('[data-destination="loja"]');
    check(find('#merchantStoreForm').elements.name.value==='Moheim Studio','perfil da loja conserva o formulário próprio');
    check(doc().querySelectorAll('.mw-hours').length===7,'formulário mantém horário semanal');
    frame.src='/merchant-qa.html?qa=draft-ready#lojista/s1';
    await until(()=>doc()?.location.search==='?qa=draft-ready'&&find('#kpiProductsCount')?.textContent==='2');
    const publication=find('#merchantSummaryPublished');
    check(publication.textContent.includes('Produtos não visíveis devido à loja'),'resumo distingue produtos de loja em preparação');
    publication.click();
    let productState;
    await until(()=>productState=find('.mw-product-state'));
    check(productState.textContent==='Não visível aos clientes','catálogo mostra a visibilidade efectiva');
    check(find('#merchantAppliedFilters').textContent==='Não visíveis devido à loja','filtro mantém o estado de visibilidade');
    out.textContent+='\nCONCLUÍDO: '+report.length+' verificações.';
  }catch(error){out.textContent+='\nERRO: '+error.message;}
};
</script>
`);
