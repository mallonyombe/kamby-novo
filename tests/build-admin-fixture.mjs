import fs from 'node:fs';
const fixture=function(){
 const mode=new URLSearchParams(location.search).get('qa')||'',now=()=>new Date().toISOString();
 let termsAccepted=mode!=='terms';
 const user={id:'qa-admin',aud:'authenticated',role:'authenticated',email:'admin@example.invalid',app_metadata:{provider:'email'},user_metadata:{}};const token='eyJhbGciOiJIUzI1NiJ9.'+btoa(JSON.stringify({sub:user.id,role:'authenticated',aud:'authenticated',aal:'aal2',exp:Math.floor(Date.now()/1000)+3600}))+'.local-only';const session={access_token:token,refresh_token:'local-only',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,user};
 const memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,String(v)),removeItem:k=>memory.delete(k)};Object.defineProperty(window,'localStorage',{value:storage});Object.defineProperty(window,'sessionStorage',{value:{...storage}});storage.setItem('kamby:account',JSON.stringify(session));
 const permissions=['overview.read','stores.read','stores.write','stores.decide','stores.access','products.read','users.read','categories.read','moderation.read','analytics.read','system.read'];
 const stores=[{id:'82040807-07b8-4d39-a188-6f36259da1e1',name:'Casa & Estilo',status:'approved',is_test:true,location:'Chongoene · Centro',whatsapp_e164:'+258841234567',merchant_name:'Amélia Mondlane',product_count:5,description:'Artigos para casa e para o dia a dia.',created_at:now(),updated_at:now()},{id:'92040807-07b8-4d39-a188-6f36259da1e1',name:'Mercearia do Bairro',status:'pending',location:'Chongoene · Bairro da Escola',whatsapp_e164:'+258841234567',merchant_name:'Jorge Macamo',product_count:4,created_at:now(),updated_at:now()}];
 if(mode==='empty')stores.length=0; const events=[],members=[{user_id:'11111111-1111-4111-8111-111111111111',display_name:'Amélia Mondlane',active:true,joined_at:now(),created_at:now()}];
 const categories=[
  {id:'c1',name:'Alimentação e bebidas',products:1,is_active:true,is_preconfigured:true},
  {id:'c2',name:'Casa e jardim',products:0,is_active:true,is_preconfigured:true},
  {id:'c3',name:'Moda e calçado',products:0,is_active:true,is_preconfigured:true},
  {id:'c4',name:'Tecnologia',products:0,is_active:true,is_preconfigured:true}
 ];
  const products=[{id:'p1',title:'Ovos frescos',store_id:stores[0]?.id,store_name:stores[0]?.name,status:'published',moderation_status:'allowed',price_minor:67500,category_id:'c1',category_name:'Alimentação e bebidas',image_url:null,images:[],variants:[],created_at:now()}];
 const searchKey=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const reports=mode==='report'?[{id:'qa-report',reason:'Informação do catálogo por confirmar.',target_type:'store',target_id:stores[0].id,status:'open',created_at:now()}]:[];
 const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}}),original=fetch.bind(window);
 window.fetch=async(input,options={})=>{const url=new URL(typeof input==='string'?input:input.url,location.href);if(!url.hostname.endsWith('.supabase.co'))return original(input,options);let args={};try{args=JSON.parse(options.body||'{}');}catch{}const path=url.pathname;if(path==='/auth/v1/logout')return new Response(null,{status:204});if(path==='/auth/v1/user')return json({...user,factors:[{id:'totp-1',factor_type:'totp',status:'verified'}]});if(path.endsWith('/rpc/kg_current_account_terms'))return json({version:'qa',user_id:user.id,title:'Termos do ensaio',sections:[{title:'Conta',body:'Dados simulados.'}],accepted:termsAccepted});
 if(path.endsWith('/rpc/kg_accept_account_terms')){
  if(args.p_version!=='qa'||args.p_user_id!==user.id)return json({code:'40001'},409);
  termsAccepted=true;return new Response(null,{status:204});
 }
if(path.endsWith('/rpc/kg_admin_context'))return mode==='denied'?json({code:'42501',message:'Denied'},403):json({mfa_required:mode==='mfa',permissions:mode==='reader'?['stores.read']:permissions});if(path.endsWith('/rpc/kg_admin_store_write')){if(mode==='conflict')return json({code:'40001',message:'Conflict'},409);const store=stores.find(s=>s.id===args.p_store_id);if(store){if(args.p_operation==='decision')store.status=args.p_document.status;if(args.p_operation==='identity')Object.assign(store,args.p_document);if(args.p_operation==='access')Object.assign(members[0],args.p_document);store.updated_at=now();events.unshift({id:'decision',action:'admin.store.'+args.p_operation,actor_id:user.id,created_at:now(),metadata:{reason:args.p_reason}});return json(store);}stores.push({id:args.p_store_id,...args.p_document,status:'draft',created_at:now(),updated_at:now(),product_count:0});return json(stores.at(-1));}
 if(path.endsWith('/rpc/kg_admin_audience')&&mode!=='audience-error')return json({sessions:14,active_devices:10,returning_devices:3});
 if(path.endsWith('/rpc/kg_resolve_report')){const report=reports.find(item=>item.id===args.p_report_id);if(!report)return json({code:'P0002'},404);report.status=args.p_status;return json(null);}
 if(path.endsWith('/rpc/kg_set_category_active')){
  if(mode==='reader')return json({code:'42501'},403);
  const category=categories.find(row=>row.id===args.p_id);
  if(!category||category.is_active!==args.p_expected)return json({code:'40001'},409);
  if(!args.p_active&&category.products)return json({code:'23503'},409);
  category.is_active=args.p_active;
  return json(category.is_active);
 }
 if(path.endsWith('/rpc/kg_admin_detail')&&args.p_kind==='categories'){
  const category=categories.find(row=>row.id===args.p_id);
  const rows=products.filter(row=>row.category_id===category?.id);
  return category?json({record:category,total:rows.length,rows:rows.slice(args.p_offset||0,(args.p_offset||0)+30)}):json({code:'P0002'},404);
 }
 if(path.endsWith('/rpc/kg_admin_detail')&&args.p_kind==='users'){
  const member=members.find(row=>row.user_id===args.p_id);
  const related=member?.active?[{...stores[0],active:true}]:[];
  return member?json({record:{id:member.user_id,display_name:member.display_name,created_at:member.created_at},seller_active:related.length>0,total:related.length,rows:related.slice(args.p_offset||0,(args.p_offset||0)+30)}):json({code:'P0002'},404);
 }
 if(path==='/rest/v1/kg_products'){
  const selected=url.searchParams.get('id')||'';
  const ids=selected.match(/^in\.\((.*)\)$/)?.[1]?.split(',')||[];
  let rows=ids.length?products.filter(row=>ids.includes(row.id)):products;
  const storeId=url.searchParams.get('store_id')||'';
  if(storeId.startsWith('eq.'))rows=rows.filter(row=>row.store_id===storeId.slice(3));
  const productStatus=url.searchParams.get('status')||'';
  if(productStatus.startsWith('eq.'))rows=rows.filter(row=>row.status===productStatus.slice(3));
  return json(rows);
 }
 if(path.endsWith('/rpc/kg_admin_read')){if(mode==='error')return json({code:'XX000',message:'Service unavailable'},500);if(mode==='loading')return new Promise(()=>{});const area=args.p_area;if(area==='overview')return json({stores:stores.filter(s=>s.status==='approved').length,pending:stores.filter(s=>s.status==='pending').length,products:5,reports:reports.filter(r=>r.status==='open').length,as_of:now()});if(area==='moderation'){const rows=reports.filter(r=>!args.p_state||r.status===args.p_state);return json({rows,total:rows.length});}if(area==='stores'){const rows=stores.filter(s=>(!args.p_state||s.status===args.p_state)&&(!args.p_query||s.name.toLowerCase().includes(args.p_query.toLowerCase())));return json({rows,total:rows.length,as_of:now()});}if(area==='store'){const store=stores.find(s=>s.id===args.p_store_id);return store?json({store,members,products:[{id:'p1',title:'Caneca de cerâmica',price_minor:67500,status:'published',moderation_status:'allowed'}],reports:[],history:events,categories:[],as_of:now()}):json({code:'P0002'},404);}if(area==='users')return json({rows:[{id:members[0].user_id,display_name:members[0].display_name,stores:1,created_at:now()}],total:1});if(area==='products')return json({rows:[{id:'p1',title:'Caneca de cerâmica',store_name:stores[0]?.name,price_minor:67500,status:'published',moderation_status:'allowed',category_name:'Casa & Decoração'}],total:1});if(area==='categories'){
  const matches=categories.filter(row=>(!args.p_state||row.is_active===(args.p_state==='active'))
    &&searchKey(row.name+' '+(row.catalogue_group||'')).includes(searchKey(args.p_query||'')));
  return json({rows:matches.slice(args.p_offset,args.p_offset+30),total:matches.length});
 }if(area==='system')return json({rows:events.map(e=>({...e,resource_id:stores[0]?.id})),total:events.length});if(area==='analytics')return json({rows:Array.from({length:args.p_days||7},(_,i)=>({day:'2026-11-'+String(i+1).padStart(2,'0'),views:i%4,contacts:i%2})),days:args.p_days||7,as_of:now()});return json({rows:[],total:0});}return json({message:'Unmocked request'},400);};
};
let html=fs.readFileSync('dist/admin.html','utf8');html=html.replace('<head>','<head><script>('+fixture.toString()+')();</script>');fs.writeFileSync('dist/admin-qa.html',html);console.log('Isolated administration fixture prepared.');
