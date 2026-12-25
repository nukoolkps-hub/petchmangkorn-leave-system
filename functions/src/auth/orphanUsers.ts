/**
 * Auth user ตัวไหนควรถูกกวาด — **pure** (ไม่ import firebase-admin) เพื่อให้
 * เทสต์ฝั่ง src/ import ข้ามมาได้ (ดู `crossImportPurity.test.ts`)
 *
 * กวาด = ไม่ได้ผูกกับพนักงานคนไหน + ไม่อยู่ใน ADMIN_LINE_USER_ID + ไม่ถือ claim
 * admin · ผิดตรงนี้ = ลบบัญชีพนักงานจริง/ADMIN ออกจากระบบ → มีเทสต์คุม
 */
export function pickOrphanUids(
	users: { uid: string; customClaims?: Record<string, unknown> }[],
	linkedLineUserIds: Iterable<string>,
	adminLineUserIds: Iterable<string>,
): string[] {
	const keep = new Set<string>(adminLineUserIds);
	for (const id of linkedLineUserIds) keep.add(id);
	return users
		.filter((u) => !keep.has(u.uid) && u.customClaims?.admin !== true)
		.map((u) => u.uid);
}
