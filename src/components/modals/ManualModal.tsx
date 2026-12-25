import {
  AlertTriangle as IconAlertTriangle,
  Book as IconBook,
  CalendarDays as IconCalendar,
  CalendarClock as IconCalendarClock,
  CalendarRange as IconCalendarRange,
  ClipboardList as IconClipboardList,
  Gift as IconGift,
  LockKeyhole as IconLock,
  RotateCw as IconRotate,
  Store as IconStore,
  Sun as IconSun,
} from "lucide-react";
import { BUSINESS_RULES, COLORS, MAX_LEAVE_BONUS } from "../../constants";
import BaseModal from "../shared/BaseModal";
import { Box, Card, Section } from "../shared/Layout";

/* ─── Manual / User Guide Modal ──────────────────────────────────
   อัตราหัก/โบนัสดึงจาก BUSINESS_RULES เสมอ — ห้าม hardcode
   ไม่งั้นคู่มือกับระบบจะพูดคนละเรื่องตอนร้านปรับกฎ                     */
const QUOTA = BUSINESS_RULES.WEEKDAY_LEAVE_QUOTA;
const WEEKDAY_FINE = BUSINESS_RULES.OVER_QUOTA_WEEKDAY_DEDUCTION;
const SUNDAY_FINE = BUSINESS_RULES.SUNDAY_LEAVE_DEDUCTION;
const WEEKDAY_BONUS = BUSINESS_RULES.NO_WEEKDAY_LEAVE_BONUS;
const TOPUP = BUSINESS_RULES.PERFECT_ATTENDANCE_TOPUP;
const BONUS = MAX_LEAVE_BONUS;

