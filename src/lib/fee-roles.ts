// Delegates can use the fee register but cannot transfer management.
export function managesFeeGrants(id:string,permission:string,managerId:string){
  return permission==="FEE_RECORD" && !!id && id===managerId;
}

export function canSendFeeUpdates(permission: string) {
  return (
    permission === "ADMIN" ||
    permission === "FEE_RECORD" ||
    permission === "RECORD_SECTION_READ"
  );
}
