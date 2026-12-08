import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { BrandLogo } from "@/components/marketplace-lite/brand-logo";
import { getSupabase, mfaState } from "@/lib/admin/supabase";
import { Btn, Field, inputCls } from "./ui";

type Step = "loading" | "email" | "code" | "enroll" | "verify";
interface Enroll {
  factorId: string;
  qr: string;
  secret: string;
}

const msg = (e: { message?: string | undefined; status?: number | undefined } | null | undefined, fallback: string) => {
  if (e?.status !== 429) return fallback;
  // Supabase: "For security purposes, you can only request this after 14 seconds."
  const secs = /after (\d+) seconds?/.exec(e.message ?? "")?.[1];
  return secs ? `Mỗi email chỉ gửi được 1 mã mỗi phút. Chờ ${secs} giây rồi gửi lại.` : "Thao tác quá nhanh, vui lòng đợi một lúc rồi thử lại.";
};

/** Supabase email codes are 6–10 digits depending on project settings; TOTP is always 6. */
const EMAIL_CODE = { min: 6, max: 10 };

export function AdminLogin() {
  const navigate = useNavigate();
  const auth = getSupabase().auth;
  const [step, setStep] = useState<Step>("loading");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [enroll, setEnroll] = useState<Enroll | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const goMfa = async () => {
    const st = await mfaState();
    if (st === "aal2") return void navigate({ to: "/admin", replace: true });
    setCode("");
    if (st === "verify") return setStep("verify");
    if (st === "enroll") {
      // Drop abandoned, never-verified factors so enrolment can be retried.
      const { data: list } = await auth.mfa.listFactors();
      for (const f of list?.all ?? []) if (f.factor_type === "totp" && f.status === "unverified") await auth.mfa.unenroll({ factorId: f.id });
      const { data, error: err } = await auth.mfa.enroll({ factorType: "totp" });
      if (err || !data) {
        setError(msg(err, "Không tạo được mã TOTP. Vui lòng thử lại."));
        return setStep("email");
      }
      setEnroll({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
      return setStep("enroll");
    }
    setStep("email");
  };

  useEffect(() => {
    void goMfa().catch(() => setStep("email"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = (fn: () => Promise<void>) => async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch {
      setError("Không kết nối được máy chủ. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  };

  const sendCode = run(async () => {
    const { error: err } = await auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false } });
    if (err) return setError(msg(err, "Không gửi được mã. Kiểm tra email này đã có tài khoản chưa."));
    setCode("");
    setStep("code");
  });

  const verifyEmail = run(async () => {
    const { error: err } = await auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    if (err) return setError(msg(err, "Mã không đúng hoặc đã hết hạn. Dùng mã trong email mới nhất."));
    await goMfa();
  });

  const verifyTotp = run(async () => {
    let factorId = enroll?.factorId;
    if (!factorId) {
      const { data } = await auth.mfa.listFactors();
      factorId = data?.totp[0]?.id;
    }
    if (!factorId) return setError("Không tìm thấy thiết bị xác thực.");
    const { error: err } = await auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
    if (err) return setError(msg(err, "Mã xác thực không đúng."));
    void navigate({ to: "/admin", replace: true });
  });

  const codeField = (label: string, hint: string, max = 6) => (
    <Field label={label} error={error} hint={hint}>
      {(p) => (
        <input
          {...p}
          className={`${inputCls} text-center text-lg tracking-[0.4em]`}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={max}
          pattern={max === 6 ? "\\d{6}" : `\\d{${EMAIL_CODE.min},${max}}`}
          required
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        />
      )}
    </Field>
  );

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F7F8F7] px-4 py-12 text-[#182420]">
      <div className="mb-6 flex items-center gap-2.5 font-display text-2xl font-bold">
        <BrandLogo variant="header" />
        Vừa Ngon Vừa Hời
      </div>
      <div className="w-full max-w-md space-y-5 rounded-[16px] border border-[#E8E8E8] bg-white p-8">
        <h1 className="font-display text-2xl font-bold">Đăng nhập quản trị</h1>

        {step === "loading" && <p role="status" className="text-sm text-[#54625E]">Đang kiểm tra phiên…</p>}

        {step === "email" && (
          <form onSubmit={sendCode} className="space-y-4">
            <Field label="Email quản trị" error={error}>
              {(p) => <input {...p} type="email" required autoFocus autoComplete="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} />}
            </Field>
            <Btn type="submit" busy={busy} className="w-full">Gửi mã đăng nhập</Btn>
          </form>
        )}

        {step === "code" && (
          <form onSubmit={verifyEmail} className="space-y-4">
            <p className="text-sm text-[#54625E]">Nhập mã vừa gửi tới <strong>{email}</strong>.</p>
            {codeField("Mã từ email", "Các chữ số trong email mới nhất", EMAIL_CODE.max)}
            <Btn type="submit" busy={busy} disabled={code.length < EMAIL_CODE.min} className="w-full">Xác nhận</Btn>
            <Btn type="button" tone="plain" className="w-full" onClick={() => { setStep("email"); setError(null); }}>Dùng email khác</Btn>
          </form>
        )}

        {(step === "enroll" || step === "verify") && (
          <form onSubmit={verifyTotp} className="space-y-4">
            {step === "enroll" && enroll ? (
              <>
                <p className="text-sm text-[#54625E]">
                  Lần đầu đăng nhập: quét mã QR bằng ứng dụng xác thực (Google Authenticator, Authy…) rồi nhập mã 6 số.
                </p>
                <img src={enroll.qr} alt="Mã QR thiết lập ứng dụng xác thực" className="mx-auto h-44 w-44" />
                <p className="text-center text-xs text-[#54625E]">
                  Hoặc nhập khóa thủ công: <code className="break-all font-mono text-[#182420]">{enroll.secret}</code>
                </p>
              </>
            ) : (
              <p className="text-sm text-[#54625E]">Nhập mã 6 số từ ứng dụng xác thực của bạn.</p>
            )}
            {codeField("Mã xác thực (TOTP)", "6 chữ số, đổi mỗi 30 giây")}
            <Btn type="submit" busy={busy} disabled={code.length !== 6} className="w-full">Xác nhận và vào trang quản trị</Btn>
          </form>
        )}
      </div>
    </main>
  );
}
