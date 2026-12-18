import { revalidatePath, revalidateTag } from "next/cache";

/**
 * Immediately purges the Admin Overview server cache and key dynamic admin routes
 * whenever any approval, registration, leave, fee, salary, or result mutation succeeds.
 */
export function invalidateAdminOverview(): void {
  try {
    revalidateTag("admin-overview", { expire: 0 });
    revalidatePath("/admin");
    revalidatePath("/admin/students");
    revalidatePath("/admin/leaves");
    revalidatePath("/admin/admissions");
    revalidatePath("/admin/award-rolls");
  } catch {
    // Ignore outside request context
  }
}
