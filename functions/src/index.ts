/**
 * Firebase Cloud Functions — ห้างทองเพชรมังกร ระบบการลา
 * Barrel file: re-exports all functions so Firebase discovers them.
 */

import { initializeApp } from "firebase-admin/app";
import { setGlobalOptions } from "firebase-functions/v2";

initializeApp();
setGlobalOptions({ region: "asia-southeast1" });

// Authentication — LINE Login + dev mode + admin claim
export { bootstrapAdmin } from "./auth/bootstrapAdmin.js";
export { devAuth } from "./auth/devAuth.js";
export { lineAuth } from "./auth/lineAuth.js";
// OAuth state token issuer — server-side CSRF defense (pair กับ lineAuth)
export { prepareLineLogin } from "./auth/prepareLineLogin.js";
// ถอนสิทธิ์เข้าระบบของพนักงานที่ถูกลบ (ทันที + กวาดเก็บตก 04:30)
export {
	revokeDeletedEmployee,
	sweepOrphanAuthUsersDaily,
} from "./auth/revokeEmployeeAccess.js";
export { seedLineConfigFromEnv } from "./auth/seedLineConfigFromEnv.js";
export { setAdmin } from "./auth/setAdmin.js";
// สรุปเช้า "ใครหยุดวันนี้" → push เข้ากลุ่ม LINE 07:30 ทุกวัน
// (ทดสอบ: พิมพ์ "ทดสอบแจ้งเตือน" ใน LINE 1:1 chat กับ admin)
export { sendDailySummary } from "./dailySummary/sendDailySummary.js";
// "มีคนลาเพิ่ม" 08:30 + 09:30 — ตามแจ้งเฉพาะคนที่กดลาหลังสรุปเช้า
// (ทดสอบ: พิมพ์ "ทดสอบคนลาเพิ่ม" ใน LINE 1:1 chat กับ admin)
export {
	sendLateLeaveNotice,
	sendLateLeaveNotice0930,
} from "./dailySummary/sendLateLeaveNotice.js";
// หน้าที่ประจำวัน — server-side compute เพื่อให้ admin/พนักงานเห็นตรงกัน
// (พนักงานอ่าน employees ของคนอื่นไม่ได้ จึงคำนวณ rotation เองไม่ได้)
export {
	recomputeDutyAssignments,
	recomputeDutyAssignmentsDaily,
} from "./duty/recompute.js";
// ราคาทองคำแท่ง 96.5% (สมาคม) + เงิน → /config/goldPrice ทุก 15 นาที
// (ใช้ตรึงราคาตอนเริ่มทำข้อสอบ) · admin กดดึงเองได้ด้วย fetchGoldPriceNow
export {
	fetchGoldPriceNow,
	fetchGoldPriceScheduled,
} from "./goldPrice/fetchGoldPrice.js";
// LINE webhook — คำสั่งใน chat (ไอดีกลุ่ม / ไอดีของฉัน / ผูกพนักงาน ฯลฯ)
export { lineWebhook } from "./line/webhook.js";
// แบบทดสอบความรู้พื้นฐาน — ลบชุดเก่า (admin) + ทำข้อสอบผ่าน QR โดยไม่ต้อง login
export { deleteQuizSet } from "./quiz/deleteQuizSet.js";
export {
	quizGuestInfo,
	quizGuestJoin,
	quizGuestSync,
} from "./quiz/guestExam.js";
export { updatePublishedQuizSet } from "./quiz/updatePublishedQuizSet.js";
