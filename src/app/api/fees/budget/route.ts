import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson } from "@/lib/http";
import { getFeeRegisterAccess } from "@/lib/fee-register-authz";
import { isLocalFeeSandboxEnabled, readSandbox } from "@/lib/local-fee-sandbox";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  const access = await getFeeRegisterAccess(session);
  if (!access.ok) {
    return privateJson({ error: access.error }, { status: access.status });
  }

  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
    let manualHistoricalIncome = 0;
    let confirmedFeeCollections = 0;
    let feeReversals = 0;
    let totalExpenses = 0;

    for (const entry of sb.budgetEntries) {
      if (entry.entryType === "INCOME") {
        if (entry.source === "FEE_PAYMENT" || entry.source === "FEE_REVERSAL") {
          if (entry.amount >= 0) confirmedFeeCollections += entry.amount;
          else feeReversals += Math.abs(entry.amount);
        } else {
          manualHistoricalIncome += entry.amount;
        }
      } else if (entry.entryType === "EXPENSE") {
        totalExpenses += entry.amount;
      }
    }

    const netFeeCollections = confirmedFeeCollections - feeReversals;
    const totalIncome = manualHistoricalIncome + netFeeCollections;
    const netBalance = totalIncome - totalExpenses;

    return privateJson({
      self: access.actor,
      cutoverMonth: sb.cutoverMonth,
      totalRowCount: sb.budgetEntries.length,
      totals: {
        manualHistoricalIncome,
        confirmedFeeCollections,
        feeReversals,
        netFeeCollections,
        totalIncome,
        totalExpenses,
        netBalance,
      },
    });
  }

  // Production PostgreSQL server-side aggregation
  const [manualAgg, feePosAgg, feeNegAgg, expAgg, totalRowCount] =
    await Promise.all([
      prisma.financeEntry.aggregate({
        where: { entryType: "INCOME", NOT: { source: "FEE_REGISTER" } },
        _sum: { amount: true },
      }),
      prisma.financeEntry.aggregate({
        where: {
          entryType: "INCOME",
          source: "FEE_REGISTER",
          amount: { gte: 0 },
        },
        _sum: { amount: true },
      }),
      prisma.financeEntry.aggregate({
        where: {
          entryType: "INCOME",
          source: "FEE_REGISTER",
          amount: { lt: 0 },
        },
        _sum: { amount: true },
      }),
      prisma.financeEntry.aggregate({
        where: { entryType: "EXPENSE" },
        _sum: { amount: true },
      }),
      prisma.financeEntry.count(),
    ]);

  const manualHistoricalIncome = manualAgg._sum.amount || 0;
  const confirmedFeeCollections = feePosAgg._sum.amount || 0;
  const feeReversals = Math.abs(feeNegAgg._sum.amount || 0);
  const totalExpenses = expAgg._sum.amount || 0;
  const netFeeCollections = confirmedFeeCollections - feeReversals;
  const totalIncome = manualHistoricalIncome + netFeeCollections;
  const netBalance = totalIncome - totalExpenses;

  return privateJson({
    self: access.actor,
    cutoverMonth: new Date().toISOString().slice(0, 7),
    totalRowCount,
    totals: {
      manualHistoricalIncome,
      confirmedFeeCollections,
      feeReversals,
      netFeeCollections,
      totalIncome,
      totalExpenses,
      netBalance,
    },
  });
}
