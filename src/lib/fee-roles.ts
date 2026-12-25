// Delegates can use the fee register but cannot transfer management.
export function managesFeeGrants(id:string,permission:string,managerId:string){
  return permission==="FEE_RECORD" && !!id && id===managerId;
}