export default function ManualModal({ onClose }) {
  return (
    <BaseModal
      onClose={onClose}
      maxWidthClass="max-w-[560px]"
      contentClassName="px-5.5 pt-6 pb-7"
    >
      {/* header */}
      <div className="flex items-center gap-3 mb-4.5">
        <div className="w-[46px] h-[46px] rounded-xl bg-linear-135 from-gold to-gold-lt flex items-center justify-center shadow-[0_4px_14px_rgba(201,151,58,0.25)]">
          <IconBook size={22} color="#fff" strokeWidth={2.2} />
        </div>
        <div className="flex-1">
          <div className="font-extrabold text-lg text-txt">คู่มือการใช้งาน</div>
          <div className="text-sm text-txt-soft mt-0.5">
            ห้างทองเพชรมังกร · ระบบการลา
          </div>
        </div>
      </div>

      {/* content */}
      <div className="text-sm text-txt-mid leading-[1.8] animate-[fadeIn_0.18s_ease-out]">
        <Section
          title={
            <span className="inline-flex items-center gap-1.5">
              <IconClipboardList size={16} strokeWidth={2.4} />
              การลาคิดเงินยังไง
            </span>
          }
          color={COLORS.maroon}
        >
          <p>คิดเป็น "วัน" ไม่ใช่จำนวนใบลา (ใบเดียวลายาว 3 วัน = 3 วัน)</p>
          <ul className="mt-1.5">
            <li>
              ลา <b>วันธรรมดา</b> → <b>ฟรี {QUOTA} วัน/รอบ</b> · เกินจากนั้นหัก{" "}
              <b className="text-red">{WEEKDAY_FINE} บาท/วัน</b>
            </li>
            <li>
              ลา <b>วันอาทิตย์</b> → หัก{" "}
              <b className="text-red">{SUNDAY_FINE} บาท/วัน</b> ตั้งแต่วันแรก
              (โควต้าวันธรรมดาไม่ช่วย)
            </li>
            <li>
              ลา <b>วันที่ร้านปิด</b> → ไม่นับ ไม่หัก
            </li>
          </ul>
          <Box bg={COLORS.creamDark} border={`${COLORS.gold}40`}>
            <div className="flex items-center gap-1.5 text-maroon font-bold mb-1">
              <IconAlertTriangle size={14} strokeWidth={2.4} />
              "ฟรี" = ไม่ถูกหักเงิน แต่ยังเสียโบนัส
            </div>
            <p className="text-xs leading-[1.9]">
              ลาวันธรรมดา <b>วันแรกไม่ถูกหักเงิน</b> ก็จริง แต่ทำให้{" "}
              <b>เสียโบนัสทั้ง 2 ก้อน</b> ({BONUS.toLocaleString("th-TH")} บาท) ทันที —
              วันแรกจึงเป็นวันที่ <b>แพงที่สุด</b> ไม่ใช่ถูกที่สุด
            </p>
          </Box>

          <Box bg={COLORS.creamDark} border={`${COLORS.gold}40`}>
            <div className="flex items-center gap-1.5 text-maroon font-bold mb-1">
              <IconGift size={14} strokeWidth={2.4} />
              โบนัส 2 ก้อน (คิดจากทั้งรอบ)
            </div>
            <ul>
              <li>
                <b>ไม่ลาวันธรรมดาเลย</b> → ได้เพิ่ม{" "}
                <b className="text-green">+{WEEKDAY_BONUS} บาท</b>
                <br />
                <span className="text-xs text-txt-soft">
                  ลาวันอาทิตย์ไม่ทำให้เสียก้อนนี้ · แต่ลาวันธรรมดาแม้อยู่ในโควต้าก็เสีย
                </span>
              </li>
              <li>
                <b>ไม่ลาเลยทั้งรอบ</b> → ได้ top up อีก{" "}
                <b className="text-green">+{TOPUP} บาท</b> (รวมเป็น{" "}
                <b className="text-green">
                  +{BONUS.toLocaleString("th-TH")} บาท
                </b>
                )
                <br />
                <span className="text-xs text-txt-soft">
                  ลาวันร้านปิดไม่ทำให้เสียโบนัส
                </span>
              </li>
            </ul>
          </Box>

          <Box bg={COLORS.creamDark} border={`${COLORS.gold}40`}>
            <div className="text-maroon font-bold mb-1">ตัวอย่างทั้งรอบ</div>
            <ul className="text-xs leading-[1.9]">
              <li>
                ไม่ลาเลย →{" "}
                <b className="text-green">+{BONUS.toLocaleString("th-TH")}</b>
              </li>
              <li>
                ลาอาทิตย์ 1 วัน → −{SUNDAY_FINE} +{WEEKDAY_BONUS} ={" "}
                <b className="text-red">−{SUNDAY_FINE - WEEKDAY_BONUS}</b>
              </li>
              <li>
                ลาวันธรรมดา 1 วัน (ในโควต้า) → ไม่ถูกหัก แต่ไม่ได้โบนัส = <b>0</b>
              </li>
              <li>
                ลาวันธรรมดา 2 วัน → เกินโควต้า 1 วัน ={" "}
                <b className="text-red">−{WEEKDAY_FINE}</b>
              </li>
              <li>
                ลาวันธรรมดา 2 + อาทิตย์ 1 →{" "}
                <b className="text-red">
                  −{(WEEKDAY_FINE + SUNDAY_FINE).toLocaleString("th-TH")}
                </b>
              </li>
            </ul>
          </Box>
        </Section>

        <Section
          title={
            <span className="inline-flex items-center gap-1.5">
              <IconCalendarClock size={16} strokeWidth={2.4} />
              รอบจ่ายเงินเดือน — ทำไมไม่ใช่ "เดือน"
            </span>
          }
          color={COLORS.maroon}
        >
          <p>
            ร้านคิดเงินเดือน <b>ก่อนสิ้นเดือน</b> ได้ · ADMIN จะกด "ปิดรอบ" แล้วเลือกวันตัด
            เช่นวันที่ 27
          </p>
          <Box bg={COLORS.creamDark} border={`${COLORS.gold}40`}>
            <p className="text-xs leading-[1.9]">
              รอบ ส.ค. = <b>28 ก.ค. → 27 ส.ค.</b>
              <br />
              รอบ ก.ย. = <b>28 ส.ค. → 27 ก.ย.</b>
            </p>
          </Box>
          <ul>
            <li>
              <b>ลาหลังวันตัด ยกไปนับรอบถัดไป</b> — เช่นปิดรอบวันที่ 27 แล้วลา วันที่ 29
              จะไปนับในรอบหน้า ไม่ใช่รอบที่จ่ายไปแล้ว
            </li>
            <li>
              <b>ค่าหัก · โบนัส คิดตามรอบ</b> ไม่ใช่เดือนปฏิทิน
            </li>
            <li>
              วันตัดไม่เท่ากันทุกเดือนก็ได้ · เดือนที่ ADMIN ยังไม่ปิดรอบ จะนับถึงสิ้นเดือนตามปกติ
            </li>
            <li>
              <b>ปิดรอบแล้ว ยอดจะถูกล็อก</b> — แต่ไม่ใช่ทันที ดูหัวข้อถัดไป
            </li>
          </ul>
        </Section>

        <Section
          title={
            <span className="inline-flex items-center gap-1.5">
              <IconLock size={16} strokeWidth={2.4} />
              ล็อกยอด — ล็อกหลังเที่ยงคืนของวันที่กดปิดรอบ
            </span>
          }
          color={COLORS.maroon}
        >
          <p>
            ปกติยอดหัก/โบนัสคิดสดจากใบลา + ปฏิทินร้านทุกครั้ง · <b>ปิดรอบ</b> คือการ
            บอกระบบว่า "รอบนี้จ่ายเงินแล้ว หยุดขยับได้"
          </p>
          <Box bg={COLORS.creamDark} border={`${COLORS.gold}40`}>
            <p className="text-xs leading-[1.9]">
              กดปิดรอบ <b>วันที่ 27</b> → วันที่ 27 <b>ยังแก้ได้</b> (ยอดยังคิดสด)
              <br />
              พ้นเที่ยงคืนเข้า <b>วันที่ 28</b> → ยอด <b>ล็อก</b> ตามที่เป็นตอนสิ้นวันที่ 27
            </p>
          </Box>
          <ul>
            <li>
              <b>วันที่กดปิดรอบยังแก้ใบลา/ปฏิทินร้านได้</b> — เผื่อกดปิดรอบไปแล้วนึกได้ว่า
              ยังลงใบลาไม่ครบ
            </li>
            <li>
              แถบรอบจ่ายจะขึ้น <b>"ยอดจะล็อกหลังเที่ยงคืน"</b> พร้อมวันที่
              ระหว่างนี้ตารางยังโชว์ยอดสด
            </li>
            <li>
              <b>ล็อกแล้ว</b> — จะไปแก้ปฏิทินร้านหรือใบลาย้อนหลังยังไง ยอดของรอบที่ จ่ายไปแล้ว{" "}
              <b>ไม่ขยับตาม</b>
            </li>
          </ul>
          <Box bg={COLORS.creamDark} border={`${COLORS.gold}40`}>
            <p className="text-xs leading-[1.9]">
              ถ้าล็อกแล้วมีการแก้ย้อนหลังจนยอดสดไม่ตรงกับที่ล็อกไว้ ตารางสรุปจะขึ้น
              <b>แถบแดงเตือน</b> พร้อมบอกว่าใครขยับจากเท่าไหร่เป็นเท่าไหร่ · ตารางยัง{" "}
              <b>ยึดยอดที่จ่ายจริง</b> ไว้ · ADMIN เลือกได้ว่าจะคงไว้แบบนั้น หรือกด{" "}
              <b>"ยึดยอดใหม่"</b> เพื่อล็อกทับ
              <br />
              กด <b>"เปิดรอบกลับ"</b> ยอดที่ล็อกไว้จะถูกลบ กลับไปคิดสดตามปกติ
            </p>
          </Box>
          <p className="mt-1.5 text-xs text-txt-soft">
            การ์ดสรุปหน้าแรกจะเขียนช่วงวันของรอบไว้ให้ (เช่น "รอบ 28 ก.ค. – 27 ส.ค.")
            ถ้ารอบไม่ตรงกับเดือนปฏิทิน
          </p>
        </Section>

        <Section
          title={
            <span className="inline-flex items-center gap-1.5">
              <IconCalendar size={16} strokeWidth={2.4} />
              วันลาแบ่งเป็น 2 ประเภท
            </span>
          }
          color={COLORS.maroon}
        >
          <Card
            title={
              <span className="inline-flex items-center gap-1.5">
                <IconCalendar size={14} strokeWidth={2.4} />
                วันธรรมดา (จันทร์-ศุกร์)
              </span>
            }
            color={COLORS.text}
          >
            <ul>
              <li>
                มี <b>โควต้าฟรี {QUOTA} วัน/รอบ</b> · เกินจากนั้นหัก{" "}
                <b className="text-red">{WEEKDAY_FINE} บาท/วัน</b>
              </li>
              <li>
                ลาแม้วันเดียว (อยู่ในโควต้า) ก็ <b>เสียโบนัสทั้ง 2 ก้อน</b> (
                <b className="text-green">
                  {BONUS.toLocaleString("th-TH")} บาท
                </b>
                )
              </li>
            </ul>
          </Card>
          <Card
            title={
              <span className="inline-flex items-center gap-1.5">
                <IconSun size={14} strokeWidth={2.4} />
                วันอาทิตย์
              </span>
            }
            color={COLORS.text}
          >
            <ul>
              <li>
                <b>นับแยก</b> คนละอัตรากับวันธรรมดา —{" "}
                <b className="text-red">หัก {SUNDAY_FINE} บาท/วัน</b>{" "}
                (แพงกว่าวันธรรมดา)
              </li>
              <li>
                ตอนยื่นลาที่มีวันอาทิตย์ ระบบจะให้ <b>ติ๊กรับทราบยอดหักก่อน</b> ถึงจะกดส่งได้
              </li>
              <li className="text-xs text-txt-soft">
                ยกเว้น <b>อาทิตย์ที่ ADMIN ปิดพิเศษ</b> → ร้านปิด · ลาไม่นับ ไม่หัก
                (ดูหัวข้อด้านล่าง)
              </li>
            </ul>
          </Card>
        </Section>

        <Section
          title={
            <span className="inline-flex items-center gap-1.5">
              <IconCalendarRange size={16} strokeWidth={2.4} />
              ตัวเลขวันลาบนหน้าแรก
            </span>
          }
          color={COLORS.maroon}
        >
          <p>
            หน้าแรกโชว์จำนวนวันลา 2 ที่ · <b>นับตามรอบเดียวกันทั้งคู่</b> ตัดวันร้านปิด
            ออกเหมือนกัน — ต่างกันแค่วิธีแบ่งกลุ่ม
          </p>
          <Card
            title={
              <span className="inline-flex items-center gap-1.5">
                <IconClipboardList size={14} strokeWidth={2.4} />
                การ์ด "การลารอบนี้"
              </span>
            }
            color={COLORS.text}
          >
            <ul>
              <li>
                แยกป้าย <b>วันธรรมดา</b> กับ <b>วันอาทิตย์</b> เพราะคนละอัตรา ·
                บอกด้วยว่าเหลือโควต้าฟรีอีกกี่วัน
              </li>
              <li>โชว์ยอดสุทธิของรอบ (ค่าหัก + โบนัส) เป็นตัวเลขใหญ่มุมขวา</li>
            </ul>
          </Card>
          <Card
            title={
              <span className="inline-flex items-center gap-1.5">
                <IconCalendar size={14} strokeWidth={2.4} />
                ชิป "ลากิจ / ลาป่วย"
              </span>
            }
            color={COLORS.text}
          >
            <ul>
              <li>
                แยกตาม <b>ประเภทการลา</b> แทน · รวมกันแล้วต้องเท่ากับการ์ดด้านบน
              </li>
              <li>
                เป็นแค่ตัวบอกจำนวนวัน · <b>ไม่เกี่ยวกับการคิดเงิน</b>
              </li>
            </ul>
          </Card>
          <p className="mt-1.5 text-xs text-txt-soft">
            <b>ตัวอย่าง:</b> รอบนี้ลากิจวันธรรมดา 1 + ลาป่วยวันอาทิตย์ 1 → การ์ดโชว์
            "วันธรรมดา 1 · วันอาทิตย์ 1" · ชิปโชว์ "ลากิจ 1 · ลาป่วย 1" (รวม 2 เท่ากัน)
          </p>
          <Box bg={COLORS.creamDark} border={`${COLORS.gold}40`}>
            <div className="flex items-center gap-1.5 text-maroon font-bold mb-1">
              <IconSun size={14} strokeWidth={2.4} />
              ในประวัติการลา — ป้าย "อาทิตย์ −{SUNDAY_FINE}"
            </div>
            <p>
              ใบลาที่ตรง/คร่อม <b>วันอาทิตย์ที่ร้านเปิด</b> จะมีป้าย{" "}
              <b>"อาทิตย์ −{SUNDAY_FINE}"</b> เตือนว่าวันนั้นถูกหัก {SUNDAY_FINE} บาท
              ตั้งแต่วันแรก และไม่กินโควต้าวันธรรมดา
            </p>
          </Box>
        </Section>

        <Section
          title={
            <span className="inline-flex items-center gap-1.5">
              <IconStore size={16} strokeWidth={2.4} />
              วันเสาร์ — ร้านปกติหยุด
            </span>
          }
          color={COLORS.maroon}
        >
          <ul>
            <li>
              ร้าน <b>หยุดวันเสาร์</b> เป็นค่าเริ่มต้น — <b>ลาเสาร์ปกติไม่นับ</b>{" "}
              (ร้านปิดอยู่แล้ว)
            </li>
            <li>
              ถ้า ADMIN กำหนด "เสาร์เปิดพิเศษ" → <b>ลาเสาร์นั้นนับเหมือนวันธรรมดา</b> (หัก{" "}
              {WEEKDAY_FINE} บาท/วัน)
            </li>
            <li>
              ถ้า ADMIN กำหนด "วันธรรมดาปิดพิเศษ" (อบรม, หยุดยาว ฯลฯ) →{" "}
              <b>ลาวันนั้นไม่นับ</b>
            </li>
            <li>
              ถ้า ADMIN กำหนด "อาทิตย์ปิดพิเศษ" → อาทิตย์นั้นกลายเป็นวันร้านปิด ·{" "}
              <b>ลาวันนั้นไม่นับ · ไม่หัก</b> (ปกติอาทิตย์เปิดหัก {SUNDAY_FINE} บาท)
            </li>
          </ul>

          <Box bg={COLORS.creamDark} border={`${COLORS.gold}40`}>
            <div className="flex items-center gap-1.5 text-maroon font-bold mb-1.5">
              <IconAlertTriangle size={14} strokeWidth={2.4} />
              ADMIN: ลบวันเปิด/ปิดพิเศษที่มีคนลา
            </div>
            <p>
              ถ้า ADMIN จะลบ "เสาร์เปิดพิเศษ" หรือ "วันธรรมดาปิดพิเศษ"{" "}
              <b>ที่มีคนลาในวันนั้นอยู่</b> ระบบจะ <b>ลบใบลาในวันนั้นออกให้ก่อนอัตโนมัติ</b>{" "}
              แล้วค่อยลบวันออกจากปฏิทิน (ทำในขั้นตอนเดียว)
            </p>
            <p className="mt-1.5 text-xs text-txt-soft">
              · กล่องยืนยันจะโชว์รายชื่อ + ช่วงวันของทุกใบลาก่อน — ใบที่ครอบหลายวัน
              จะถูกลบทั้งใบ (ไม่ใช่แค่วันเดียว)
              <br />· เหตุผล: กันใบลาค้างอยู่ในวันที่เปลี่ยนสถานะแล้ว — ทำให้ยอดวันลา
              กับยอดหักตรงกับปฏิทินร้านเสมอ
            </p>
          </Box>
        </Section>

        <Section
          title={
            <span className="inline-flex items-center gap-1.5">
              <IconCalendarClock size={16} strokeWidth={2.4} />
              กฎการยื่นลา
            </span>
          }
          color={COLORS.maroon}
        >
          <ul>
            <li>
              <b>ลาวันเดิมซ้ำไม่ได้</b> — วันที่เลือกห้ามทับกับใบลาที่ยื่นไว้แล้ว
            </li>
            <li>
              <b>ลาป่วยล่วงหน้าได้ไม่เกิน 2 อาทิตย์</b> — เลือกวันได้ไม่เกิน 14 วันนับจากวันนี้
            </li>
            <li>
              <b>ลากิจ</b> — ลาล่วงหน้าได้ ไม่ติดเพดาน 2 อาทิตย์เหมือนลาป่วย
              (ใช้โควต้า/คิดค่าหักเหมือนกัน)
            </li>
          </ul>
        </Section>

        <Section
          title={
            <span className="inline-flex items-center gap-1.5">
              <IconCalendarRange size={16} strokeWidth={2.4} />
              ปฏิทินทีม (หน้าแรก)
            </span>
          }
          color={COLORS.maroon}
        >
          <p>
            หน้าแรกมี <b>ปฏิทินทีม</b> — เห็นภาพรวมทั้งเดือนว่าใครลาวันไหน + วันไหนร้านเปิด/ปิด
          </p>
          <ul>
            <li>
              <b>จุดสี</b> = ใบลาของแต่ละคน (สีตามประเภทลา) · แตะวันเพื่อดูรายชื่อ
            </li>
            <li>
              <b>วันเทา + "ปิด"</b> = ร้านปิด (เสาร์ปกติ · จ-ศ/อาทิตย์ ปิดพิเศษ) —
              ลาวันนั้นไม่นับ
            </li>
            <li>
              <b>วันเขียว + "เปิด"</b> = เสาร์เปิดพิเศษ (มาทำงานเหมือนวันธรรมดา)
            </li>
          </ul>
          <p className="mt-1.5 text-xs text-txt-soft">
            ใช้กันลาทับวันเพื่อนร่วมงานมากเกินไป + วางแผนวันหยุดของทีมได้
          </p>
        </Section>

        <Section
          title={
            <span className="inline-flex items-center gap-1.5">
              <IconRotate size={16} strokeWidth={2.4} />
              หน้าที่ประจำวัน
            </span>
          }
          color={COLORS.maroon}
        >
          <p>
            ADMIN ตั้ง <b>หน้าที่รับผิดชอบ</b> (เช่น ทำความสะอาด, เปิดร้าน)
            แล้วเลือกว่าใครบ้างที่ทำ — ระบบ <b>หมุนเวียนคนให้เอง</b> ทุกสัปดาห์หรือทุกเดือน ·
            ดูได้ที่การ์ด <b>"หน้าที่วันนี้"</b> บนสุดของหน้าแรก
          </p>
          <ul>
            <li>
              <b>ถึงเวรแล้วลา</b> → ระบบหาคนแทนให้อัตโนมัติ (เลือกคนที่{" "}
              <b>เคยแทนน้อยสุด</b> ก่อน ให้ยุติธรรม) · การ์ดขึ้น <b>"แทน (ชื่อ) (ลา)"</b>
            </li>
            <li>
              <b>หน้าที่ "แทนคนลา"</b> — เช่น แทนบัญชี: วันที่คนที่ ADMIN เลือกไว้ลา
              ระบบจะเลือกคนมาแทนให้
            </li>
            <li>
              <b>"ผูกขาดคนทำ"</b> — คนที่ทำหน้าที่นี้วันนั้นไม่ถูกจัดหน้าที่อื่นซ้อน · ถ้าเขามีเวรอื่นอยู่
              การ์ดของเวรนั้นจะขึ้น <b>"แทน (ชื่อ) (ติดหน้าที่อื่น)"</b>
            </li>
            <li>
              <b>วันที่ร้านปิด</b> → ไม่มีหน้าที่ · บางหน้าที่ ADMIN ตั้ง <b>"ข้ามวันอาทิตย์"</b>{" "}
              ไว้
            </li>
          </ul>
          <p className="mt-1.5">
            กดปุ่ม <b>"ปฏิทินหน้าที่"</b> ในการ์ดเพื่อดู <b>ล่วงหน้าถึงสิ้นปี</b>{" "}
            ว่าเวรไหนเป็นของใคร + ใครจะมาแทนวันที่มีคนยื่นลาไว้แล้ว · เลือก{" "}
            <b>"เฉพาะของคุณ"</b> ได้
          </p>
          <p className="mt-1.5">
            แท็บ <b>"ย้อนหลัง"</b> และ <b>"จำนวนครั้ง"</b> มาจาก{" "}
            <b>บันทึกเวรจริงที่ระบบเก็บทุกวัน</b> · นับตั้งแต่วันที่เริ่มบันทึก
            และวันที่ผ่านไปแล้วไม่เปลี่ยนตามการแก้ภายหลัง
          </p>
          <p className="mt-1.5 text-xs text-txt-soft">
            ยื่นลาแล้วระบบคำนวณคนแทนใหม่ทันที — ยื่นลาล่วงหน้าเพื่อนจะได้เห็นว่าต้องมาแทนวันไหน
          </p>
        </Section>
      </div>

      {/* close */}
      <button
        onClick={onClose}
        className="w-full p-3.5 mt-3.5 rounded-xl border-[1.5px] border-bdr bg-white text-txt-mid text-base font-semibold cursor-pointer font-[inherit] active:scale-[0.98] transition-transform duration-100"
      >
        ปิด
      </button>
    </BaseModal>
  );
}
