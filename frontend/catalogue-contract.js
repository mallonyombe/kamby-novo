import {catalogueConfig} from './catalogue-config.js';
export {baselineCataloguePath} from './commerce-domain.js';
let readiness;
export async function probeEditorContract(fetcher, {signal} = {}) {
 const response=await fetcher(catalogueConfig.supabaseUrl+'/rest/v1/kg_products?select=moderation_status&limit=0',{
  headers:{apikey:catalogueConfig.publishableKey,Authorization:'Bearer '+catalogueConfig.publishableKey,Accept:'application/json'},cache:'no-store',signal
 });
 if(response.ok)return true;
 if(response.status===400){const body=await response.json();if(['42703','PGRST204'].includes(body.code))return false;}
 throw new Error('Não foi possível verificar a compatibilidade do catálogo.');
}
export function editorContractReady(){
 if(!readiness){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),5000);
  readiness=probeEditorContract(fetch,{signal:controller.signal}).catch(error=>{readiness=null;throw error;}).finally(()=>clearTimeout(timer));
 }
 return readiness;
}
