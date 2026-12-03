import {createAccountSessionEvents,createAccountRequests,verifiedAccountIdentity} from './account-session-events.js';
import {bindAccountAuth} from './account-auth.js';
import {ensureAccountTerms} from './account-terms.js';
import { loadAccountProfile } from './account-registration.js';
import {sellerDraft} from './seller-draft.js';
import {openSellerSetup as showSellerSetup} from './seller-setup.js';
import {bindSignOut,confirmAction,el,icon,showFeedback} from './merchant-ui.js';
import {canPrepareStore} from './merchant-domain.js';
import {setButtonBusy,showSpinner,showSkeleton} from "./loading.js";
import { catalogueConfig, platform, consumePasswordRecovery } from './platform.js';
import { loadAccountAccess } from './account-access.js';
import { parsePriceMinor, initials } from './merchant-domain.js';
import { fetchAllPages } from './search-engine.js';
import { setupProductComposer } from './product-composer.js';
import { setupWorkspace } from './merchant-workspace.js';
import { setupSettings } from './settings.js';

export function setupMerchant(hooks) {
  const byId = id => document.getElementById(id);
  const view = byId('viewMerchant');
  const state = { user:null, profile:null, access:null, phase:'loading', stores:[], store:null, products:[], accountRequest:0, panelRequest:0, busy:false };
  let settings=null;
  const observeAccountSession=createAccountSessionEvents();
  const formatter = new Intl.NumberFormat('pt-MZ', { maximumFractionDigits:0 });
  const text = (id,value) => { byId(id).textContent = value; };
  function message(id, value) { const el=byId(id); el.textContent=value; el.hidden=!value; }
  function publicImage(value) {
    try { const url=new URL(value); return ['http:','https:'].includes(url.protocol) ? url.href : ''; } catch { return ''; }
  }
  function renderProfile() {
    text('profileCartCountSub', hooks.cartCount() + (hooks.cartCount()===1 ? ' artigo guardado' : ' artigos guardados'));
    byId('profileLoginForm').hidden=Boolean(state.user);
    byId('btnAccountSignOut').hidden=!state.user;
    if (!state.user) {
      text('profileAvatar','K'); text('profileName','Visitante');
      text('profileContact','O teu carrinho fica guardado neste dispositivo.');
      text('profileLocation','');byId('profileLocation').hidden=true;
    }
    const container=byId('profileMerchantStores'); container.replaceChildren();
    byId('profileMerchantAccess').hidden=!state.user || !state.access?.merchant || state.phase!=='ready' || !navigator.onLine;
    if(state.access?.sellerOnboarding){
      const action=el('button','profile-menu-item');
      action.type='button';
      action.innerHTML=icon('store');
      action.append(el('span','profile-menu-label','Configurar loja'));
      action.onclick=()=>openSellerSetup();
      container.append(action);
    }
    state.stores.forEach(store => {
      const banner=document.createElement('button'); banner.type='button'; banner.className='merchant-access-banner';
      const meta=document.createElement('div');
      const name=document.createElement('h3'); name.textContent=store.name;
      const location=document.createElement('p'); location.textContent=({draft:'Em preparação',pending:'Em preparação',suspended:'Suspensa',closed:'Encerrada'}[store.status]||store.location||'A tua loja no Kamby');
      meta.append(name,location);
      const action=document.createElement('span'); action.className='btn-enter-merchant';
      action.textContent=['draft','pending'].includes(store.status)?'Preparar':'Gerir';
      banner.setAttribute('aria-label',action.textContent+' '+store.name);
      banner.addEventListener('click',async()=>{if(banner.disabled)return;banner.disabled=true;setButtonBusy(banner,true);try{await openMerchant(store.id);}finally{setButtonBusy(banner,false);banner.disabled=false;}});
      banner.append(meta,action); container.appendChild(banner);
    });
    if(state.phase==='loading'){showSkeleton(byId('profileName'));showSkeleton(byId('profileContact'));showSkeleton(byId('profileAvatar'),'image');}
    settings?.sync();
  }

  function openSellerSetup(store=null,updateHistory=true){
    if(!state.user||(!store&&!state.access?.sellerOnboarding)||!navigator.onLine)return;
    const userId=state.user.id;
    showSellerSetup({
      platform,store,userId,isCurrent:()=>state.user?.id===userId,
      onClose:()=>{if(!updateHistory&&view.hidden&&location.hash.startsWith('#lojista/'))hooks.navigate('perfil');},
      onReady:id=>void openMerchant(id,updateHistory,true,userId)
    });
  }

  const accountReads=createAccountRequests(state,performLoadAccount);
  const loadAccount=accountReads.load;
  function ensureAccountLoaded() {
    const pending=accountReads.pending();
    if(pending) return pending;
    if(state.user&&state.phase==='ready') return Promise.resolve();
    return loadAccount();
  }
  async function performLoadAccount(request) {
    try {
      const user=await verifiedAccountIdentity(platform);
      if(request!==state.accountRequest)return;
      if(!user) {
        if(request!==state.accountRequest) return;
        state.user=null;state.access=null; state.profile=null;state.phase='guest'; state.stores=[]; renderProfile();
        if(!view.hidden) closeMerchant();
        return;
      }
      const accepted=await ensureAccountTerms(platform, async()=>{
        const result=await platform.auth.signOut({scope:'local'});
        if(result.error)throw result.error;
      }, {isCurrent:()=>request===state.accountRequest});
      if(request!==state.accountRequest)return;
      if(!accepted){
        state.user=null;state.access=null;state.profile=null;state.phase='guest';state.stores=[];
        renderProfile();
        return;
      }
      const [profileResult,accountResult]=await Promise.all([
        loadAccountProfile(platform, user),
        loadAccountAccess(platform,user.id)
      ]);
      if(request!==state.accountRequest) return;
      state.user=user;state.profile=profileResult.data||null;state.phase='ready'; state.stores=accountResult.stores;state.access=accountResult.access;
      renderProfile();
      const name=profileResult.data?.display_name || user.user_metadata?.display_name || user.user_metadata?.full_name || 'A tua conta';
      text('profileName',name); text('profileAvatar',initials(name));
      text('profileContact',user.phone ? '+'+user.phone.replace(/^\+/, '') : (/@kamby\.invalid$/i.test(user.email || '') ? '' : user.email || ''));
      text('profileLocation',profileResult.data?.location || ''); byId('profileLocation').hidden=!profileResult.data?.location;settings?.sync();
      message('profileNotice',profileResult.error ? 'Não foi possível carregar todos os dados da conta. Tenta novamente.' : '');
      if(state.store && !state.stores.some(store=>store.id===state.store.id) && !view.hidden) closeMerchant();
    } catch (_error) {
      if(request!==state.accountRequest) return;
      state.user=null;state.access=null; state.profile=null;state.phase=_error?.code==='user_banned'?'suspended':navigator.onLine?'error':'offline'; state.stores=[]; renderProfile();
      message('profileNotice',state.phase==='suspended'?'A conta está suspensa. Contacta a equipa Kamby.':navigator.onLine?'Não foi possível verificar a sessão. Volta a entrar para continuar.':'Sem ligação. Podes alterar a aparência; os dados da conta precisam de ligação.');
      if(!view.hidden) closeMerchant();
    }
  }

  bindAccountAuth({platform,catalogueConfig,loadAccount,waitForAccount:accountReads.pending,message});
  bindSignOut(() => platform.auth.signOut({scope:'local'}), () => {
    ++state.accountRequest; byId('sellerSetup')?.close();state.user=null;state.access=null;state.profile=null;state.phase='guest'; state.stores=[];settings?.clear();settings?.close(true); closeMerchant(false);purgeMerchant(); renderProfile();
  });

  const dialog=byId('clearLocalDataDialog');
  const clearLocalSession=()=>dialog.showModal();
  byId('btnClearLocalData').addEventListener('click',clearLocalSession);
  byId('btnCancelLocalClear').addEventListener('click',()=>dialog.close());
  byId('btnConfirmLocalClear').addEventListener('click',async()=>{
    try { await hooks.clearLocalData(); dialog.close(); renderProfile(); message('settingsScreenNotice','Dados locais limpos.'); }
    catch { dialog.close(); message('settingsScreenNotice','Não foi possível limpar os dados neste dispositivo.'); }
  });
  window.clearLocalSession=clearLocalSession;

  function storeState() {
    const store=state.store;if(!store)return;
    text('merchantStoreName',store.name);text('merchantStoreLocation',store.location||'');text('merchantStoreContact',store.whatsapp_e164||'');
    const button=byId('btnToggleStoreStatus');
    button.textContent=store.is_open?'Pausar pedidos':'Retomar pedidos';
    button.disabled=state.busy||store.status!=='approved';
    button.removeAttribute('aria-pressed');
    setButtonBusy(button,state.busy);
    workspace.syncStoreStatus();
  }
  const composer=setupProductComposer({getStore:()=>view.hidden?null:state.store,getDraftOwner:()=>state.phase==='ready'?state.user?.id:null,onPublished:async(id,storeId,{newPublication,quickEdit})=>{
    await hooks.catalogueChanged(id);
    if(view.hidden||state.store?.id!==storeId)return;
    if(newPublication)await workspace.revealProduct(id);
    else {
      const refreshed=await workspace.load();
      if(quickEdit&&state.store?.id===storeId)return workspace.restoreQuickEditFocus(id,refreshed);
    }
  },onFeedback:copy=>showFeedback(copy)});
  const workspace=setupWorkspace({state,composer,onTerms:store=>openSellerSetup(store),onChanged:hooks.catalogueChanged,onStoreChanged:store=>{state.stores=state.stores.map(s=>s.id===store.id?store:s);storeState();renderProfile();}});
  const loadMerchantData=()=>workspace.load();

  async function openMerchant(storeId,updateHistory=true,termsVerified=false,expectedUser=null) {
    const entry=location.hash;
    await loadAccount();
    if(location.hash!==entry||(expectedUser&&expectedUser!==state.user?.id))return false;
    const store=state.stores.find(item=>item.id===storeId);
    if(!state.user || !store) { hooks.navigate('perfil');await loadAccount();message('profileNotice',state.user?'Esta conta não tem acesso a esta loja.':'Inicia sessão para aceder à tua loja.');return false; }
    if(!view.hidden&&state.store?.id===store.id){return true;}
    if(!termsVerified&&['draft','pending'].includes(store.status)){
      openSellerSetup(store,updateHistory);
      return false;
    }
    workspace.reset();hooks.openSubscreen();state.store=store;view.hidden=false;view.classList.add('active');view.scrollTop=0;
    document.title=store.name+' · Gestão · Kamby';storeState();message('merchantFeedback','');
    if(!canPrepareStore(store)) message('merchantFeedback','A gestão desta loja está indisponível. Contacta a administração.');
    if(updateHistory) history.pushState({kambyMerchant:true},'','#lojista/'+encodeURIComponent(store.id));
    await loadMerchantData();return true;
  }
  function closeMerchant(updateHistory=true) {
    if(view.hidden) return;
    composer.close(true);
    ++state.panelRequest;view.hidden=true;view.classList.remove('active');hooks.closeSubscreen();
    document.title='Definições · Kamby';
    if(updateHistory) history.replaceState(null,'','#definicoes');
  }
  function purgeMerchant(){workspace.reset();state.store=null;state.products=[];byId('merchantProductsList').replaceChildren();for(const id of ['merchantStoreName','merchantStoreLocation','merchantStoreContact','merchantCatalogCount','merchantFeedback'])byId(id).textContent='';byId('accountIdentity').value='';composer.clear();}
  byId('btnBackFromMerchant').addEventListener('click',async()=>{
    if(!await workspace.canLeave())return;
    if(history.state?.kambyMerchant) history.back();else closeMerchant();
  });
  byId('btnRefreshMerchant').addEventListener('click',async()=>{
    const button=byId('btnRefreshMerchant');if(button.disabled)return;
    if(!await workspace.canLeave())return;
    button.disabled=true;setButtonBusy(button,true);
    try{
      const id=state.store?.id;await loadAccount();
      const fresh=state.stores.find(store=>store.id===id);
      if(!fresh || view.hidden)return;
      state.store=fresh;storeState();message('merchantFeedback','');await loadMerchantData();
    }catch{showFeedback('Não foi possível atualizar a loja. Tenta novamente.',{tone:'error'});}
    finally{setButtonBusy(button,false);button.disabled=false;}
  });
  byId('btnToggleStoreStatus').addEventListener('click',async()=>{
    if(state.busy || !state.store || state.store.status!=='approved') return;
    const store=state.store;
    const opening=!store.is_open;
    const label=opening?'Retomar pedidos':'Pausar pedidos';
    if(!await confirmAction(label+'?',opening?'Os clientes voltam a poder enviar pedidos durante o teu horário.':'A página da loja continua visível. Os clientes podem guardar produtos no carrinho enquanto os pedidos estão pausados.',label))return;
    if(state.busy||view.hidden||state.store?.id!==store.id||state.store.is_open!==store.is_open)return;
    state.busy=true;
    storeState();
    try {
      const {data,error}=await platform.from('kg_stores').update({is_open:opening}).eq('id',store.id).eq('updated_at',store.updated_at).select('*').single();
      if(error)throw error;
      if(state.store?.id!==store.id||view.hidden)return;
      state.store=data;
      state.stores=state.stores.map(entry=>entry.id===data.id?data:entry);
      renderProfile();
      showFeedback(data.is_open?'Pedidos retomados.':'Pedidos pausados.');
      await hooks.catalogueChanged();
    }catch{
      if(state.store?.id===store.id&&!view.hidden)showFeedback('Não foi possível alterar a recepção de pedidos. Tenta novamente.',{tone:'error'});
    }finally{
      state.busy=false;
      storeState();
    }
  });
  settings=setupSettings({openSellerSetup,savedProducts:hooks.savedProducts,renderProductCard:hooks.renderProductCard,getAccount:()=>state,loadAccount,openSubscreen:hooks.openSubscreen,closeSubscreen:hooks.closeSubscreen,navigate:hooks.navigate});
  platform.auth.onAuthStateChange((event,session)=>{
  // O arranque já lê a sessão. O evento inicial não invalida essa leitura.
  const change=observeAccountSession(event,session,state.user?.id);
  if(change.initial) return;
  if(change.invalidate) ++state.accountRequest;
  if(change.reset){if(state.user)sellerDraft(state.user.id).clear();byId('sellerSetup')?.close();state.user=null;state.access=null;state.profile=null;state.phase='guest';state.stores=[];settings.clear();settings.close(true);closeMerchant(false);purgeMerchant();renderProfile();}setTimeout(async()=>{if(change.invalidate)await loadAccount();else if(event==='USER_UPDATED'||event==='PASSWORD_RECOVERY'){const pending=accountReads.pending();if(pending)await pending;await loadAccount();}else{await accountReads.refreshIfStale();}if(event==='PASSWORD_RECOVERY'){const userId=consumePasswordRecovery();if(userId) await settings.recovery(userId);}},0);});
  window.addEventListener('kamby:cart-updated',renderProfile);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&state.user&&state.phase==='ready')void accountReads.refreshIfStale();
  });
  renderProfile(); loadAccount();
  return { renderProfile, loadAccount, ensureAccountLoaded, open:openMerchant, close:closeMerchant, isOpen:()=>!view.hidden, currentRoute:()=>!view.hidden&&state.store?'#lojista/'+encodeURIComponent(state.store.id):null, canLeave:workspace.canLeave, settings };
}
