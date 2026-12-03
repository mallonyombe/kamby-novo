import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const composer=readFileSync(new URL('../frontend/product-composer.js',import.meta.url),'utf8');
const workspace=readFileSync(new URL('../frontend/merchant-workspace.js',import.meta.url),'utf8');

test('product editor uses an accessible custom picker for assigned categories',()=>{
 assert.match(composer,/id='editorCategorySearch'/);
 assert.match(composer,/categorySearchKey\(categorySearch\.value\.trim\(\)\)/);
 assert.match(composer,/aria-pressed/);
 assert.match(composer,/categoryPicker\.showModal\(\)/);
 assert.match(composer,/categoryTrigger\.focus\(\{preventScroll:true\}\)/);
 const start=composer.indexOf('function paintCategories(){');
 const end=composer.indexOf('\n }',start);
 assert.ok(start>=0&&end>start,'category option renderer should be available');
 const select={options:[],value:'broad-tech',replaceChildren(...options){this.options=options;}};
 const paint=new Function(
  'categorySelect','categories','model','Option','syncCategoryControl',
  `${composer.slice(start,end+3)};return paintCategories;`
 )(
  select,
  [{id:'broad-home',name:'Casa e jardim'},{id:'broad-tech',name:'Tecnologia'}],
  {category_id:'broad-tech'},
  function Option(label,value){this.label=label;this.value=value;},
  ()=>{}
 );
 paint();
 assert.deepEqual(select.options.map(option=>option.label),['Selecionar categoria…','Casa e jardim','Tecnologia']);
 assert.equal(select.value,'broad-tech');
});

test('store category settings show a flat list of accessible category toggles',()=>{
 assert.doesNotMatch(workspace,/merchantCategorySearch|categoryGroupExpansion|mw-category-group/);
 assert.match(workspace,/from\('kg_categories'\)\.select\('id,name'\)\.eq\('is_active',true\)/);
 assert.match(workspace,/platform\.rpc\('kg_set_store_categories'/);
 assert.match(workspace,/for\(const category of storeCategoryRows\)/);
 assert.match(workspace,/setAttribute\('role','switch'\)/);
 assert.match(workspace,/Vender '\+category\.name\+' nesta loja/);
});

test('product categories are active and variants are added manually',()=>{
 assert.match(composer,/category:kg_categories!inner\(id,name,is_active\)/);
 assert.match(composer,/\.eq\('category\.is_active',true\)/);
 assert.doesNotMatch(composer,/editorVariantPresetAxis|editorVariantPresetOptions|editorVariantPresets|Sugestões por tipo/);
 assert.match(composer,/q\('editorAddVariant'\)\.onclick=\(\)=>addVariant\(\)/);
 assert.match(composer,/function addVariant\(name=''\)/);
});
