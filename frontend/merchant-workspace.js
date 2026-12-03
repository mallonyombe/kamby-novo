import {pilotMetricsEnabled} from './analytics.js';
import {bindSidebar,sidebarToggleIcon} from './panel-sidebar.js';
import {listIcon,bindListSearch,paintFilterIcon} from './list-controls.js';
import {preparePhoto, previewPhoto} from './prepare-photo.js';
import {promotionPriceAt} from './catalogue-promotions.js';
import {canPrepareStore,initials,storeHoursDocument} from './merchant-domain.js';
import {summaryMarkup,setupMerchantSummary} from './merchant-summary.js';
import {setButtonBusy,showSpinner,showSkeleton} from "./loading.js";
import {activityChart} from './merchant-activity-chart.js';
import {resolveStoreArtwork} from './storefront-artwork.js';
import {platform} from './platform.js';
import {el,icon,money,notice,confirmAction,showFeedback,imageUrl,showProductThumbnail} from './merchant-ui.js';
const merchantDestinations = [
  ['resumo', 'summary', 'Resumo'],
  ['produtos', 'products', 'Produtos'],
  ['actividade', 'activity', 'Atividade'],
  ['loja', 'store', 'Loja'],
];

function bucketActivityDays(days,period){
 const bucketSize=period===7?1:period/6;
 const points=[];
 for(let index=0;index<days.length;index+=bucketSize){
  const group=days.slice(index,index+bucketSize);
  points.push({
   day:group[0].day,
   endDay:group.at(-1).day,
   views:group.reduce((sum,day)=>sum+day.views,0),
   contacts:group.reduce((sum,day)=>sum+day.contacts,0)
  });
 }
 return points;
}

