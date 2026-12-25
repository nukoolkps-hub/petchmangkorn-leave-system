/**
 * ถอนสิทธิ์เข้าระบบของ LINE account ที่ไม่ใช่พนักงานแล้ว
 *
 * `lineAuth` เช็คว่า "เป็นพนักงาน" เฉพาะตอน login — แต่ session ของ Firebase
 * (refresh token) ไม่หมดอายุเอง · ลบพนักงานแล้วถ้าไม่ถอนตรงนี้ คนนั้นยังเปิด
 * แอปค้างไว้อ่านทุกอย่างที่ `firestore.rules` เปิดให้ "signed-in" ต่อไปเรื่อยๆ
 *
 * ถอน = revoke refresh token + ลบ Auth user (ผูกใหม่เมื่อไหร่ `lineAuth` สร้าง
 * ให้ตอน login) · ID token ที่ออกไปแล้วยังใช้ได้จนหมดอายุ (≤ 1 ชม.) —
 * เป็นข้อจำกัดของ Firebase
 *
 * - `revokeDeletedEmployee` — client เรียกทันทีหลัง ADMIN ลบพนักงาน
 * - `sweepOrphanAuthUsersDaily` — 04:30 เก็บตก (เรียกไม่สำเร็จ / ลบ doc ใน
 *   Console / เปลี่ยน LINE ที่ผูก)
 *
 * **ADMIN ไม่โดนเสมอ** — ทั้งคนใน ADMIN_LINE_USER_ID และคนที่ยังถือ claim admin
 */

import { type Auth, getAuth } from "firebase-admin/auth";
import type { Firestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { APP_TIMEZONE } from "../dailySummary/config.js";
import {
	getAppFirestore,
	getLineConfig,
	parseAdminLineUserIds,
} from "../helpers/config.js";
import { pickOrphanUids } from "./orphanUsers.js";

function isUserNotFound(error: unknown): boolean {
	return (error as { code?: string }).code === "auth/user-not-found";
}

async function revokeAndDelete(auth: Auth, uid: string): Promise<boolean> {
	try {
		await auth.revokeRefreshTokens(uid);
		await auth.deleteUser(uid);
		return true;
	} catch (error) {
		if (isUserNotFound(error)) return false;
		throw error;
	}
}

/** ถอนสิทธิ์ของ LINE account เดียว · คืน true ถ้าลบ Auth user ไปจริง
 *  ข้ามเมื่อ: เป็น ADMIN · ยังมีพนักงานคนอื่นผูก LINE นี้อยู่ */
export async function revokeLineAccess(
	auth: Auth,
	db: Firestore,
	lineUserId: string,
	adminConfigValue: string | undefined,
): Promise<boolean> {
	const uid = lineUserId.trim();
	if (!uid) return false;
	if (parseAdminLineUserIds(adminConfigValue).includes(uid)) return false;
	const stillLinked = await db
		.collection("employees")
		.where("lineUserId", "==", uid)
		.limit(1)
		.get();
	if (!stillLinked.empty) return false;
	try {
		const user = await auth.getUser(uid);
		if ((user.customClaims as { admin?: boolean } | undefined)?.admin === true)
			return false;
	} catch (error) {
		if (isUserNotFound(error)) return false;
		throw error;
	}
	return revokeAndDelete(auth, uid);
}

/** กวาด Auth user ที่ไม่ได้ผูกกับพนักงานคนไหนและไม่ใช่ ADMIN · คืนจำนวนที่ลบ */
export async function sweepOrphanAuthUsers(
	auth: Auth,
	db: Firestore,
	adminConfigValue: string | undefined,
): Promise<number> {
	// อ่านพนักงานก่อน — อ่านไม่สำเร็จ = throw ตรงนี้ ไม่ลบใครเลย
	const employees = await db.collection("employees").get();
	const linked = new Set<string>();
	for (const doc of employees.docs) {
		const id = doc.data().lineUserId;
		if (typeof id === "string" && id.trim()) linked.add(id.trim());
	}

	const adminIds = parseAdminLineUserIds(adminConfigValue);
	let removed = 0;
	let pageToken: string | undefined;
	do {
		const page = await auth.listUsers(1000, pageToken);
		for (const uid of pickOrphanUids(page.users, linked, adminIds)) {
			if (await revokeAndDelete(auth, uid)) {
				removed++;
				console.log(`[sweepOrphanAuthUsers] removed ${uid}`);
			}
		}
		pageToken = page.pageToken;
	} while (pageToken);
	return removed;
}

export const revokeDeletedEmployee = onCall(async (request) => {
	if ((request.auth?.token as { admin?: boolean } | undefined)?.admin !== true)
		throw new HttpsError("permission-denied", "เฉพาะ ADMIN เท่านั้น");
	const lineUserId = (request.data as { lineUserId?: unknown } | null)
		?.lineUserId;
	if (typeof lineUserId !== "string" || !lineUserId.trim())
		throw new HttpsError("invalid-argument", "ต้องระบุ lineUserId");
	const config = await getLineConfig();
	const revoked = await revokeLineAccess(
		getAuth(),
		getAppFirestore(),
		lineUserId,
		config.ADMIN_LINE_USER_ID,
	);
	return { ok: true, revoked };
});

export const sweepOrphanAuthUsersDaily = onSchedule(
	{ schedule: "30 4 * * *", timeZone: APP_TIMEZONE },
	async () => {
		const config = await getLineConfig();
		if (!config.ADMIN_LINE_USER_ID) {
			// ยังไม่ตั้ง ADMIN (หรือ config หาย) → ไม่รู้ว่าใครต้องเว้น จึงไม่กวาด
			console.log("[sweepOrphanAuthUsers] ADMIN_LINE_USER_ID not set — skip");
			return;
		}
		const removed = await sweepOrphanAuthUsers(
			getAuth(),
			getAppFirestore(),
			config.ADMIN_LINE_USER_ID,
		);
		console.log(`[sweepOrphanAuthUsers] removed ${removed} user(s)`);
	},
);
