import { operationalSession, feeChoices } from "./constants";
import { prisma } from "./prisma";

export async function defaultFeeSession() {
  const { currentSession } = await prisma.schoolSettings.findUniqueOrThrow({
    where:{id:"main"}, select:{currentSession:true},
  });
  return operationalSession(currentSession);
}
export async function feeSessionForWrite(requested?:string) {
  const active=await defaultFeeSession();
  const session=requested ?? active;
  return feeChoices(active).some(item=>item.value===session) ? session : null;
}