export function setupWorkspace({state,composer,onChanged,onStoreChanged,onTerms}){
 const view=document.getElementById('viewMerchant'),body=view.querySelector('.merchant-body');let tab='resumo',generation=0,paging=false,hasMore=false,total=0,offset=0,rows=[],storeDirty=false,storeBusy=false,hoursDirty=false;const filters={q:'',status:'all',category:'',min:'',max:'',sort:'recent'}; const positions={};let storeAssets={logo_path:null,banner_path:null},storeCategoryRows=[],storeCategoryIds=[],categorySelection=new Set(),categorySnapshot=[],categorySaving=false;
 body.className='merchant-workspace';body.innerHTML=`<aside class="mw-sidebar panel-sidebar">
  <div class="panel-sidebar-header">
    <div class="mw-brand panel-sidebar-brand"><span id="merchantSidebarAvatar" aria-hidden="true"></span><strong id="merchantSidebarName"></strong></div>
    <button type="button" class="panel-sidebar-toggle" aria-controls="merchantSidebarNav">${sidebarToggleIcon}</button>
  </div>
  <nav id="merchantSidebarNav" class="merchant-own-nav" aria-label="Navegação do lojista"></nav>
    <a class="mw-return" href="#perfil">${icon('back')}<span class="panel-sidebar-label">Voltar ao perfil</span></a>
  </aside><div class="mw-content"><p class="merchant-feedback" id="merchantFeedback" role="status" aria-live="polite" hidden></p><p class="merchant-feedback" id="merchantOffline" role="status" hidden></p><section data-mw="resumo" class="mw-summary">${summaryMarkup}</section><section data-mw="produtos" hidden><button type="button" id="btnOpenNewProductModal" class="kamby-list-icon" aria-label="Novo produto">${icon('plus')}<span>Novo produto</span></button><div class="mw-search-row kamby-search-panel" id="merchantSearchPanel" hidden><label class="mw-search">${icon('search')}<input id="merchantSearch" type="search" placeholder="Pesquisar no catálogo" aria-label="Pesquisar produtos por nome ou identificador" autocomplete="off"></label></div><button type="button" class="kamby-list-icon mw-filter-action" id="merchantFilterButton" aria-label="Filtros do catálogo">${icon('filter')}<span>Filtros</span></button><div class="mw-search-summary" id="merchantSearchSummary" hidden><span id="merchantSearchQuery"></span><button type="button" class="mw-text" id="merchantClearSearch">Limpar pesquisa</button></div><div class="mw-list-meta"><span id="merchantCatalogCount" role="status"></span><span id="merchantAppliedFilters" class="mw-muted" hidden></span><button type="button" id="merchantClearFilters" class="mw-text" hidden>Limpar filtros</button></div><div id="merchantProductsList" class="products-grid mw-catalog-grid"></div><p id="merchantListSentinel" class="mw-muted" role="status"></p></section><section data-mw="actividade" hidden><div id="merchantActivityPeriod" class="mw-activity-select"><button id="merchantActivityPeriodTrigger" class="mw-activity-trigger" type="button" aria-label="Período de atividade: últimos 7 dias" aria-expanded="false" aria-controls="merchantActivityOptions"><span data-activity-period-value>7 dias</span><span class="mw-activity-chevron" aria-hidden="true"></span></button><div id="merchantActivityOptions" class="mw-activity-options" role="group" aria-label="Período de atividade" hidden><button type="button" data-activity-period="7" aria-pressed="true">7 dias</button><button type="button" data-activity-period="30" aria-pressed="false">30 dias</button><button type="button" data-activity-period="90" aria-pressed="false">90 dias</button></div></div><dl id="merchantActivityList" class="mw-traffic"></dl><div id="merchantActivityChart" class="mw-chart"></div></section><section data-mw="loja" class="mw-shop-profile" hidden>
 <div class="mw-store-hero">
   <button type="button" id="merchantStoreBanner" class="mw-store-banner" aria-label="Fotografia de capa da loja"></button>
   <div class="mw-profile-info">
     <div class="mw-profile-avatar">
       <button type="button" id="merchantStoreLogo" class="mw-profile-image" aria-label="Fotografia da loja"></button>
       <input type="file" id="merchantStorePhotoFile" accept="image/jpeg,image/png,image/webp" hidden>
     </div>
     <div class="mw-profile-copy"><h2 id="merchantStoreName"></h2><p id="merchantStoreLocation"></p><p id="merchantStoreContact" hidden></p></div>
   </div>
   <p id="merchantStoreDescription" class="mw-profile-description"></p>
   <div class="mw-profile-actions">
     <button type="button" class="btn-store-status" id="btnToggleStoreStatus">—</button>
     <button type="button" id="merchantEditProfile" class="mw-secondary">Editar loja</button>
     <a id="merchantPublicPreview" class="mw-text mw-profile-preview">Ver a loja ${icon('next')}</a>
   </div>
 </div>
 <section class="mw-store-category-settings" aria-labelledby="merchantCategoriesTitle">
   <div><h3 id="merchantCategoriesTitle">Categorias da loja</h3><p id="merchantCategorySummary" role="status">A carregar categorias…</p></div>
   <button type="button" id="merchantManageCategories" class="mw-secondary">Gerir categorias</button>
 </section>
 <section class="mw-store-details" aria-labelledby="merchantStoreDetailsTitle">
   <h3 id="merchantStoreDetailsTitle">Informações da loja</h3>
   <div id="merchantProfileDetails" class="mw-profile-details"></div>
 </section>
 <dialog id="merchantCategoryEditor" class="mw-filter-dialog mw-category-editor" aria-labelledby="merchantCategoryEditorTitle">
   <div class="mw-category-editor-shell">
     <header><div><h2 id="merchantCategoryEditorTitle">Categorias da loja</h2><p>Seleciona as categorias que vais usar nos teus produtos.</p></div><button type="button" id="merchantCloseCategoryEditor" aria-label="Fechar editor">${icon('close')}</button></header>
     <form id="merchantCategoryForm">
       <p id="merchantCategorySelectionStatus" class="mw-muted mw-category-selection-status" role="status"></p>
       <div id="merchantCategoryOptions" class="mw-category-options"></div>
       <p id="merchantCategoryError" class="field-error" role="alert" hidden></p>
       <footer><button type="button" id="merchantCancelCategories" class="mw-secondary">Cancelar</button><button type="submit" id="merchantSaveCategories" class="mw-primary">Guardar alterações</button></footer>
     </form>
   </div>
 </dialog>
 <dialog id="merchantStoreEditor" class="mw-filter-dialog mw-store-editor" aria-labelledby="merchantStoreEditorTitle">
 <form id="merchantStoreForm"><header><h2 id="merchantStoreEditorTitle">Editar loja</h2><button type="button" id="merchantCloseStoreEditor" aria-label="Fechar editor">${icon('close')}</button></header><details class="mw-settings-group" open><summary>Identidade</summary><label>Nome da loja<input name="name" minlength="2" maxlength="80" required></label><label>Descrição<textarea name="description" rows="3" maxlength="2000"></textarea></label></details><details class="mw-settings-group"><summary>WhatsApp e localização</summary><label>WhatsApp comercial<input name="whatsapp_e164" type="tel" placeholder="+258 84 123 4567" required></label><label>Localidade<input name="location" maxlength="120" placeholder="Chongoene"></label><label>Endereço<textarea name="address" maxlength="300" rows="2"></textarea></label><label>Área de atendimento<input name="service_area" maxlength="300" placeholder="Ex.: Chongoene e arredores"></label></details><details class="mw-settings-group"><summary>Horário de atendimento</summary><p class="mw-muted">Hora de Moçambique. Com horário definido, os pedidos só estão disponíveis nos períodos indicados e quando não estiverem pausados.</p><div id="merchantOpeningHours"></div></details><p class="merchant-feedback" id="merchantStoreSaveNotice" role="status" hidden></p><footer><button id="merchantSaveStore" class="mw-primary" type="submit">Guardar perfil</button></footer></form></dialog></section></div>`;
 bindSidebar(body, body.querySelector('.panel-sidebar-toggle'), 'lojista');
 const header=view.querySelector('.pdp-nav-content');
 const backToProfile=header.querySelector('#btnBackFromMerchant');
 const $=id=>view.querySelector('#'+id);const set=(id,value)=>$(id).textContent=value;const feedback=(copy,tone='error')=>showFeedback(copy,{tone});
 const searchPanel=$('merchantSearchPanel');
 const searchButton=listIcon('search','Pesquisar produtos');
 const filterButton=$('merchantFilterButton');
 const productActions=el('div','kamby-list-actions');
 productActions.id='merchantHeaderActions';productActions.hidden=true;
 const createButton=$('btnOpenNewProductModal');
 productActions.append(searchButton,filterButton,createButton);
 header.append(productActions);
 const searchInput=$('merchantSearch');
 bindListSearch(searchButton,searchPanel,searchInput,{preserveQuery:true});
 $('merchantClearSearch').onclick=()=>{
   searchInput.value='';
   searchInput.dispatchEvent(new Event('input',{bubbles:true}));
   searchButton.focus({preventScroll:true});
 };
 filterButton.setAttribute('aria-haspopup','dialog');
 async function publishStore(button){
   const store=state.store;
   if(!['draft','pending'].includes(store?.status)||storeBusy||button.disabled)return;
   if(!await confirmAction('Publicar loja?','A página da loja ficará pública. Podes publicar os teus produtos a partir do catálogo.','Publicar loja'))return;
   if(state.store?.id!==store.id||storeBusy||view.hidden)return;
   storeBusy=true;
   button.disabled=true;
   setButtonBusy(button,true);
   try{
     const {data,error}=await platform.rpc('kg_publish_seller_store',{p_store_id:store.id});
     if(error)throw error;
     const updated=Array.isArray(data)?data[0]:data;
     if(updated?.id!==store.id||updated.status!=='approved')throw Error();
     if(state.store?.id!==store.id||view.hidden)return;
     state.store=updated;
     onStoreChanged(updated);
     renderProfile();
     showFeedback('Loja publicada.');
     void loadSummary();
     await onChanged();
   }catch(error){
     if(state.store?.id!==store.id||view.hidden)return;
     if(error?.details==='seller_terms_required')onTerms(store);
     else feedback('Não foi possível publicar a loja. Tenta novamente.');
   }finally{
     storeBusy=false;
     button.disabled=false;
     setButtonBusy(button,false);
   }
 }
 const nav = $('merchantSidebarNav');
 for (const [id, glyph, label] of merchantDestinations) {
   const entry = el('button');
   entry.type = 'button';
   entry.dataset.destination = id;
   entry.innerHTML = icon(glyph);
   entry.append(el('span','panel-sidebar-label',label));
   entry.onclick = () => switchTab(id);
   nav.append(entry);
 }
 async function restoreQuickEditFocus(id,refreshed){
   if(view.hidden||tab!=='produtos')return false;
   const row=$('merchantProductsList').querySelector('[data-product-id="'+CSS.escape(id)+'"]');
   const filtersActive=Boolean(filters.q)||!$('merchantClearFilters').hidden;
   const target=row?.querySelector('.mw-product-actions > button')||row?.querySelector('.mw-product-entry');
   const fallback=filters.q?(searchPanel.hidden?searchButton:searchInput):filterButton;
   (target||fallback).focus({preventScroll:true});
   if(row||!refreshed||!filtersActive)return false;
   if(!hasMore)return true;
   const request=generation;
   const {data,error}=await queryProducts(1,0,id);
   return request===generation&&!error&&Array.isArray(data)&&data.length===0;
 }
 function renderFilters(){
   set('merchantSearchQuery',filters.q);
   $('merchantSearchSummary').hidden=!filters.q;
   const active=filters.status!=='all'||filters.category||filters.min||filters.max||filters.sort!=='recent';
   paintFilterIcon(filterButton,active);
   $('merchantClearFilters').hidden=!active;
   const category = filterDialog.querySelector('[name="category"]');
   const publishedLabel=state.store?.status==='approved'?'Publicados':'Não visíveis devido à loja';
   filterDialog.querySelector('option[value="published"]').textContent=publishedLabel;
   const labels = [
     {published:publishedLabel,draft:'Rascunhos',archived:'Arquivados',blocked:'Com restrições'}[filters.status],
     filters.category && Array.from(category.options).find(option=>option.value===filters.category)?.textContent,
     filters.min && 'Desde '+money(Math.round(Number(filters.min)*100)),
     filters.max && 'Até '+money(Math.round(Number(filters.max)*100)),
     {name:'Nome A–Z',low:'Menor preço',high:'Maior preço'}[filters.sort]
   ].filter(Boolean);
   const summary=$('merchantAppliedFilters');
   summary.textContent=labels.join(' · ');
   summary.hidden=!labels.length;
 }
 function syncHeader(next){
   $('merchantHeaderTitle').textContent={resumo:'Resumo',produtos:'Produtos',loja:'Loja',actividade:'Atividade'}[next]||'Loja';
   backToProfile.hidden=false;
   productActions.hidden=next!=='produtos';
   $('btnRefreshMerchant').hidden=true;
 }
 async function switchTab(next,loadCatalogue=true){if(storeBusy||next===tab&&body.dataset.activeTab===tab)return;if(tab==='loja'&&next!=='loja'&&storeDirty&&!await confirmAction('Sair sem guardar?','As configurações da loja ainda não foram guardadas.','Descartar'))return;storeDirty=false;positions[tab]=view.scrollTop;tab=next;syncHeader(next);body.querySelectorAll('[data-mw]').forEach(s=>s.hidden=s.dataset.mw!==tab);body.dataset.activeTab=tab;nav.querySelectorAll('button').forEach(button=>{
     if(button.dataset.destination===tab)button.setAttribute('aria-current','page');
     else button.removeAttribute('aria-current');
   });window.dispatchEvent(new Event('kamby:feedback-scope'));view.scrollTop=positions[tab]||0;if(tab==='actividade')loadActivity();if(tab==='loja'){renderStoreForm();renderProfile();}if(loadCatalogue&&tab==='produtos'&&!rows.length)await loadProducts(true);}
 let debounce;
 searchInput.oninput=()=>{
   clearTimeout(debounce);
   filters.q=searchInput.value.trim();
   renderFilters();
   debounce=setTimeout(()=>loadProducts(true),220);
 };
 $('merchantClearFilters').onclick=()=>{Object.assign(filters,{status:'all',category:'',min:'',max:'',sort:'recent'});renderFilters();loadProducts(true);};
 const filterDialog=el('dialog','mw-filter-dialog');filterDialog.innerHTML='<form><header><h2>Filtros do catálogo</h2><button type="button" aria-label="Fechar filtros">'+icon('close')+'</button></header><label>Categoria<select name="category"><option value="">Todas as categorias</option></select></label><label>Estado<select name="status"><option value="all">Todos</option><option value="published">Publicados</option><option value="draft">Rascunhos</option><option value="archived">Arquivados</option><option value="blocked">Bloqueados pela administração</option></select></label><details class="mw-filter-extra"><summary>Preço e ordenação</summary><div class="editor-two-columns"><label>Preço mínimo (MT)<input name="min" type="number" min="0" step="0.01"></label><label>Preço máximo (MT)<input name="max" type="number" min="0" step="0.01"></label></div><p class="field-error" id="merchantFilterPriceError" role="alert" hidden></p><label>Ordenação<select name="sort"><option value="recent">Mais recentes</option><option value="name">Nome A–Z</option><option value="low">Menor preço</option><option value="high">Maior preço</option></select></label></details><footer><button type="submit" class="mw-primary">Aplicar filtros</button></footer></form>';filterDialog.querySelector('h2').id='merchantFilterTitle';filterDialog.setAttribute('aria-labelledby','merchantFilterTitle');document.body.append(filterDialog);filterDialog.querySelector('header button').onclick=()=>filterDialog.close();
 const filterForm=filterDialog.querySelector('form');
 const maxPrice=filterForm.elements.max;
 const minPrice=filterForm.elements.min;
 const priceError=filterForm.querySelector('#merchantFilterPriceError');
 maxPrice.setAttribute('aria-describedby',priceError.id);
 function validateFilterPrice(){
   const invalid=minPrice.value!==''&&maxPrice.value!==''&&Number(maxPrice.value)<Number(minPrice.value);
   notice(priceError,invalid?'O preço máximo deve ser igual ou superior ao mínimo.':'');
   if(invalid)maxPrice.setAttribute('aria-invalid','true');
   else maxPrice.removeAttribute('aria-invalid');
   return !invalid;
 }
 for(const field of [minPrice,maxPrice])field.addEventListener('input',()=>{
   if(!priceError.hidden)validateFilterPrice();
 });
 filterButton.onclick=()=>{
   for(const [key,value] of Object.entries(filters)){
     const field=filterForm.elements.namedItem(key);
     if(field)field.value=value;
   }
   validateFilterPrice();
   filterDialog.showModal();
 };
 filterForm.onsubmit=event=>{
   event.preventDefault();
   if(!validateFilterPrice()){maxPrice.focus();return;}
   Object.assign(filters,Object.fromEntries(new FormData(filterForm)));
   filterDialog.close();
   renderFilters();
   loadProducts(true);
 };
 async function loadCategories(){
   const storeId=state.store?.id;
   if(!storeId)return;
   try{
     const [catalogue,assigned]=await Promise.all([
       platform.from('kg_categories').select('id,name').eq('is_active',true).order('name'),
       platform.from('kg_store_categories').select('category_id').eq('store_id',storeId)
     ]);
     if(catalogue.error)throw catalogue.error;
     if(assigned.error)throw assigned.error;
     if(state.store?.id!==storeId)return;
     storeCategoryRows=catalogue.data||[];
     storeCategoryIds=(assigned.data||[]).map(row=>String(row.category_id)).sort();
     const selected=new Set(storeCategoryIds);
     const cats=storeCategoryRows.filter(category=>selected.has(String(category.id)));
     const select=filterDialog.querySelector('[name="category"]');
     select.replaceChildren(new Option('Todas as categorias',''));
     cats.forEach(category=>select.append(new Option(category.name,category.id)));
     renderFilters();
     renderCategorySummary();
     if($('merchantCategoryEditor').open)renderCategoryOptions();
   }catch{
     if(state.store?.id!==storeId)return;
     set('merchantCategorySummary','Não foi possível carregar as categorias. Tenta novamente.');
     feedback('Não foi possível carregar as categorias da loja.');
   }
 }
 function renderCategorySummary(){
   const count=storeCategoryIds.length;
   set('merchantCategorySummary',count
     ?count+' '+(count===1?'categoria seleccionada':'categorias seleccionadas')
     :'Ainda não seleccionaste categorias para a loja.');
   $('merchantManageCategories').disabled=storeBusy||categorySaving||!canPrepareStore(state.store);
 }
 function renderCategorySelectionStatus(){
   const count=categorySelection.size;
   $('merchantCategorySelectionStatus').textContent=count+' '+(count===1?'categoria ativa':'categorias ativas');
 }
 function renderCategoryOptions(){
   const list=$('merchantCategoryOptions');
   const fragment=document.createDocumentFragment();
   for(const category of storeCategoryRows){
     const categoryId=String(category.id);
     const selected=categorySelection.has(categoryId);
     const row=el('div','mw-category-option');
     const categoryCopy=el('div','mw-category-copy');
     const toggle=el('button','mw-category-toggle');
     toggle.type='button';
     toggle.dataset.categoryId=categoryId;
     toggle.setAttribute('role','switch');
     toggle.setAttribute('aria-checked',String(selected));
     toggle.setAttribute('aria-label','Vender '+category.name+' nesta loja');
     toggle.setAttribute('aria-describedby','merchantCategoryState-'+categoryId);
     const state=el('span','mw-category-state',selected?'Incluída na loja':'Não incluída');
     state.id='merchantCategoryState-'+categoryId;
     const track=el('span','mw-category-switch-track');
     track.setAttribute('aria-hidden','true');
     toggle.append(track);
     categoryCopy.append(el('strong','mw-category-name',category.name),state);
     toggle.onclick=()=>{
       if(categorySelection.has(categoryId))categorySelection.delete(categoryId);
       else categorySelection.add(categoryId);
       renderCategoryOptions();
       list.querySelector('[data-category-id="'+CSS.escape(categoryId)+'"]')?.focus();
     };
     row.append(categoryCopy,toggle);
     fragment.append(row);
   }
   if(!storeCategoryRows.length)fragment.append(el('p','mw-empty','Não foi possível carregar as categorias.'));
   list.replaceChildren(fragment);
   renderCategorySelectionStatus();
 }
 const categoryEditor=$('merchantCategoryEditor');
 $('merchantManageCategories').onclick=()=>{
   if(storeBusy||categorySaving||!canPrepareStore(state.store))return;
   categorySnapshot=storeCategoryIds.slice();
   categorySelection=new Set(categorySnapshot);
   notice($('merchantCategoryError'),'');
   renderCategoryOptions();
   categoryEditor.showModal();
   $('merchantCategoryOptions').querySelector('.mw-category-toggle')?.focus({preventScroll:true});
   $('merchantCategoryOptions').scrollTop=0;
 };
 async function closeCategoryEditor(){
   if(categorySaving)return false;
   const hasChanges=categorySelection.size!==categorySnapshot.length||
     categorySnapshot.some(categoryId=>!categorySelection.has(categoryId));
   if(hasChanges&&
      !await confirmAction('Descartar alterações?','As categorias seleccionadas ainda não foram guardadas.','Descartar'))return false;
   categoryEditor.close();
   return true;
 }
 $('merchantCloseCategoryEditor').onclick=closeCategoryEditor;
 $('merchantCancelCategories').onclick=closeCategoryEditor;
 categoryEditor.oncancel=event=>{event.preventDefault();void closeCategoryEditor();};
 $('merchantCategoryForm').onsubmit=async event=>{
   event.preventDefault();
   if(storeBusy||categorySaving||!canPrepareStore(state.store))return;
   const storeId=state.store.id;
   const save=$('merchantSaveCategories');
   const target=[...categorySelection].sort();
   categorySaving=true;
   save.disabled=true;
   setButtonBusy(save,true);
   notice($('merchantCategoryError'),'');
   try{
     const {data,error}=await platform.rpc('kg_set_store_categories',{
       p_store_id:storeId,p_expected_categories:categorySnapshot,p_categories:target
     });
     if(error)throw error;
     if(state.store?.id!==storeId)return;
     storeCategoryIds=(Array.isArray(data)?data:target).map(String).sort();
     categorySnapshot=storeCategoryIds.slice();
     categoryEditor.close();
     renderCategorySummary();
     await loadCategories();
     showFeedback('Categorias da loja actualizadas.',{tone:'success'});
   }catch(error){
     if(state.store?.id!==storeId)return;
     notice($('merchantCategoryError'),error?.code==='23503'
       ?'Arquiva ou muda de categoria os produtos antes de remover uma categoria.'
       :error?.code==='40001'
         ?'As categorias foram alteradas noutra sessão. Fecha e volta a abrir esta janela.'
         :'Não foi possível guardar as categorias. Verifica a ligação e tenta novamente.');
   }finally{
     categorySaving=false;
     save.disabled=false;
     setButtonBusy(save,false);
     renderCategorySummary();
   }
 };
 function queryProducts(pageSize=30,start=offset,productId){let query=platform.from('kg_products').select('*,category:kg_categories(name),variants:kg_product_variants(*),images:kg_product_images(storage_path,sort_order)',{count:'exact'}).eq('store_id',state.store.id);if(productId)query=query.eq('id',productId);if(filters.q){if(/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(filters.q))query=query.eq('id',filters.q);else query=query.ilike('title','%'+filters.q.replace(/[\\%_]/g,'\\$&')+'%');}if(['published','draft','archived'].includes(filters.status))query=query.eq('status',filters.status);if(['published','draft'].includes(filters.status))query=query.eq('moderation_status','allowed');else if(filters.status==='all')query=query.neq('status','archived');if(filters.status==='blocked')query=query.eq('moderation_status','blocked').neq('status','archived');if(filters.category)query=query.eq('category_id',filters.category);if(filters.min)query=query.gte('price_minor',Math.round(Number(filters.min)*100));if(filters.max)query=query.lte('price_minor',Math.round(Number(filters.max)*100));const sort={recent:['created_at',false],name:['title',true],low:['price_minor',true],high:['price_minor',false]}[filters.sort]||['created_at',false];return query.order(sort[0],{ascending:sort[1]}).order('id').range(start,start+pageSize-1);}
 async function loadProducts(reset=false, preserve=false){if(view.hidden||!state.store)return;const visibleCount=preserve?Math.max(30,rows.length):30;const scrollTop=view.scrollTop;if(reset){generation++;offset=0;rows=[];hasMore=true;paging=false;if(!preserve)$('merchantProductsList').replaceChildren(...Array.from({length:3},()=>el('div','mw-product-skeleton')));}if(paging||!hasMore)return;const request=generation,storeId=state.store.id;paging=true;showSpinner($('merchantListSentinel'));try{const {data,count,error}=await queryProducts(visibleCount);if(error)throw error;if(request!==generation||storeId!==state.store?.id)return;rows.push(...data);offset+=data.length;total=count??rows.length;hasMore=offset<total;renderProducts();if(preserve&&tab==='produtos')view.scrollTop=scrollTop;set('merchantListSentinel','');set('merchantCatalogCount',total+' '+(total===1?'produto':'produtos'));return true;}catch{if(request!==generation)return;if(!rows.length)$('merchantProductsList').replaceChildren(el('p','mw-empty','Não foi possível carregar o catálogo.'));set('merchantListSentinel','');set('merchantCatalogCount','');const retry=el('button','mw-secondary','Tentar novamente');retry.type='button';retry.onclick=()=>loadProducts(!rows.length);$('merchantProductsList').append(retry);feedback('Verifica a ligação. Os filtros foram preservados.');}finally{if(request===generation)paging=false;}}
 const observer=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)&&tab==='produtos')loadProducts();},{root:view,rootMargin:'180px'});observer.observe($('merchantListSentinel'));
 function renderProducts(){
   const list=$('merchantProductsList');
   closeMenu();
   list.replaceChildren();
   if(!rows.length){
     list.append(el('p','mw-empty',filters.q||!$('merchantClearFilters').hidden?'Nenhum produto encontrado.':'Ainda não há produtos no catálogo.'));
     return;
   }
   const now=Date.now();
   for(const product of rows){
     const blocked=product.moderation_status==='blocked';
     const editable=!blocked&&canPrepareStore(state.store);
     const article=el('article','product-card mw-product-row mw-product-card');
     article.dataset.productId=product.id;
     const entry=el(editable?'button':'div','product-card-link mw-product-entry mw-product-card-entry');
     if(editable){
       entry.type='button';
       entry.onclick=()=>composer.open(product);
       entry.setAttribute('aria-label','Editar '+product.title);
     }
     const visual=el('div','product-card-visual');
     const photo=el('div','product-img-wrap');
     const placeholder=el('span','product-img-placeholder');
     placeholder.innerHTML=icon('image');
     photo.append(placeholder);
     visual.append(photo);
     const prices=(product.variants||[]).filter(v=>v.active!==false).map(variant=>promotionPriceAt(variant,now));
     if(!prices.length)prices.push(promotionPriceAt(product,now));
     const price=Math.min(...prices);
     const title=el('h3','product-card-title mw-product-name',product.title);
     const published=state.store.status==='approved'?'Publicado':'Não visível aos clientes';
     const publication={published,draft:'Rascunho',archived:'Arquivado'}[product.status];
     const status=el('span','product-store-badge mw-product-state'+(blocked?' mw-stock-alert':''),blocked?'Restringido pela gestão':publication||'');
     const footer=el('div','product-card-footer mw-product-card-footer');
     const priceWrap=el('span','product-price-wrap');
     if(price>0&&new Set(prices).size>1)priceWrap.append(el('span','product-price-prefix','Desde'));
     priceWrap.append(el('span','product-card-price mw-product-price',price>0?money(price):'Preço por definir'));
     footer.append(priceWrap);
     entry.append(visual,title);
     if(status.textContent)entry.append(status);
     if(blocked)entry.append(el('span','mw-muted','Contacta a gestão para saber mais.'));
     if(editable){
       const actions=el('div','mw-product-actions');
       const menu=el('button','mw-icon');
       menu.type='button';
       menu.setAttribute('aria-label','Opções de '+product.title);
       menu.setAttribute('aria-haspopup','menu');
       menu.setAttribute('aria-expanded','false');
       menu.innerHTML=icon('more');
       menu.onclick=event=>menu.getAttribute('aria-expanded')==='true'?closeMenu():openProductMenu(product,menu,event.detail===0);
       menu.onkeydown=event=>{
         if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')return;
         event.preventDefault();
         openProductMenu(product,menu,true,event.key==='ArrowUp');
       };
       actions.append(menu);
       footer.append(actions);
     }
     article.append(entry,footer);
     list.append(article);
     const img=el('img');
     img.alt='';
     img.decoding='async';
     img.addEventListener('load',()=>placeholder.remove(),{once:true});
     photo.append(img);
     showProductThumbnail(platform,product,img);
   }
 }
 let menuNode=null,menuAnchor=null;
 function closeMenu(){
   menuNode?.remove();
   if(menuAnchor){
     menuAnchor.setAttribute('aria-expanded','false');
     menuAnchor.parentElement.onkeydown=null;
   }
   menuNode=menuAnchor=null;
 }
 function openProductMenu(product,anchor,keyboard,last=false){
   closeMenu();
   const menu=el('div','mw-context-menu');
   menu.setAttribute('role','menu');
   const entries=[['Duplicar como rascunho',()=>composer.open(product,true)]];
   if(product.status==='published'){
     const label=state.store.status==='approved'?'Ocultar produto':'Mover para rascunho';
     entries.unshift([label,()=>setPublication(product,'draft')]);
   }
   if(product.status==='published'&&state.store.status==='approved')entries.unshift(['Editar preço',()=>composer.open(product,false,'price')]);
   if(product.status!=='archived')entries.push(['Arquivar produto',()=>setPublication(product,'archived')]);
   if(product.status==='archived'){
     entries.unshift(['Repor como rascunho',()=>setPublication(product,'draft')]);
   }
   if(['draft','archived','published'].includes(product.status)){
     entries.push(['Apagar definitivamente',()=>deleteProduct(product)]);
   }
   for(const [name,action] of entries){
     const button=el('button',name==='Apagar definitivamente'?'mw-context-menu-danger':'',name);
     button.type='button';
     button.setAttribute('role','menuitem');
     button.tabIndex=-1;
     button.onclick=()=>{closeMenu();anchor.focus();action();};
     menu.append(button);
   }
   anchor.parentElement.append(menu);
   menuNode=menu;
   menuAnchor=anchor;
   anchor.setAttribute('aria-expanded','true');
   const buttons=[...menu.querySelectorAll('button')];
   function focusItem(lastItem=false){
     (lastItem?buttons.at(-1):buttons[0]).focus({preventScroll:true});
   }
   const anchorRect=anchor.getBoundingClientRect();
   const actionsRect=anchor.parentElement.getBoundingClientRect();
   const viewportWidth=document.documentElement.clientWidth;
   const menuMargin=16;
   const menuLeft=Math.max(menuMargin,Math.min(anchorRect.right-menu.offsetWidth,viewportWidth-menuMargin-menu.offsetWidth));
   menu.style.left=(menuLeft-actionsRect.left)+'px';
   menu.style.right='auto';
   const viewRect=view.getBoundingClientRect();
   const navRect=nav.getBoundingClientRect();
   const bottom=navRect.top>anchorRect.bottom?Math.min(viewRect.bottom,navRect.top):viewRect.bottom;
   const spaceBelow=bottom-anchorRect.bottom-8;
   const spaceAbove=anchorRect.top-viewRect.top-8;
   const opensUp=spaceBelow<menu.offsetHeight&&spaceAbove>spaceBelow;
   menu.classList.toggle('opens-up',opensUp);
   menu.style.maxHeight=Math.max(44,opensUp?spaceAbove:spaceBelow)+'px';
   if(keyboard)focusItem(last);
   anchor.parentElement.onkeydown=event=>{
     if(event.key==='Tab'){closeMenu();anchor.focus({preventScroll:true});return;}
     if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeMenu();anchor.focus({preventScroll:true});}
     if(event.target===anchor)return;
     const index=buttons.indexOf(document.activeElement);
     const next={ArrowUp:(index+buttons.length-1)%buttons.length,ArrowDown:(index+1)%buttons.length,Home:0,End:buttons.length-1}[event.key];
     if(next!==undefined){event.preventDefault();buttons[next].focus();}
   };
 }
 document.addEventListener('click',e=>{if(menuNode&&!e.target.closest('.mw-product-actions'))closeMenu();});
 function documentFrom(product,status){
   return {
     title:product.title,
     category_id:product.category_id,
     description:product.description||'',
     condition:product.condition||'new',
     attributes:product.attributes||'',
     status,
     price_minor:product.price_minor,
     previous_price_minor:product.previous_price_minor,
     promotion_starts_at:product.promotion_starts_at,
     promotion_ends_at:product.promotion_ends_at,
     stock_quantity:product.stock_quantity,
     in_stock:product.stock_status!=='out',
     images:(product.images||[]).slice().sort((a,b)=>a.sort_order-b.sort_order).map(image=>image.storage_path),
     variants:(product.variants||[]).filter(variant=>variant.active!==false).map(variant=>({
       id:variant.id,
       option_name:variant.option_name,
       price_minor:variant.price_minor,
       previous_price_minor:variant.previous_price_minor,
       promotion_starts_at:variant.promotion_starts_at,
       promotion_ends_at:variant.promotion_ends_at,
       in_stock:variant.in_stock,
       track_quantity:variant.track_quantity,
       stock_quantity:variant.stock_quantity,
       image_path:variant.image_path
     }))
   };
 }
 async function deleteProduct(product){
   if(!await confirmAction('Apagar «'+product.title+'» definitivamente?', 'O produto será removido do catálogo e dos carrinhos e guardados. Esta ação não pode ser anulada.', 'Apagar'))return;
   const {error}=await platform.rpc('kg_delete_archived_product',{
     p_store_id:product.store_id,p_product_id:product.id,p_expected_updated_at:product.updated_at
   });
   if(error){
     feedback(error.code==='40001'?'O produto mudou. Consulta a versão atual antes de apagar.':'Não foi possível confirmar a remoção. Atualiza o catálogo.');
     await load();
     return;
   }
   await onChanged(product.id);
   await load();
   feedback('Produto apagado.','success');
 }
 async function setPublication(product,status){
   const archived=status==='archived',restoring=product.status==='archived';
   const alreadyPrivate=state.store.status!=='approved';
   const title=archived?'Arquivar produto?':restoring?'Repor como rascunho?':alreadyPrivate?'Mover para rascunho?':'Ocultar produto?';
   const detail=archived?'Deixa de aparecer na loja e fica disponível no filtro Arquivados.':
     restoring||alreadyPrivate?'Podes editar o produto antes de o publicar novamente.':'O produto passa a rascunho e deixa de aparecer na loja.';
   if(!await confirmAction(title,detail,archived?'Arquivar':restoring?'Repor':alreadyPrivate?'Mover':'Ocultar'))return;
   const {error}=await platform.rpc('kg_save_catalogue_product',{
     p_request_id:crypto.randomUUID(),p_store_id:product.store_id,p_product_id:product.id,
     p_expected_updated_at:product.updated_at,p_document:documentFrom(product,status)
   });
   if(error){
     const categoryUnavailable=restoring&&error.code==='22023'&&/categoria/i.test(error.message||'');
     feedback(categoryUnavailable?'Edita o produto e escolhe uma categoria associada à loja antes de o repor.':
       error.code==='40001'?'O produto foi alterado noutra sessão. Atualiza o catálogo.':'Não foi possível confirmar a alteração. Atualiza o catálogo antes de tentar novamente.');
     return;
   }
   await onChanged(product.id);
   await load();
   feedback(archived?'Produto arquivado.':restoring?'Produto reposto nos rascunhos.':alreadyPrivate?'Produto movido para os rascunhos.':'Produto ocultado. Disponível nos rascunhos.','success');
 }
 async function openSummaryCatalogue(status){
   Object.assign(filters,{q:'',status,category:'',min:'',max:'',sort:'recent'});
   $('merchantSearch').value='';
   renderFilters();
   await switchTab('produtos',false);
   view.scrollTop=0;
   await loadProducts(true);
 }
 const summary=setupMerchantSummary({
   root:body.querySelector('[data-mw="resumo"]'),state,onProducts:openSummaryCatalogue,
   onStore:()=>switchTab('loja'),onPublish:publishStore
 });
 const loadSummary=()=>summary.load();
 const activityPeriod=$('merchantActivityPeriod');
 const activityPeriodTrigger=$('merchantActivityPeriodTrigger');
 const activityPeriodOptions=$('merchantActivityOptions');
 const activityPeriodValue=activityPeriod.querySelector('[data-activity-period-value]');
 const activityPeriodButtons=[...activityPeriodOptions.querySelectorAll('[data-activity-period]')];
 let selectedActivityPeriod=7;
 function closeActivityPeriodMenu(restoreFocus=false){
   if(activityPeriodOptions.hidden)return;
   activityPeriodOptions.hidden=true;
   activityPeriodTrigger.setAttribute('aria-expanded','false');
   if(restoreFocus)activityPeriodTrigger.focus({preventScroll:true});
 }
 function openActivityPeriodMenu(focusSelected=false){
   activityPeriodOptions.hidden=false;
   activityPeriodTrigger.setAttribute('aria-expanded','true');
   if(focusSelected)activityPeriodButtons.find(button=>Number(button.dataset.activityPeriod)===selectedActivityPeriod)?.focus({preventScroll:true});
 }
 function setActivityPeriod(days,refresh=true){
   const changed=selectedActivityPeriod!==days;
   selectedActivityPeriod=days;
   activityPeriodValue.textContent=days+' dias';
   activityPeriodTrigger.setAttribute('aria-label','Período de atividade: últimos '+days+' dias');
   activityPeriodButtons.forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.activityPeriod)===days)));
   closeActivityPeriodMenu(true);
   if(refresh&&changed)loadActivity();
 }
 activityPeriodTrigger.addEventListener('click',()=>activityPeriodOptions.hidden?openActivityPeriodMenu():closeActivityPeriodMenu());
 activityPeriodTrigger.addEventListener('keydown',event=>{
   if(event.key==='ArrowDown'||event.key==='ArrowUp'){
     event.preventDefault();
     openActivityPeriodMenu(true);
   }else if(event.key==='Escape')closeActivityPeriodMenu(true);
 });
 activityPeriodOptions.addEventListener('keydown',event=>{
   if(event.key==='Escape'){
     event.preventDefault();
     closeActivityPeriodMenu(true);
     return;
   }
   const index=activityPeriodButtons.indexOf(event.target);
   const next={ArrowDown:Math.min(index+1,activityPeriodButtons.length-1),ArrowUp:Math.max(index-1,0),Home:0,End:activityPeriodButtons.length-1}[event.key];
   if(next!==undefined&&index>=0){
     event.preventDefault();
     activityPeriodButtons[next].focus();
   }
 });
 activityPeriod.addEventListener('focusout',event=>{
   if(!activityPeriod.contains(event.relatedTarget))closeActivityPeriodMenu();
 });
 document.addEventListener('click',event=>{
   if(!activityPeriod.contains(event.target))closeActivityPeriodMenu();
 });
 activityPeriodButtons.forEach(button=>button.onclick=()=>setActivityPeriod(Number(button.dataset.activityPeriod)));
 const activitySection=body.querySelector('[data-mw="actividade"]');
 const activityToolbar=el('div','mw-activity-toolbar');
 const activityHeading=el('div','mw-activity-heading');
 activityHeading.append(el('h3','','Desempenho da loja'),el('p','','Acompanha visitas e contactos do WhatsApp.'));
 const activityPeriodLabel=el('div','mw-activity-period');
 activityPeriodLabel.append(el('span','mw-activity-period-label','Período'));
 activityPeriodLabel.append(activityPeriod);
 activityToolbar.append(activityHeading,activityPeriodLabel);
 activitySection.prepend(activityToolbar);
 const activityNotice=el('p','mw-activity-notice');
 activityNotice.id='merchantActivityNotice';
 activityNotice.setAttribute('role','status');
 activityNotice.setAttribute('aria-live','polite');
 activityNotice.hidden=true;
 activitySection.insertBefore(activityNotice,$('merchantActivityList'));
 const productPerformance=el('section','mw-product-performance');
 productPerformance.setAttribute('aria-labelledby','merchantProductPerformanceTitle');
 const productPerformanceHeading=el('div','mw-product-performance-heading');
 const productHeading=el('h3','','Desempenho dos produtos');
 productHeading.id='merchantProductPerformanceTitle';
 const productPeriod=el('span','mw-product-performance-period','Últimos 7 dias');
 const productNote=el('p','mw-muted mw-product-performance-note','A medição depende da autorização de privacidade. Os números não representam pessoas únicas nem vendas.');
 const productList=el('div','mw-product-performance-list');
 productList.id='merchantProductPerformanceList';
 const productDetail=el('section','mw-product-performance-detail');
 productDetail.id='merchantProductPerformanceDetail';
 productDetail.hidden=true;
 productPerformanceHeading.append(productHeading,productPeriod);
 productPerformance.append(productPerformanceHeading,productNote,productList,productDetail);
 activitySection.append(productPerformance);
 let activityRequest=0;
 let productActivityRequest=0;
 const activityCache=new Map();
 let selectedProductId='';
 function renderProductPerformance(products){
   if(!products.length){
     productList.replaceChildren(el('p','mw-muted','Não há produtos publicados para analisar.'));
     return;
   }
   const fragment=document.createDocumentFragment();
   for(const product of products){
     const row=el('button','mw-product-performance-row');
     row.type='button';
     row.setAttribute('aria-expanded','false');
     row.setAttribute('aria-label','Ver desempenho de '+product.title);
     const copy=el('span','mw-product-performance-copy');
     const activity=product.views+(product.views===1?' visualização':' visualizações')+
       ' · '+product.contacts+(product.contacts===1?' clique no WhatsApp':' cliques no WhatsApp');
     copy.append(el('strong','',product.title),el('small','',activity));
     const arrow=icon('next');
     arrow.setAttribute('aria-hidden','true');
     row.append(copy,arrow);
     row.onclick=()=>void showProductActivity(product,row);
     fragment.append(row);
   }
   productList.replaceChildren(fragment);
 }

 async function showProductActivity(product,trigger){
   if(selectedProductId===product.id&&!productDetail.hidden){
     selectedProductId='';
     productActivityRequest++;
     productDetail.hidden=true;
     productDetail.replaceChildren();
     trigger.setAttribute('aria-expanded','false');
     return;
   }
   selectedProductId=product.id;
   const request=++productActivityRequest;
   const id=state.store?.id;
   const period=selectedActivityPeriod;
   const current=()=>request===productActivityRequest&&id===state.store?.id&&!view.hidden&&tab==='actividade';
   productList.querySelectorAll('button').forEach(button=>button.setAttribute('aria-expanded',String(button===trigger)));
   productDetail.hidden=false;
   productDetail.setAttribute('aria-busy','true');
   const heading=el('h4','',product.title);
   const loading=el('div');
   showSkeleton(loading,'chart');
   productDetail.replaceChildren(heading,loading);
   try{
     const {data,error}=await platform.rpc('kg_merchant_product_activity',{
       p_store_id:id,p_product_id:product.id,p_days:period
     });
     if(!current())return;
     const days=data?.days;
     if(error||!Array.isArray(days)||days.length!==period||!days.every(day=>
       /^\d{4}-\d{2}-\d{2}$/.test(day.day)&&Number.isInteger(day.views)&&Number.isInteger(day.contacts))){
       throw error||new Error('Invalid product activity response');
     }
     const views=days.reduce((sum,day)=>sum+day.views,0);
     const contacts=days.reduce((sum,day)=>sum+day.contacts,0);
     const metrics=el('dl','mw-product-performance-stats');
     for(const [label,value] of [['Visualizações',views],['Cliques no WhatsApp',contacts]]){
       const metric=el('div');
       metric.append(el('dt','',label),el('dd','',value.toLocaleString('pt-MZ')));
       metrics.append(metric);
     }
     const trend=el('h5','','Atividade diária');
     const content=views||contacts
       ?activityChart(bucketActivityDays(days,period),{period})
       :el('p','mw-muted','Sem visualizações ou cliques neste período.');
     productDetail.replaceChildren(heading,metrics,trend,content);
   }catch(error){
     if(!current())return;
     const message=['PGRST202','42883'].includes(error?.code)
       ?'A atualização necessária para consultar este detalhe ainda não está disponível.'
       :'Não foi possível carregar o desempenho deste produto.';
     const retry=el('button','mw-secondary','Tentar novamente');
     retry.type='button';
     retry.onclick=()=>{selectedProductId='';void showProductActivity(product,trigger);};
     productDetail.replaceChildren(heading,el('p','mw-muted',message),retry);
   }finally{
     if(request===productActivityRequest)productDetail.setAttribute('aria-busy','false');
   }
 }

 function renderActivityResult(data,period){
   const days=data?.days;
   if(!Array.isArray(days)||days.length!==period||!days.every(day=>
     /^\d{4}-\d{2}-\d{2}$/.test(day.day)&&Number.isInteger(day.views)&&Number.isInteger(day.contacts))){
     throw new Error('Invalid activity response');
   }
   const views=days.reduce((sum,day)=>sum+day.views,0);
   const contacts=days.reduce((sum,day)=>sum+day.contacts,0);
   const totals=$('merchantActivityList');
   totals.replaceChildren();
   for(const [value,label] of [[views,'Visitas à loja'],[contacts,'Cliques no WhatsApp']]){
     const metric=el('div');
     metric.append(el('dt','',label),el('dd','',value.toLocaleString('pt-MZ')));
     totals.append(metric);
   }
   const chart=$('merchantActivityChart');
   if(!views&&!contacts){
     chart.replaceChildren(el('p','mw-muted','Sem atividade neste período.'));
   }else{
     const title=el('h3','','Visitas e cliques no WhatsApp');
     const legend=el('div','mw-chart-legend');
     legend.append(el('span','','Visitas à loja'),el('span','','Cliques no WhatsApp'));
     const table=el('table','mw-events-table');
     const head=el('thead'),header=el('tr'),values=el('tbody');
     for(const label of ['Dia','Visitas','Cliques WhatsApp']){
       const cell=el('th','',label);cell.scope='col';header.append(cell);
     }
     head.append(header);
     const dates=new Intl.DateTimeFormat('pt-MZ',{day:'numeric',month:'short',timeZone:'UTC'});
     for(const day of days.slice().reverse()){
       const row=el('tr');
       for(const value of [dates.format(new Date(day.day+'T00:00:00Z')),day.views,day.contacts]){
         row.append(el('td','',typeof value==='number'?value.toLocaleString('pt-MZ'):value));
       }
       values.append(row);
     }
     table.append(el('caption','','Valores diários'),head,values);
     const details=el('details');
     details.append(el('summary','','Consultar valores diários'),table);
     chart.replaceChildren(title,legend,activityChart(bucketActivityDays(days,period),{period}),details);
   }
   const products=data.products;
   if(!Array.isArray(products)){
     productList.replaceChildren(el('p','mw-muted','O desempenho por produto ainda não está disponível nesta versão.'));
     return;
   }
   if(products.some(product=>typeof product.id!=='string'||typeof product.title!=='string'||
     !Number.isInteger(product.views)||!Number.isInteger(product.contacts))){
     throw new Error('Invalid product performance response');
   }
   renderProductPerformance(products);
 }

 function showActivityError(message){
   const chart=$('merchantActivityChart');
   const retry=el('button','mw-secondary','Tentar novamente');
   retry.type='button';
   retry.onclick=loadActivity;
   chart.replaceChildren(el('p','mw-muted',message),retry);
   productList.replaceChildren(el('p','mw-muted',message));
 }

 async function loadActivity(){
   const id=state.store?.id;
   if(!id)return;
   if(!pilotMetricsEnabled){
     ++activityRequest; ++productActivityRequest;
     const chart=$('merchantActivityChart');
     chart.setAttribute('aria-busy','false');
     chart.replaceChildren(el('p','mw-muted','Medição indisponível nesta fase piloto.'));
     $('merchantActivityList').replaceChildren();
     productList.replaceChildren(); productDetail.hidden=true;
     activityNotice.hidden=true;
     return;
   }
   const request=++activityRequest;
   const period=selectedActivityPeriod;
   const cacheKey=JSON.stringify([state.user?.id||'',id,period]);
   let cached=activityCache.get(cacheKey);
   productPeriod.textContent='Últimos '+period+' dias';
   const chart=$('merchantActivityChart');
   const current=()=>request===activityRequest&&id===state.store?.id&&!view.hidden&&tab==='actividade';
   productActivityRequest++;
   selectedProductId='';
   productDetail.hidden=true;
   productDetail.replaceChildren();
   activityNotice.hidden=true;
   if(cached){
     try{renderActivityResult(cached.data,period);}
     catch{activityCache.delete(cacheKey);cached=null;}
   }
   const fresh=cached&&Date.now()-cached.updatedAt<60_000;
   if(!cached){
     productList.replaceChildren();
     showSkeleton(chart,'chart');
     $('merchantActivityList').replaceChildren();
   }
   chart.setAttribute('aria-busy',String(!fresh));
   if(fresh)return;
   try{
     let result=await platform.rpc('kg_merchant_activity_period',{p_store_id:id,p_days:period});
     if(!current())return;
     const missing=['PGRST202','42883'].includes(result.error?.code);
     if(missing&&period===7)result=await platform.rpc('kg_merchant_activity',{p_store_id:id});
     if(!current())return;
     const days=result.data?.days;
     if(result.error||!Array.isArray(days)||days.length!==period||!days.every(day=>
       /^\d{4}-\d{2}-\d{2}$/.test(day.day)&&Number.isInteger(day.views)&&Number.isInteger(day.contacts))){
       const message=missing&&period!==7
         ?'Os períodos mais longos ainda não estão disponíveis nesta versão.'
         :'Não foi possível carregar a atividade.';
       if(cached){
         activityNotice.textContent=message+' A mostrar os dados carregados.';
         activityNotice.hidden=false;
       }else showActivityError(message);
       return;
     }
     renderActivityResult(result.data,period);
     activityCache.set(cacheKey,{data:result.data,updatedAt:Date.now()});
     activityNotice.hidden=true;
   }catch{
     if(!current())return;
     if(cached){
       activityNotice.textContent='Não foi possível atualizar. A mostrar os dados carregados.';
       activityNotice.hidden=false;
     }else showActivityError('Não foi possível carregar a atividade.');
   }finally{
     if(request===activityRequest)chart.setAttribute('aria-busy','false');
   }
 }

 function renderSidebarIdentity(){
   const store = state.store;
   const name = $('merchantSidebarName');
   name.textContent = store.name;
   name.title = store.name;
   const avatar = $('merchantSidebarAvatar');
   const identity = JSON.stringify([store.id, store.name, store.logo_path, store.is_test]);
   if (avatar.dataset.identity === identity) return;
   avatar.dataset.identity = identity;
   const image = el('img');
   image.alt = '';
   image.hidden = true;
   image.onload = () => image.hidden = false;
   avatar.replaceChildren(document.createTextNode(initials(store.name)), image);
   if (store.logo_path) {
     imageUrl(platform, store.logo_path).then(url => {
       if (url && image.isConnected) image.src = url;
     });
   } else {
     const artwork = resolveStoreArtwork({id:store.id,isTest:store.is_test===true});
     if (artwork.avatar) {
       image.style.objectPosition = artwork.avatarPosition;
       image.src = artwork.avatar;
     }
   }
 }
 async function load(){if(!state.store)return;const id=state.store.id;const {data,error}=await platform.from('kg_stores').select('*').eq('id',id).single();if(view.hidden||state.store?.id!==id)return;if(!error){state.store=data;onStoreChanged(data);}renderSidebarIdentity();summary.syncStatus();renderFilters();const unavailable=!canPrepareStore(state.store);$('btnOpenNewProductModal').disabled=unavailable;const [,catalogueUpdated]=await Promise.all([loadSummary(),loadProducts(true,tab==='produtos'),loadCategories()]);if(tab==='loja'&&!storeDirty){renderStoreForm();renderProfile();}if(tab==='actividade')loadActivity();return catalogueUpdated;}
 const form=$('merchantStoreForm');form.oninput=e=>{storeDirty=true;if(/^(day|open|close)-/.test(e.target.name||''))hoursDirty=true;notice($('merchantStoreSaveNotice'),'Alterações por guardar.');};
 function renderStoreForm(){const s=state.store;if(!s)return;hoursDirty=false;storeAssets={logo_path:s.logo_path||null,banner_path:s.banner_path||null};['name','description','whatsapp_e164','location','address','service_area'].forEach(key=>form.elements[key].value=s[key]||'');$('merchantPublicPreview').href='#loja/'+s.id;$('merchantPublicPreview').hidden=s.status!=='approved';const hours=$('merchantOpeningHours');hours.replaceChildren();['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'].forEach((day,index)=>{const value=s.opening_hours?.find(x=>x.day===index)||{closed:true,open:'08:00',close:'17:00'};const row=el('div','mw-hours');const label=el('label','mw-check');const check=el('input');check.type='checkbox';check.checked=!value.closed;check.name='day-'+index;label.append(check,document.createTextNode(day));const from=el('input'),to=el('input');from.type=to.type='time';from.name='open-'+index;to.name='close-'+index;from.value=value.open||'08:00';to.value=value.close||'17:00';from.setAttribute('aria-label','Abertura '+day);to.setAttribute('aria-label','Fecho '+day);from.disabled=to.disabled=value.closed||!canPrepareStore(s);check.onchange=()=>{from.disabled=to.disabled=!check.checked;storeDirty=true;hoursDirty=true;};row.append(label,from,el('span','','–'),to);hours.append(row);});form.querySelectorAll('input,textarea,button').forEach(n=>{if(!n.name?.startsWith('open-')&&!n.name?.startsWith('close-'))n.disabled=!canPrepareStore(s);});storeDirty=false;notice($('merchantStoreSaveNotice'),'');}
 const storeEditor=$('merchantStoreEditor');
 const profileNotice=(copy,tone='error')=>showFeedback(copy,{tone});
 const profileSaved=copy=>showFeedback(copy);
 $('merchantEditProfile').onclick=()=>{
   if(storeBusy||!canPrepareStore(state.store))return;
   renderStoreForm();
   storeEditor.showModal();
 };
 async function closeStoreEditor(){
   if(storeBusy)return;
   if(storeDirty&&!await confirmAction('Sair sem guardar?','As alterações ao perfil continuam por guardar.','Descartar'))return;
   storeDirty=false;
   storeEditor.close();
 }
 $('merchantCloseStoreEditor').onclick=closeStoreEditor;
 storeEditor.oncancel=event=>{event.preventDefault();closeStoreEditor();};

 function renderProfile(){
   const store=state.store;
   if(!store)return;
   renderSidebarIdentity();
   const editable=canPrepareStore(store);
   $('merchantEditProfile').hidden=!editable;
   $('merchantStoreLocation').hidden=!store.location;
   $('merchantPublicPreview').hidden=store.status!=='approved';
   $('btnToggleStoreStatus').hidden=store.status!=='approved';
   set('merchantStoreDescription',store.description||'');
   $('merchantStoreDescription').hidden=!store.description;
   const details=$('merchantProfileDetails');
   details.replaceChildren();
   const weekDays=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'];
   const scheduleDays=weekDays.map((name,index)=>{
     const day=store.opening_hours?.find(value=>value.day===index);
     return {name,hours:day&&!day.closed?day.open+'–'+day.close:'Encerrado'};
   });
   const scheduleGroups=[];
   scheduleDays.forEach((day,index)=>{
     const previous=scheduleGroups.at(-1);
     if(previous?.hours===day.hours)previous.end=index;
     else scheduleGroups.push({start:index,end:index,hours:day.hours});
   });
   const schedule=store.opening_hours?.some(day=>!day.closed)
     ?scheduleGroups.map(group=>{
       const range=group.start===group.end?weekDays[group.start]:weekDays[group.start]+' a '+weekDays[group.end].toLowerCase();
       return range+' · '+group.hours;
     }).join('; ')
     :'Sem horário semanal definido';
   for(const [label,value] of [
     ['WhatsApp',store.whatsapp_e164||'Não indicado'],
     ['Endereço',store.address||'Não indicado'],
     ['Área de atendimento',store.service_area||'Não indicada'],
     ['Horário de atendimento',schedule]
   ]){
     const row=el('div','mw-profile-detail');
     row.append(el('span','',label),el('strong','',value));
     details.append(row);
   }
   const storeId=store.id;
   async function loadArtwork(path,image,container,label){
     if(!path)return;
     try{
       const {data,error}=await platform.storage.from('kg-product-images').createSignedUrl(path,3600);
       if(error)throw error;
       if(!data?.signedUrl)throw new Error('Fotografia indisponível.');
       if(state.store?.id===storeId&&container.contains(image))image.src=data.signedUrl;
     }catch{
       if(state.store?.id===storeId&&container.contains(image))profileNotice('A fotografia '+label+' não está disponível. Abre as opções para a substituir.');
     }
   }
   const photo = $('merchantStoreLogo');
   const path = store.logo_path;
   const photoIdentity=JSON.stringify([storeId,path||'']);
   let img=photo.querySelector('img');
   if(photo.dataset.artworkIdentity!==photoIdentity||!img){
     photo.dataset.artworkIdentity=photoIdentity;
     img=el('img');
     img.alt='';
     img.width=56;
     img.height=56;
     img.hidden=true;
     img.decoding='async';
     img.onload=()=>{
       if(!photo.contains(img))return;
       img.hidden=false;
       syncStorePhotoButton();
     };
     img.onerror=()=>{
       if(!photo.contains(img))return;
       img.hidden=true;
       syncStorePhotoButton();
       if(path)profileNotice('A fotografia de perfil não está disponível. Abre as opções para a substituir.');
     };
     const placeholder=el('span','mw-profile-placeholder');
     placeholder.innerHTML=icon('store');
     placeholder.setAttribute('aria-hidden','true');
     photo.replaceChildren(placeholder,img);
     if(path)void loadArtwork(path,img,photo,'de perfil');
   }
   syncStorePhotoButton();
   const options = {img,path,editable,label:'Fotografia de perfil',kind:'avatar'};
   photo.onclick = () => editable ? openPhotoActions(options) : viewArtwork(options);
   photo.setAttribute('aria-label',editable?(path?'Alterar fotografia de perfil':'Adicionar fotografia de perfil'):'Ver fotografia de perfil');
   if (editable) photo.setAttribute('aria-haspopup','dialog');
   else photo.removeAttribute('aria-haspopup');
   const banner=$('merchantStoreBanner');
   const bannerPath=store.banner_path;
   const bannerIdentity=JSON.stringify([storeId,bannerPath||'']);
   let bannerImg=banner.querySelector('img');
   if(banner.dataset.artworkIdentity!==bannerIdentity||!bannerImg){
     banner.dataset.artworkIdentity=bannerIdentity;
     bannerImg=el('img');
     bannerImg.alt='';
     bannerImg.hidden=true;
     bannerImg.decoding='async';
     bannerImg.onload=()=>{if(banner.contains(bannerImg)){bannerImg.hidden=false;banner.replaceChildren(bannerImg);syncStorePhotoButton();}};
     bannerImg.onerror=()=>{if(banner.contains(bannerImg)){bannerImg.hidden=true;banner.replaceChildren();syncStorePhotoButton();profileNotice('A fotografia de capa não está disponível. Abre as opções para a substituir.');}};
     banner.replaceChildren(bannerImg);
     if(bannerPath)void loadArtwork(bannerPath,bannerImg,banner,'de capa');
   }
   const bannerOptions={img:bannerImg,path:bannerPath,editable,label:'Fotografia de capa',kind:'cover'};
   banner.onclick=()=>editable?openPhotoActions(bannerOptions):viewArtwork(bannerOptions);
   banner.setAttribute('aria-label',editable?(bannerPath?'Alterar fotografia de capa':'Adicionar fotografia de capa'):'Ver fotografia de capa');
   if(editable)banner.setAttribute('aria-haspopup','dialog');
   else banner.removeAttribute('aria-haspopup');
   syncStorePhotoButton();
 }
 function syncStorePhotoButton(){
   const button=$('merchantStoreLogo');
   button.disabled=storeBusy||(!canPrepareStore(state.store)&&!button.querySelector('img:not([hidden])'));
   const banner=$('merchantStoreBanner');
   banner.disabled=storeBusy||(!canPrepareStore(state.store)&&!banner.querySelector('img:not([hidden])'));
 }
 function viewArtwork({img,label,kind}){
   if(!img.naturalWidth||img.hidden||!state.store)return;
     const viewer=document.getElementById('storeArtworkViewer');
     const full=document.getElementById('storeArtworkFull');
     document.getElementById('storeArtworkTitle').textContent=label;
     viewer.dataset.artwork=kind;
     full.alt=label+' de '+state.store.name;
     full.width=img.naturalWidth;
     full.height=img.naturalHeight;
     full.src=img.currentSrc||img.src;
     viewer.showModal();
 }
 function openPhotoActions({kind,label,img,path,editable}){
   if(storeBusy)return;
   const dialog=el('dialog','mw-filter-dialog mw-photo-options');
   const heading=el('h2','',label);
   heading.id='merchantPhotoOptionsTitle';
   dialog.setAttribute('aria-labelledby',heading.id);
   const header=el('header');
   const close=el('button','mw-icon');
   close.type='button';
   close.innerHTML=icon('close');
   close.setAttribute('aria-label','Fechar opções');
   close.onclick=()=>dialog.close();
   header.append(heading,close);
   dialog.append(header);
   function action(label,glyph,handler){
     const button=el('button','mw-photo-option');
     button.type='button';
     button.innerHTML=icon(glyph);
     button.append(document.createTextNode(label));
     button.onclick=()=>{dialog.close();handler();};
     dialog.append(button);
   }
   if(!img.hidden&&img.naturalWidth)action('Ver fotografia','eye',()=>viewArtwork({img,label,kind}));
   if(editable)action(path||!img.hidden?'Alterar fotografia':'Adicionar fotografia','image',()=>{
     const input=$('merchantStorePhotoFile');
     input.value='';
     const storeId=state.store.id;
     input.onchange=async()=>{
       const file=input.files[0];
       if(!file||state.store?.id!==storeId)return;
       if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5242880){
         profileNotice('Escolhe JPG, PNG ou WebP até 5 MB.');
         return;
       }
       if(await previewPhoto(file,label,kind)&&state.store?.id===storeId)void saveStorePhoto(file,kind);
     };
     input.click();
   });
   if(editable&&path)action('Remover fotografia','trash',async()=>{
     const storeId=state.store.id;
     if(await confirmAction('Remover fotografia?','A fotografia deixa de aparecer na loja.','Remover')&&state.store?.id===storeId)saveStorePhoto(null,kind);
   });
   if(dialog.children.length===1)dialog.append(el('p','mw-muted','Fotografia indisponível.'));
   dialog.onclose=()=>dialog.remove();
   document.body.append(dialog);
   dialog.showModal();
 }
 async function saveStorePhoto(file,kind='avatar'){
   const store=state.store;
   if(storeBusy||!canPrepareStore(store)||file===undefined)return;
   const extension=file&&{'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file.type];
   if(file&&(!extension||file.size<1||file.size>5242880)){
     profileNotice('Escolhe JPG, PNG ou WebP até 5 MB.');
     return;
   }
   if(!navigator.onLine){profileNotice('Sem ligação. Tenta novamente quando estiveres online.');return;}
   storeBusy=true;
   const activeButton=kind==='cover' ? $('merchantStoreBanner') : $('merchantStoreLogo');
   setButtonBusy(activeButton,true);
   activeButton.disabled=true;
   let uploadedPath=null;
   let saved=false;
   try{
     let path=null;
     if(file){
       const image=await preparePhoto(file,kind==='cover'?1600:768);
       const imageExtension={'image/webp':'webp','image/png':'png'}[image.type];
       if(!imageExtension||image.size>5242880)throw new Error('Fotografia inválida.');
       const {data:{user},error}=await platform.auth.getUser();
       if(error||!user)throw error||Error();
       if(state.store?.id!==store.id)return;
       path=[user.id,store.id,store.id,crypto.randomUUID()+'.'+imageExtension].join('/');
       const {error:uploadError}=await platform.storage.from('kg-product-images').upload(path,image,{upsert:false,contentType:image.type});
       if(uploadError)throw uploadError;
       uploadedPath=path;
     }
     if(state.store?.id!==store.id)return;
     const document={name:store.name,whatsapp_e164:store.whatsapp_e164,opening_hours:store.opening_hours||[]};
     for(const field of ['description','location','address','service_area','logo_path','banner_path'])document[field]=store[field]||null;
     document[kind==='cover'?'banner_path':'logo_path']=path;
     const {data,error}=await platform.rpc('kg_save_store_settings',{p_store_id:store.id,p_expected_updated_at:store.updated_at,p_document:document});
     if(error)throw error;
     saved=true;
     if(state.store?.id!==store.id)return;
     state.store=data;
     storeAssets.logo_path=data.logo_path||null;
     storeAssets.banner_path=data.banner_path||null;
     onStoreChanged(data);
     renderProfile();
     profileSaved(file?'Fotografia '+(kind==='cover'?'de capa':'de perfil')+' atualizada.':'Fotografia '+(kind==='cover'?'de capa':'de perfil')+' removida.');
     await onChanged();
   }catch(error){
     // Uma resposta confirmada não se torna uma falha de gravação por erro de atualização.
     if(saved){
       if(state.store?.id===store.id&&!view.hidden)profileNotice('Fotografia guardada. Não foi possível atualizar o catálogo.');
       return;
     }
     let cleanupFailed=false;
     if(uploadedPath){
       try{
         const {error:cleanupError}=await platform.storage.from('kg-product-images').remove([uploadedPath]);
         cleanupFailed=Boolean(cleanupError);
       }catch{
         cleanupFailed=true;
       }
     }
     if(state.store?.id===store.id)profileNotice(error?.code==='40001'?'A loja mudou noutra sessão. Atualiza e tenta novamente.':cleanupFailed?'Não foi possível guardar a fotografia e o envio temporário não pôde ser removido. Contacta o apoio.':'Não foi possível guardar a fotografia. Verifica a ligação e tenta novamente.');
   }finally{
     storeBusy=false;
     syncStorePhotoButton();
     setButtonBusy(activeButton,false);
   }
 }
 form.addEventListener('invalid',event=>{const group=event.target.closest('details');if(group)group.open=true;},true);
 form.onsubmit=async e=>{e.preventDefault();if(storeBusy||!canPrepareStore(state.store))return;if(!navigator.onLine){notice($('merchantStoreSaveNotice'),'Sem ligação. As alterações continuam aqui.');return;}const doc=Object.fromEntries(new FormData(form));const document={...Object.fromEntries(['name','description','whatsapp_e164','location','address','service_area'].map(key=>[key,doc[key]||''])),logo_path:storeAssets.logo_path||null,banner_path:storeAssets.banner_path||null,opening_hours:storeHoursDocument(state.store.opening_hours,hoursDirty,Array.from({length:7},(_,day)=>({day,closed:!form.elements['day-'+day].checked,open:form.elements['open-'+day].value,close:form.elements['close-'+day].value})))};document.whatsapp_e164='+'+document.whatsapp_e164.replace(/\D/g,'');storeBusy=true;$('merchantSaveStore').disabled=true;setButtonBusy($('merchantSaveStore'),true);showSpinner($('merchantStoreSaveNotice'));try{const {data,error}=await platform.rpc('kg_save_store_settings',{p_store_id:state.store.id,p_expected_updated_at:state.store.updated_at,p_document:document});if(error)throw error;state.store=data;renderSidebarIdentity();onStoreChanged(data);storeDirty=false;hoursDirty=false;storeEditor.close();renderProfile();profileSaved('Loja atualizada.');await onChanged();}catch(error){notice($('merchantStoreSaveNotice'),error.code==='40001'?'A loja mudou noutra sessão. Copia as tuas alterações antes de atualizar.':'Não foi possível confirmar a gravação. Os dados continuam aqui. Atualiza a loja antes de tentar novamente.');}finally{
   storeBusy=false;
   syncStorePhotoButton();
   setButtonBusy($('merchantSaveStore'),false);
   $('merchantSaveStore').disabled=false;
 }};
 $('btnOpenNewProductModal').onclick=()=>composer.open();
 function online(){const offline=!navigator.onLine;notice($('merchantOffline'),offline?'Sem ligação. Podes consultar os dados carregados; as alterações exigem ligação.':'');}window.addEventListener('offline',online);window.addEventListener('online',online);
 async function canLeave(){if(storeBusy)return false;if(categoryEditor.open&&!await closeCategoryEditor())return false;if(!await composer.close())return false;if(storeDirty&&!await confirmAction('Sair sem guardar?','As configurações da loja ainda não foram guardadas.','Descartar'))return false;storeDirty=false;return true;}
 function reset(){clearTimeout(debounce);generation++;if(categoryEditor.open)categoryEditor.close();if(storeEditor.open)storeEditor.close();summary.reset();rows=[];activityRequest++;productActivityRequest++;selectedProductId='';setActivityPeriod(7,false);productPeriod.textContent='Últimos 7 dias';productList.replaceChildren();productDetail.replaceChildren();productDetail.hidden=true;storeDirty=false;hoursDirty=false;storeBusy=false;offset=0;tab='resumo';syncHeader('resumo');body.dataset.activeTab='resumo';nav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-current',b.dataset.destination==='resumo'?'page':'false'));closeMenu();$('merchantProductsList').replaceChildren();$('merchantActivityList').replaceChildren();$('merchantActivityChart').replaceChildren();$('merchantStoreLogo').replaceChildren();$('merchantOpeningHours').replaceChildren();Object.assign(filters,{q:'',status:'all',category:'',min:'',max:'',sort:'recent'});$('merchantSearch').value='';renderFilters();form.reset();body.querySelectorAll('[data-mw]').forEach(n=>n.hidden=n.dataset.mw!=='resumo');}
 window.addEventListener('beforeunload',e=>{if(!view.hidden&&(storeDirty||storeBusy)){e.preventDefault();e.returnValue='';}});
 async function revealProduct(id){
   Object.assign(filters,{q:'',status:'all',category:'',min:'',max:'',sort:'recent'});
   $('merchantSearch').value='';
   renderFilters();
   await switchTab('produtos');
   await loadProducts(true);
   const row=$('merchantProductsList').querySelector('[data-product-id="'+CSS.escape(id)+'"]');
   row?.scrollIntoView({block:'nearest'});
   row?.querySelector('.mw-product-entry')?.focus({preventScroll:true});
 }
 renderFilters();switchTab('resumo');online();return{load,loadProducts,canLeave,reset,switchTab,revealProduct,restoreQuickEditFocus,syncStoreStatus:summary.syncStatus,isDirty:()=>storeDirty};
}
