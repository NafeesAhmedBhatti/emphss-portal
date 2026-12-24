// Only used to restrict which explicit grant an admin may assign.
export function allowedFeeGrant(role: string) {
  switch (role.trim().toLowerCase()) {
    case "principal":
      return "PRINCIPAL_READ";
    case "office & administrative staff":
    case "record section":
      return "RECORD_SECTION_READ";
    case "accountant (fee section)":
    case "accountant":
    case "fee section":
      return "FEE_RECORD";
    default:
      return null;
  }
}
