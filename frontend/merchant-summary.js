import {pilotMetricsEnabled} from './analytics.js';
import {platform} from './platform.js';
import {el,icon} from './merchant-ui.js';
import {showSkeleton} from './loading.js';

export const summaryMarkup=`
  <p id="merchantSummaryStatus" class="mw-summary-status" role="status" hidden></p>
  <section class="mw-summary-activity" aria-labelledby="merchantSummaryActivityTitle">
    <div class="mw-summary-section-heading">
      <h3 id="merchantSummaryActivityTitle">Atividade</h3>
      <span>Últimos 7 dias</span>
    </div>
    <dl id="merchantSummaryActivityValues" class="mw-summary-activity-values" aria-busy="true">
      <div><dt>Visitas à loja</dt><dd id="merchantSummaryViews">—</dd></div>
      <div><dt>Cliques no WhatsApp</dt><dd id="merchantSummaryContacts">—</dd></div>
    </dl>
    <p class="mw-summary-note">Os indicadores de utilização estarão disponíveis numa fase posterior.</p>
    <p id="merchantSummaryActivityError" class="mw-summary-error" role="status" hidden></p>
    <button type="button" id="merchantSummaryActivityRetry" class="mw-summary-retry" hidden>Tentar novamente</button>
  </section>
  <section class="mw-summary-catalogue" aria-labelledby="merchantSummaryCatalogueTitle">
    <h3 id="merchantSummaryCatalogueTitle">Catálogo</h3>
    <button type="button" id="merchantSummaryPublished" class="mw-summary-task mw-summary-bucket">
      ${icon('products')}<span class="mw-summary-task-label">Produtos publicados</span>
      <strong class="mw-summary-task-count" id="kpiProductsCount">—</strong>
      <span class="mw-summary-chevron">${icon('next')}</span>
    </button>
    <section id="merchantSummaryTasks" class="mw-summary-tasks" aria-labelledby="merchantSummaryTasksTitle" hidden>
      <h3 id="merchantSummaryTasksTitle">Pendências</h3>
      <div id="merchantSummaryTaskList"></div>
    </section>
  </section>
  <section id="merchantPreparation" class="mw-preparation" hidden></section>
  <div id="merchantSummaryEmpty" class="mw-summary-empty" hidden>
    <p>Ainda não há produtos no catálogo.</p>
  </div>`;

