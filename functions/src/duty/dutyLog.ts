/**
 * บันทึกเวรจริงรายวัน — /dutyLog/{YYYY-MM-DD}
 *
 * snapshot วันนี้ถูกเขียนทับทุกวัน → ถ้าไม่เก็บแยก จะต้องคิดย้อนหลังจากรายชื่อ
 * ปัจจุบัน ซึ่งไม่ตรงกับที่จัดจริง (รายชื่อ/ลำดับเปลี่ยน · ผูกขาด · cascade)
 *
 * เขียนเฉพาะ doc ของ "วันนี้" (คำนวณใหม่ระหว่างวัน = ทับของวันนี้) · พ้นเที่ยงคืน
 * แล้วไม่มีใครเขียน doc เก่าอีก · pure — เทสต์ฝั่ง src/ import ข้ามมา
 */

export interface DutyLogEntry {
	dutyId: string;
	dutyName: string;
	kind: "rotation" | "coverage";
	period: "weekly" | "monthly";
	periodStart: string;
	primaryEmpId: string | null;
	actualEmpId: string | null;
	targetEmpId: string | null;
	primaryPulledToDuty: boolean;
}

export interface DutyLogDoc {
	date: string;
	/** ว่าง = ร้านปิด/ไม่มีหน้าที่วันนั้น */
	entries: DutyLogEntry[];
	/** empId → ชื่อที่ใช้แสดง ณ วันนั้น — พนักงานถูกลบทีหลังก็ยังอ่านชื่อได้ */
	names: Record<string, string>;
	updatedAt: number;
}

export function buildDutyLog(
	date: string,
	assignments: DutyLogEntry[],
	nameOf: (empId: string) => string | null,
	updatedAt: number,
): DutyLogDoc {
	const names: Record<string, string> = {};
	const entries: DutyLogEntry[] = [];
	for (const a of assignments) {
		// เวรแทนคนลาที่วันนั้นไม่มีใครลา / หน้าที่ที่ไม่มีคนเลย = ไม่มีอะไรเกิดขึ้น
		if (a.kind === "coverage" ? !a.targetEmpId : !a.primaryEmpId) continue;
		entries.push({
			dutyId: a.dutyId,
			dutyName: a.dutyName,
			kind: a.kind,
			period: a.period,
			periodStart: a.periodStart,
			primaryEmpId: a.primaryEmpId,
			actualEmpId: a.actualEmpId,
			targetEmpId: a.targetEmpId,
			primaryPulledToDuty: a.primaryPulledToDuty,
		});
		for (const id of [a.primaryEmpId, a.actualEmpId, a.targetEmpId]) {
			const name = id ? nameOf(id) : null;
			if (id && name) names[id] = name;
		}
	}
	return { date, entries, names, updatedAt };
}
