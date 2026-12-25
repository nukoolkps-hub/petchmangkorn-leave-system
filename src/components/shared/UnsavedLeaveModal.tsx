/* ─── กล่องเตือน "ยังไม่ได้บันทึก" ก่อนออกจากหน้าที่แก้ค้าง ───────────
   ใช้แทน window.confirm ที่เพี้ยนใน webview มือถือ                       */

import { AlertTriangle as IconAlertTriangle } from "lucide-react";
import BaseModal from "./BaseModal";

interface Props {
  onStay: () => void;
  onLeave: () => void;
}

export default function UnsavedLeaveModal({ onStay, onLeave }: Props) {
  return (
    <BaseModal
      onClose={onStay}
      zIndexClass="z-1000"
      maxWidthClass="max-w-[360px]"
      contentClassName="px-6 py-7"
    >
      <div className="w-14 h-14 rounded-full bg-amber-lt flex items-center justify-center mx-auto mb-4">
        <IconAlertTriangle size={26} className="text-amber" strokeWidth={2.5} />
      </div>
      <div className="font-bold text-lg text-txt text-center mb-2">
        ยังไม่ได้บันทึกการเปลี่ยนแปลง
      </div>
      <div className="text-sm text-txt-mid text-center mb-5 leading-[1.8]">
        หากออกจากหน้านี้ ข้อมูลที่แก้ไขจะหายไป
        <br />
        ต้องการออกจากหน้านี้ใช่ไหม?
      </div>
      <div className="flex gap-2.5">
        <button
          type="button"
          onClick={onStay}
          className="flex-1 p-3.5 rounded-xl border-[1.5px] border-bdr bg-white text-txt-mid text-base font-semibold cursor-pointer font-[inherit]"
        >
          อยู่ต่อ
        </button>
        <button
          type="button"
          onClick={onLeave}
          className="flex-1 p-3.5 rounded-xl border-none bg-amber text-white text-base font-bold cursor-pointer font-[inherit]"
        >
          ออกจากหน้านี้
        </button>
      </div>
    </BaseModal>
  );
}
