import {editorContractReady} from './catalogue-contract.js';
export async function setupMerchant(hooks){
 // A network error is not proof of an old schema. Preserve the current account UI.
 const ready=await editorContractReady().catch(()=>true);
 const module=ready?await import('./merchant-advanced.js'):await import('./merchant-legacy.js');
 const controller=module.setupMerchant(hooks);
 return {...controller,canLeave:controller.canLeave||async function(){return true;}};
}
