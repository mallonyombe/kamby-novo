import {writeFileSync} from 'node:fs';

writeFileSync('dist/merchant-summary-qa.html', String.raw`<!doctype html>
<meta charset="utf-8">
<title>Kamby · Estados do Resumo</title>
<style>body{margin:18px;background:#ddd;font:13px system-ui}button{padding:10px}main{display:flex;gap:18px;align-items:start}iframe{width:390px;height:844px;border:0;flex:none}pre{max-width:650px;white-space:pre-wrap}</style>
<button id="run">Verificar Resumo</button>
<main><iframe title="Resumo móvel" src="/merchant-qa.html#lojista/s1"></iframe><pre>Pronto</pre></main>
<script type="module">
const frame=document.querySelector('iframe'),out=document.querySelector('pre');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const doc=()=>frame.contentDocument, find=selector=>doc()?.querySelector(selector);
const report=[];
async function until(predicate,label='estado esperado'){
  const start=Date.now();
  while(!predicate()){
    if(Date.now()-start>15000)throw Error('Tempo excedido: '+label+' · '+(find('#merchantHeaderTitle')?.textContent||'')+' · '+(find('#merchantAppliedFilters')?.textContent||'')+' · '+(find('#merchantCatalogCount')?.textContent||''));
    await pause(50);
  }
}
function check(ok,label){
  report.push((ok?'PASSOU ':'FALHOU ')+label);
  out.textContent=report.join('\n');
  if(!ok)throw Error(label);
}
function open(mode=''){
  return new Promise(resolve=>{
    frame.addEventListener('load',resolve,{once:true});
    frame.src='/merchant-qa.html?rev='+Date.now()+(mode?'&qa='+mode:'')+'#lojista/s1';
  });
}
const finished=()=>find('.mw-summary')?.getAttribute('aria-busy')==='false';
const click=selector=>find(selector).click();
document.querySelector('#run').onclick=async()=>{
  report.length=0;
  try{
    await open();
    await until(()=>finished()&&find('#kpiProductsCount')?.textContent==='2');
    check(!find('.mw-summary-actions')&&!find('#merchantSummaryActivityLink'),'Resumo não repete ações já disponíveis na navegação');
    check(!find('#merchantOpenState')&&find('#merchantSummaryStatus')?.hidden,'Estado de pedidos não aparece no perfil ou resumo');
    click('[data-destination="loja"]');
    await until(()=>!find('[data-mw="loja"]').hidden,'abrir perfil da loja');
    const storeToggle=find('#btnToggleStoreStatus');
    check(!find('#merchantOpenState')&&Boolean(storeToggle&&!storeToggle.hidden),'Perfil omite o estado textual e mantém o controlo de pedidos');
    click('[data-destination="resumo"]');
    await until(()=>!find('[data-mw="resumo"]').hidden,'voltar ao Resumo');
    check(Boolean(find('#merchantSummaryViews')&&find('#merchantSummaryContacts')&&find('#merchantSummaryPublished')),'Resumo conserva o catálogo e as métricas de atividade');
    check(!find('#kpiUnavailable')&&!find('[data-summary-filter="out"]'),'resumo sem indicadores de stock');
    check(find('#merchantSummaryTasks').hidden,'secção de pendências oculta quando não há itens');
    check(!find('.mw-summary #btnToggleStoreStatus'),'controlo de pedidos fica no separador Loja');
    for(const theme of ['light','dark']){
      doc().documentElement.dataset.theme=theme;
      for(const width of [320,390,1040]){
        frame.style.width=width+'px';
        await pause(100);
        check(doc().documentElement.scrollWidth<=doc().documentElement.clientWidth,'sem transbordo, '+theme+', '+width+' px');
      }
    }
    frame.style.width='390px';
    await until(()=>find('#merchantSummaryActivityValues')?.getAttribute('aria-busy')==='false');
    check(find('#merchantSummaryViews').textContent==='14'&&find('#merchantSummaryContacts').textContent==='7','Resumo apresenta interações dos últimos 7 dias');
    await open('activity-error');
    await until(()=>finished()&&!find('#merchantSummaryActivityError')?.hidden,'erro das métricas da loja');
    check(!find('#merchantSummaryActivityRetry').hidden,'atividade da loja mantém tentativa junto do erro');
    click('#merchantSummaryActivityRetry');
    await until(()=>!find('#merchantSummaryActivityError').hidden&&!find('#merchantSummaryActivityRetry').hidden,'tentar novamente a atividade');
    check(doc().querySelectorAll('#merchantSummaryActivityRetry').length===1,'nova tentativa da atividade não cria controlos duplicados');
    await open();
    await until(()=>finished()&&find('#kpiProductsCount')?.textContent==='2','restaurar o Resumo');
    click('[data-destination="actividade"]');
    await until(()=>!find('[data-mw="actividade"]').hidden&&doc().querySelectorAll('#merchantProductPerformanceList button').length===2,'abrir desempenho por produto');
    const firstProduct=find('#merchantProductPerformanceList button');
    firstProduct.click();
    await until(()=>!find('#merchantProductPerformanceDetail').hidden&&find('#merchantProductPerformanceDetail').getAttribute('aria-busy')==='false','carregar detalhe do produto');
    check(find('#merchantProductPerformanceDetail .mw-product-performance-stats dd')?.textContent==='3','detalhe apresenta visualizações do produto');
    click('#merchantActivityPeriodTrigger');
    await until(()=>find('#merchantActivityPeriodTrigger')?.getAttribute('aria-expanded')==='true'&&!find('#merchantActivityOptions').hidden,'abrir opções do período');
    click('#merchantActivityOptions [data-activity-period="30"]');
    await until(()=>find('#merchantProductPerformancePeriod')?.textContent==='Últimos 30 dias'&&doc().querySelectorAll('#merchantProductPerformanceList button').length===2,'alterar período do desempenho');
    check(find('#merchantActivityPeriodTrigger').textContent.trim()==='30 dias'&&find('#merchantActivityPeriodTrigger').getAttribute('aria-expanded')==='false'&&find('#merchantActivityOptions').hidden,'período selecionado é indicado e as opções fecham');
    click('#merchantProductPerformanceList button');
    await until(()=>!find('#merchantProductPerformanceDetail').hidden&&find('#merchantProductPerformanceDetail').getAttribute('aria-busy')==='false','carregar detalhe no período selecionado');
    check(Boolean(find('#merchantProductPerformanceDetail .mw-activity-plot')),'detalhe inclui gráfico do produto');
    check(find('#merchantProductPerformanceDetail .mw-activity-svg')?.getAttribute('aria-label').includes('Visualizações do produto'),'gráfico identifica dados do produto');
    click('[data-destination="resumo"]');
    await until(()=>!find('[data-mw="resumo"]').hidden,'voltar ao Resumo');
    await open('product-activity-error');
    await until(()=>finished()&&find('#kpiProductsCount')?.textContent==='2','preparar erro isolado do detalhe');
    click('[data-destination="actividade"]');
    await until(()=>doc().querySelectorAll('#merchantProductPerformanceList button').length===2,'abrir lista de produtos com atividade');
    click('#merchantProductPerformanceList button');
    await until(()=>find('#merchantProductPerformanceDetail button')?.textContent==='Tentar novamente','mostrar erro do detalhe');
    check(find('#merchantProductPerformanceDetail').textContent.includes('Não foi possível carregar o desempenho deste produto.'),'erro do detalhe é apresentado');
    click('#merchantProductPerformanceDetail button');
    await until(()=>find('#merchantProductPerformanceDetail button')?.textContent==='Tentar novamente','repetir carregamento do detalhe');
    check(!find('#merchantProductPerformanceDetail').hidden,'nova tentativa mantém o detalhe aberto');
    await open('activity-empty');
    await until(()=>finished()&&find('#kpiProductsCount')?.textContent==='2','preparar período sem atividade');
    click('[data-destination="actividade"]');
    await until(()=>doc().querySelectorAll('#merchantProductPerformanceList button').length===2,'abrir produtos sem interações');
    click('#merchantProductPerformanceList button');
    await until(()=>find('#merchantProductPerformanceDetail').textContent.includes('Sem visualizações ou cliques neste período.'),'mostrar ausência de interações');
    check(!find('#merchantProductPerformanceDetail .mw-activity-plot'),'período sem atividade não desenha gráfico vazio');
    click('[data-destination="resumo"]');
    await until(()=>!find('[data-mw="resumo"]').hidden,'voltar ao Resumo');
    await until(()=>!find('#merchantSummaryPublished').disabled,'contador habilitado');
    click('#merchantSummaryPublished');
    await until(()=>!find('[data-mw="produtos"]').hidden,'abrir Produtos');
    await until(()=>doc().querySelectorAll('.mw-product-row').length===2,'dois produtos publicados');
    check(find('#merchantAppliedFilters').textContent==='Publicados','contador abre o catálogo filtrado');
    await open('attention');
    await until(()=>finished()&&find('#kpiProductsCount')?.textContent==='1','catálogo com pendências');
    check(!find('#merchantSummaryTasks').hidden&&doc().querySelectorAll('#merchantSummaryTaskList button').length===2,'pendências incluem rascunhos e restrições');
    for(const filter of ['draft','blocked']){
      click('[data-summary-filter="'+filter+'"]');
      await until(()=>!find('[data-mw="produtos"]').hidden&&doc().querySelectorAll('.mw-product-row').length===1,'carregar lista '+filter);
      check(true,'pendência '+filter+' abre somente o artigo correspondente');
      click('[data-destination="resumo"]');
    }
    await open('empty');
    await until(()=>finished()&&find('#kpiProductsCount')?.textContent==='0');
    check(!find('#merchantSummaryEmpty').hidden&&!find('#merchantSummaryEmpty button'),'catálogo vazio mantém estado sem duplicar o caminho de criação');
    click('[data-destination="produtos"]');
    await until(()=>!find('[data-mw="produtos"]').hidden);
    check(find('#btnOpenNewProductModal')?.getAttribute('aria-label')==='Novo produto'&&doc().defaultView.getComputedStyle(find('#btnOpenNewProductModal')).position==='fixed','novo produto tem ação flutuante acessível no catálogo');
    click('#btnOpenNewProductModal');
    await until(()=>find('#modalNewProduct')?.open);
    check(true,'ação flutuante conserva o editor de produto existente');
    await open('summary-error');
    await until(()=>finished()&&find('#merchantSummaryTaskList button')?.textContent==='Tentar novamente');
    check(find('#kpiProductsCount').textContent==='—','erro preserva o estado sem contagens confirmadas');
    click('#merchantSummaryTaskList button');
    await until(()=>finished()&&find('#merchantSummaryTaskList button')?.textContent==='Tentar novamente');
    check(true,'nova tentativa devolve controlo em caso de erro');
    await open('summary-loading');
    await until(()=>find('.mw-summary')?.getAttribute('aria-busy')==='true');
    check(Boolean(find('#merchantSummaryTaskList .app-skeleton')),'carregamento usa esqueleto');
    out.textContent+='\nCONCLUÍDO: '+report.length+' verificações.';
  }catch(error){out.textContent+='\nERRO: '+error.message;}
};
</script>
`);
