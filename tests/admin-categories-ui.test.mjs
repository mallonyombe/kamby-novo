import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const adminJs=readFileSync(new URL('../frontend/admin.js',import.meta.url),'utf8');
const adminCss=readFileSync(new URL('../frontend/admin.css',import.meta.url),'utf8');
const listingStart=adminJs.indexOf('async function listing(');
const listingEnd=adminJs.indexOf('\nfunction renderRow(',listingStart);
assert.ok(listingStart>=0&&listingEnd>listingStart,'admin listing implementation should be available');
const listingSource=adminJs.slice(listingStart,listingEnd);
const routeStart=adminJs.indexOf('function showRouteHeader(');
const routeEnd=adminJs.indexOf('\nlet edgeStart;',routeStart);
assert.ok(routeStart>=0&&routeEnd>routeStart,'route heading implementation should be available');
const routeSource=adminJs.slice(routeStart,routeEnd);

function node(tag, className='', text='') {
 const attributes={};
 const children=[];
 return {
  tag,className,textContent:text,attributes,children,dataset:{},hidden:false,disabled:false,
  classList:{add(value){this.value=value;}},
  append(...items){children.push(...items);},
  replaceChildren(...items){children.splice(0,children.length,...items);},
  setAttribute(name,value){attributes[name]=value;},
  get lastElementChild(){return children.at(-1)||null;}
 };
}

async function renderCategoryListing() {
 const elements=[];
 const reads=[];
 const filters=[];
 const main=node('main');
 const primaryActions=node('div');
 const data={total:3,rows:[{id:'one',is_active:true,catalogue_group:'Bebidas'}]};
 const makeListing=Function(
  'configs','listSettings','sessionStorage','el','icon','button','$','bindListSearch',
  'listIcon','stateFilter','revision','adminListHeading','beginAdminLoad','read',
  'loadProductPreviews','renderRow','categoryRow','state','feedback','adminError','loadFailure',
  `${listingSource}; return listing;`
 );
 const listing=makeListing(
  {categories:{search:'Pesquisar categorias',filters:[['active','Ativas'],['inactive','Inativas'],['','Todas']]}},
  {get(){return null;},set(){}},
  {getItem(){return null;},removeItem(){}},
  (tag,className='',text='')=>{const item=node(tag,className,text);elements.push(item);return item;},
  ()=>'<svg></svg>',
  (text,className,onclick)=>Object.assign(node('button',className,text),{onclick}),
  ()=>primaryActions,
  ()=>{},
  (name,label)=>node('button',name,label),
  (choices,current,onApply)=>{filters.push({choices,current,onApply});return node('button','filter');},
  1,
  ()=>null,
  ()=>()=>{},
  async(area,params)=>{reads.push({area,params});return data;},
  async rows=>rows,
  ()=>node('article'),
  row=>node('article','category-row',row.id),
  ()=>{},
  ()=>{},
  ()=>null,
  ()=>{}
 );
 await listing(main,'categories',1);
 return {elements,main,data,reads,filters};
}

function renderCategoryDetailHeading() {
 const context=node('div');
 const shell=node('div');
 const primaryTitle=node('h1');
 const primaryActions=node('div');
 const elements=[];
 const selectors={
  '#adminContext':context,
  '.admin-shell':shell,
  '#adminPrimaryTitle':primaryTitle,
  '#adminPrimaryActions':primaryActions
 };
 const showRouteHeader=Function(
  '$','areas','mobileAreas','can','el','icon','storeSectionTitles','storeNames',
  `${routeSource}; return showRouteHeader;`
 )(
  selector=>selectors[selector],
  [['categories','Categorias']],
  [],
  ()=>false,
  (tag,className='',text='')=>{const item=node(tag,className,text);elements.push(item);return item;},
  ()=>'<svg></svg>',
  {},
  new Map()
 );
 showRouteHeader('categories','category-id','resumo');
 return context.children[0].children[1];
}

function blockAt(source, openingBrace) {
 let depth=0;
 for(let index=openingBrace;index<source.length;index++){
  if(source[index]==='{')depth++;
  if(source[index]==='}'&&--depth===0)return source.slice(openingBrace+1,index);
 }
 throw new Error('Unclosed CSS block');
}

