/* ─── AuthContext ─────────────────────────────────────────────
   Wrap the app with <AuthProvider> to:
   1. Listen to Firebase onAuthStateChanged
   2. Show LoginScreen when not authenticated
   3. Provide { user, signOut } to child components
   4. Auto-handle LINE Login callback (?code=xxx)            */

import type { User } from "firebase/auth";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  completeLineLogin,
  signOut as fbSignOut,
  onAuthChange,
} from "../firebase/auth";

interface AuthState {
  user: User | null;
  loading: boolean;
  error: string | null;
  /** true = กำลังแลก code ของ LINE Login อยู่ — ห้าม reload หน้าระหว่างนี้
   *  (code/state ใช้ได้ครั้งเดียว · reload กลางคัน = ต้องล็อกอินใหม่) */
  handlingLineCallback: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  user: null,
  loading: true,
  error: null,
  handlingLineCallback: false,
  signOut: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

/** อ่าน ?code&state จาก LINE callback แล้ว "ล้างออกจาก URL ทันที" —
 *  code/state เป็น single-use · ถ้า URL ยังถืออยู่ตอนหน้า reload (auto-reload
 *  ของ BootLoadingScreen · user กด refresh · LINE webview restore) จะแลกซ้ำ
 *  → server ปฏิเสธ "already-used state" ทั้งที่ login รอบแรกกำลังจะสำเร็จ */
function takeLineCallbackParams(): {
  code: string;
  state: string;
  error: string | null;
} | null {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");
  const state = params.get("state");
  const error = params.get("error");
  if (!error && !(code && state)) return null;
  window.history.replaceState({}, "", window.location.pathname);
  return { code: code ?? "", state: state ?? "", error };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [handlingCallback, setHandlingCallback] = useState(false);
  const lineCallbackHandledRef = useRef(false);

  /* ─── Listen to auth state ────────────────────────────────── */
  useEffect(() => {
    const unsub = onAuthChange((firebaseUser: User | null) => {
      setUser(firebaseUser);
      setLoading(false);
    });
    return unsub;
  }, []);

  /* ─── Auto-handle LINE Login callback ─────────────────────── */
  useEffect(() => {
    if (lineCallbackHandledRef.current) return;
    const cb = takeLineCallbackParams();
    if (!cb) return;
    lineCallbackHandledRef.current = true;

    if (cb.error) {
      setError(`LINE Login error: ${cb.error}`);
      return;
    }

    setHandlingCallback(true);
    setError(null);

    completeLineLogin({ code: cb.code, state: cb.state })
      .then(setUser)
      .catch((err) => {
        console.error("[Auth] LINE callback failed:", err);
        setError(err.message || "LINE Login ไม่สำเร็จ");
      })
      .finally(() => {
        setLoading(false);
        setHandlingCallback(false);
      });
  }, []);

  /* ─── Sign out ────────────────────────────────────────────── */
  const handleSignOut = useCallback(async () => {
    await fbSignOut();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading: loading || handlingCallback,
        error,
        handlingLineCallback: handlingCallback,
        signOut: handleSignOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