export function setupMerchantSummary({root,state,onProducts,onStore,onPublish}) {
  const $=id=>root.querySelector('#'+id);
  const tasks=$('merchantSummaryTaskList');
  const taskSection=$('merchantSummaryTasks');
  const empty=$('merchantSummaryEmpty');
  const catalogue=$('merchantSummaryPublished').parentElement;
  const count=$('kpiProductsCount');
  let generation=0;
  let activityGeneration=0;
  $('merchantSummaryPublished').onclick=()=>onProducts('published');
  $('merchantSummaryActivityRetry').onclick=()=>void loadActivity();

  function syncStatus(){
    const store=state.store;
    if(!store)return;
    const labels={draft:'Loja em preparação',pending:'Loja em preparação',suspended:'Loja suspensa',rejected:'Loja não aprovada'};
    const status=$('merchantSummaryStatus');
    status.hidden=store.status==='approved';
    status.textContent=status.hidden?'':(labels[store.status]||'Loja indisponível');
    if(status.hidden)status.removeAttribute('data-state');
    else status.dataset.state='restricted';
    $('merchantSummaryPublished').querySelector('.mw-summary-task-label').textContent=store.status==='approved'
      ? 'Produtos publicados'
      : 'Produtos não visíveis devido à loja';
    const preparation=$('merchantPreparation');
    preparation.replaceChildren();
    preparation.hidden=!['draft','pending'].includes(store.status);
    if(!preparation.hidden){
      preparation.append(el('h3','','Preparar a loja'));
      preparation.append(task('Completar o perfil','Descrição, fotografias e horários','edit',onStore));
      preparation.append(task('Preparar o catálogo','Podes guardar produtos em rascunho','products',()=>onProducts('draft')));
      const button=el('button','mw-primary','Publicar loja');
      button.type='button';
      button.onclick=()=>void onPublish(button);
      preparation.append(button);
    }
  }

  async function loadActivity(){
    const store=state.store;
    if(!store)return;
    const id=store.id;
    const request=++activityGeneration;
    const current=()=>request===activityGeneration&&id===state.store?.id;
    const values=$('merchantSummaryActivityValues');
    const error=$('merchantSummaryActivityError');
    const retry=$('merchantSummaryActivityRetry');
    values.setAttribute('aria-busy','true');
    error.hidden=true;
    retry.hidden=true;
    $('merchantSummaryViews').textContent='—';
    $('merchantSummaryContacts').textContent='—';
    if(!pilotMetricsEnabled){
      values.setAttribute('aria-busy','false');
      error.textContent='Medição indisponível nesta fase piloto.';
      error.hidden=false;
      return;
    }
    try{
      const {data,error:failure}=await platform.rpc('kg_merchant_activity_period',{p_store_id:id,p_days:7});
      if(!current())return;
      const days=data?.days;
      if(failure||!Array.isArray(days)||days.length!==7||!days.every(day=>
        /^\d{4}-\d{2}-\d{2}$/.test(day.day)&&Number.isInteger(day.views)&&Number.isInteger(day.contacts))){
        throw new Error('Invalid activity response');
      }
      $('merchantSummaryViews').textContent=days.reduce((sum,day)=>sum+day.views,0).toLocaleString('pt-MZ');
      $('merchantSummaryContacts').textContent=days.reduce((sum,day)=>sum+day.contacts,0).toLocaleString('pt-MZ');
    }catch{
      if(!current())return;
      error.textContent='Não foi possível carregar a atividade.';
      error.hidden=false;
      retry.hidden=false;
    }finally{
      if(current())values.setAttribute('aria-busy','false');
    }
  }

  function task(title,detail,glyph,action){
    const button=el('button','mw-summary-task');
    button.type='button';
    button.innerHTML=icon(glyph);
    const copy=el('span','mw-task-copy');
    copy.append(el('strong','',title),el('small','mw-muted',detail));
    const arrow=el('span','mw-summary-chevron');
    arrow.innerHTML=icon('next');
    arrow.setAttribute('aria-hidden','true');
    button.append(copy,arrow);
    button.onclick=action;
    return button;
  }

  async function load(){
    if(!state.store)return;
    const id=state.store.id;
    const request=++generation;
    syncStatus();
    void loadActivity();
    root.setAttribute('aria-busy','true');
    catalogue.hidden=false;
    empty.hidden=true;
    count.textContent='—';
    $('merchantSummaryPublished').disabled=true;
    taskSection.hidden=false;
    showSkeleton(tasks,'rows',2);
    const products=()=>platform.from('kg_products').select('id',{count:'exact',head:true}).eq('store_id',id);
    try{
      const results=await Promise.allSettled([
        products().eq('status','draft').eq('moderation_status','allowed'),
        products().eq('moderation_status','blocked').neq('status','archived'),
        products().eq('status','published').eq('moderation_status','allowed')
      ]);
      if(request!==generation||id!==state.store?.id)return;
      const [drafts,blocked,published]=results.map(result=>
        result.status==='fulfilled'?result.value:{error:result.reason});
      if(Number.isInteger(published.count)){
        count.textContent=published.count.toLocaleString('pt-MZ');
        $('merchantSummaryPublished').disabled=!published.count;
      }
      if(![drafts,blocked,published].every(result=>Number.isInteger(result.count)))throw Error();
      const noProducts=published.count===0&&drafts.count===0&&blocked.count===0;
      const approved=state.store.status==='approved';
      empty.hidden=!noProducts||!approved;
      catalogue.hidden=noProducts;
      if(noProducts){taskSection.hidden=true;return;}

      tasks.replaceChildren();
      for(const [result,filter,label,glyph] of [
        [drafts,'draft','Rascunhos','edit'],
        [blocked,'blocked','Produtos com restrições','warning']
      ]){
        if(!result.count)continue;
        const row=el('button','mw-summary-task mw-summary-bucket');
        row.type='button';
        row.dataset.summaryFilter=filter;
        row.innerHTML=icon(glyph);
        const count=el('strong','mw-summary-task-count',result.count.toLocaleString('pt-MZ'));
        const arrow=el('span','mw-summary-chevron');
        arrow.innerHTML=icon('next');
        row.append(el('span','mw-summary-task-label',label),count,arrow);
        row.onclick=()=>onProducts(filter);
        tasks.append(row);
      }
      taskSection.hidden=!tasks.childElementCount;
    }catch{
      if(request!==generation||id!==state.store?.id)return;
      const retry=el('button','mw-text','Tentar novamente');
      retry.type='button';
      retry.onclick=load;
      tasks.replaceChildren(el('p','mw-muted','Não foi possível carregar as pendências.'),retry);
      taskSection.hidden=false;
    }finally{
      if(request===generation)root.setAttribute('aria-busy','false');
    }
  }

  function reset(){
    generation++;
    activityGeneration++;
    tasks.replaceChildren();
    taskSection.hidden=true;
    root.setAttribute('aria-busy','false');
    empty.hidden=true;
    catalogue.hidden=false;
    count.textContent='—';
    $('merchantSummaryStatus').textContent='';
    $('merchantSummaryActivityError').hidden=true;
    $('merchantSummaryActivityRetry').hidden=true;
    $('merchantSummaryViews').textContent='—';
    $('merchantSummaryContacts').textContent='—';
    $('merchantSummaryActivityValues').setAttribute('aria-busy','false');
  }
  return {load,reset,syncStatus};
}
