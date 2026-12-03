export function createRecoveryLatch(){
 let userId=null;
 return {
  observe(event,session){
   const id=session?.user?.id || null;
   if(event==='PASSWORD_RECOVERY')userId=id;
   else if(event==='SIGNED_OUT'||(userId&&id&&userId!==id))userId=null;
  },
  consume(){const result=userId;userId=null;return result;}
 };
}
