import {readTheme} from './settings-domain.js';
export function applyTheme(value,persist=true){
 if(!['auto','light','dark'].includes(value))return;
 let persisted=true;
 if(persist){try{localStorage.setItem('kamby:theme',value);}catch{persisted=false;}}
 document.documentElement.dataset.theme=value;
 const dark=value==='dark'||(value==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);
 document.documentElement.style.colorScheme=dark?'dark':'light';
 document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#111113':'#F6F7F9');
 return persisted;
}
let theme='auto';try{theme=readTheme(localStorage);}catch{}
applyTheme(theme,false);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{const value=document.documentElement.dataset.theme;if(value==='auto')applyTheme('auto',false);});
window.addEventListener('storage',event=>{
 if(event.key!=='kamby:theme'&&event.key!==null)return;
 try {
  // Ignore sessionStorage and preserve the in-memory choice if persistence is unavailable.
  const storage=localStorage;
  if(event.storageArea!==storage)return;
  const value=storage.getItem('kamby:theme');
  applyTheme(['auto','light','dark'].includes(value)?value:'auto',false);
 } catch { /* Do not reset a valid appearance on an inaccessible storage area. */ }
});
