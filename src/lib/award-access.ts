// Staff roles come from the verified profile. Finance access alone never grants marks access.
export function awardAccess(roleSummary: string) {
  const role = roleSummary.trim();
  if (/fee|accountant/i.test(role)) return "none";
  if (/principal|record|office|admin|monitor/i.test(role)) return "monitor";
  return "assigned";
}
