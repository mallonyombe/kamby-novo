export function categorySearchKey(value){
  return value.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt').trim();
}