function cssRule(source, selector) {
 const escaped=selector.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const match=new RegExp(`${escaped}\\s*\\{`).exec(source);
 assert.ok(match,`missing CSS rule for ${selector}`);
 return blockAt(source,match.index+match[0].lastIndexOf('{'));
}

function declarations(block) {
 return Object.fromEntries(block.split(';').map(part=>part.trim()).filter(Boolean).map(part=>{
  const separator=part.indexOf(':');
  return [part.slice(0,separator).trim(),part.slice(separator+1).trim()];
 }));
}

test('category search has a stable query name, disabled autocomplete, and an accessible name',async()=>{
 const {elements}=await renderCategoryListing();
 const input=elements.find(item=>item.tag==='input');
 assert.ok(input,'category listing should render a search input');
 assert.equal(input.name,'query');
 assert.equal(input.autocomplete,'off');
 assert.ok(input.attributes['aria-label']);
});

test('category result totals are announced through an atomic polite status',async()=>{
 const {elements,data}=await renderCategoryListing();
 const count=elements.find(item=>item.className==='list-meta');
 assert.ok(count,'category listing should render its result count');
 assert.equal(count.attributes.role,'status');
 assert.equal(count.attributes['aria-live'],'polite');
 assert.equal(count.attributes['aria-atomic'],'true');
 assert.match(count.textContent,new RegExp(`^${data.total}\\b`));
});

test('category listing defaults to active categories and keeps archived categories reachable',async()=>{
 const {reads,filters,elements}=await renderCategoryListing();
 assert.equal(reads[0].area,'categories');
 assert.equal(reads[0].params.p_state,'active');
 assert.equal(filters[0].current,'active');
 assert.deepEqual(filters[0].choices,[['active','Ativas'],['inactive','Inativas'],['','Todas']]);
 const list=elements.find(item=>item.className==='data-list admin-data-list admin-data-list--categories');
 assert.equal(list.children[0].children[0].textContent,'Categorias');
});

test('the general route-heading focus style covers category detail headings',()=>{
 const heading=renderCategoryDetailHeading();
 assert.equal(heading.tag,'h1');
 assert.equal(heading.tabIndex,-1);
 const rule=declarations(cssRule(adminCss,"h1[tabindex='-1']:focus-visible"));
 assert.ok(rule.outline,'focus-visible route heading needs an outline');
 assert.match(rule.outline,/[1-9]\d*(?:\.\d+)?(?:px|rem|em)\b/);
 assert.match(rule.outline,/\b(?:solid|dashed|dotted|double)\b/);
 const forcedMatch=/@media\s*\(\s*forced-colors\s*:\s*active\s*\)\s*\{/.exec(adminCss);
 assert.ok(forcedMatch,'route heading focus should remain visible in forced-colors mode');
 const forcedOpen=forcedMatch.index+forcedMatch[0].lastIndexOf('{');
 const forcedRule=declarations(cssRule(blockAt(adminCss,forcedOpen),"h1[tabindex='-1']:focus-visible"));
 assert.ok(forcedRule['outline-color']);
});

test('category group entrance animation is limited to users permitting motion',()=>{
 const motionMedia=[...adminCss.matchAll(/@media\s*\(\s*prefers-reduced-motion\s*:\s*no-preference\s*\)\s*\{/g)]
  .map(match=>{
   const openingBrace=match.index+match[0].lastIndexOf('{');
   return {start:openingBrace,end:openingBrace+blockAt(adminCss,openingBrace).length+1};
  });
 assert.ok(motionMedia.length,'category motion should use a no-preference media query');
 const groupRules=[...adminCss.matchAll(/\.category-group\s*\{([^{}]*)\}/g)]
  .filter(match=>Object.hasOwn(declarations(match[1]),'animation'));
 assert.ok(groupRules.length,'category groups should have entrance motion when permitted');
 assert.ok(groupRules.every(match=>motionMedia.some(({start,end})=>match.index>start&&match.index<end)),
  'category group animation must remain inside the no-preference query');
});
