import fs from 'node:fs';

const fixture = function () {
  const stores = [
    {id:'82040807-07b8-4d39-a188-6f36259da1e1',name:'Casa & Estilo',slug:'casa-estilo',status:'approved',is_open:true,is_test:true,location:'Chongoene · Centro',whatsapp_e164:'+258841234567',opening_hours:[],description:'Artigos para casa.'},
    {id:'d84c175d-39b9-4d65-bea2-16a86ab7e3d1',name:'Mercearia do Bairro',slug:'mercearia-do-bairro',status:'approved',is_open:false,is_test:true,location:'Chongoene · Escola',whatsapp_e164:'+258841234568',opening_hours:[],description:'Produtos essenciais.'},
    {id:'92040807-07b8-4d39-a188-6f36259da1e1',name:'Loja em preparação',slug:'loja-em-preparacao',status:'pending',is_open:false,is_test:true,location:'Chongoene',opening_hours:[]},
    {id:'aa040807-07b8-4d39-a188-6f36259da1e1',name:'Loja sem fotografia',slug:'loja-sem-fotografia',status:'approved',is_open:false,is_test:true,location:'Chongoene · Centro',opening_hours:[]}
  ];
  const json = (data,status=200) => new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
  const original = fetch.bind(window);
  window.fetch = async (input,options={}) => {
    const url = new URL(typeof input==='string'?input:input.url,location.href);
    if(!url.hostname.endsWith('.supabase.co'))return original(input,options);
    if(url.pathname==='/rest/v1/kg_stores'){
      let rows=stores.filter(store=>store.status==='approved');
      const selected=url.searchParams.get('id')||'';
      const ids=selected.match(/^in\.\((.*)\)$/)?.[1]?.split(',')||[];
      if(ids.length)rows=rows.filter(store=>ids.includes(store.id));
      else if(selected.startsWith('eq.'))rows=rows.filter(store=>store.id===selected.slice(3));
      return json(rows);
    }
    if(url.pathname==='/rest/v1/kg_products'||url.pathname==='/rest/v1/kg_categories')return json([]);
    if(url.pathname.endsWith('/rpc/kg_search_catalogue'))return json({ids:[],categories:[],total:0});
    if(url.pathname.endsWith('/rpc/kg_current_account_terms'))return json({accepted:true,version:'qa'});
    if(url.pathname.startsWith('/rest/v1/'))return json([]);
    if(url.pathname.startsWith('/auth/v1/'))return json({message:'No QA session'},401);
    return json({});
  };
};

let html=fs.readFileSync('dist/index.html','utf8');
html=html.replace('<head>','<head><script>('+fixture.toString()+')();</script>');
fs.writeFileSync('dist/public-store-qa.html',html);
console.log('Public store status fixture prepared.');
