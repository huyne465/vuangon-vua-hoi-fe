import { useId, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export const vnd = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;
export const bpsToPct = (bps: number) => `${bps / 100}%`;
export const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }) : "—";

const TAGS: Record<string, [string, string]> = {
  pending: ["Chờ duyệt", "bg-[#8A5A00]"],
  approved: ["Đã duyệt", "bg-[#1F6B3A]"],
  rejected: ["Từ chối", "bg-[#A3281B]"],
  ACTIVE: ["Đang bán", "bg-[#1F6B3A]"],
  INACTIVE: ["Tạm ngưng", "bg-[#54625E]"],
  DRAFT: ["Nháp", "bg-[#3B4B7A]"],
};
/** Solid square tag (no pale chips). */
export function StatusTag({ status }: { status: string }) {
  const [text, bg] = TAGS[status] ?? [status, "bg-[#54625E]"];
  return <span className={cn("inline-block rounded-[3px] px-2 py-0.5 text-xs font-semibold text-white", bg)}>{text}</span>;
}

export function Btn({ busy, children, disabled, tone = "primary", ...p }: ButtonProps & { busy?: boolean; tone?: "primary" | "danger" | "plain" }) {
  const toneCls =
    tone === "primary"
      ? "bg-[#C3441B] text-white hover:bg-[#A63612]"
      : tone === "danger"
        ? "bg-[#A3281B] text-white hover:bg-[#861F14]"
        : "border border-[#B8BEBB] bg-white text-[#182420] hover:bg-[#F0F2F1]";
  return (
    <Button {...p} disabled={disabled || busy} className={cn("min-h-9 rounded-[8px] focus-visible:ring-2 focus-visible:ring-[#182420]", toneCls, p.className)}>
      {busy && <Loader2 className="animate-spin" aria-hidden />}
      {children}
    </Button>
  );
}

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string | null | undefined;
  hint?: string;
  children: (a: { id: string; "aria-invalid": boolean; "aria-describedby"?: string | undefined }) => ReactNode;
}) {
  const id = useId();
  const msgId = `${id}-msg`;
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium text-[#182420]">
        {label}
      </label>
      {children({ id, "aria-invalid": !!error, "aria-describedby": error || hint ? msgId : undefined })}
      {(error || hint) && (
        <p id={msgId} role={error ? "alert" : undefined} className={cn("text-xs", error ? "font-medium text-[#A3281B]" : "text-[#54625E]")}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

export const inputCls =
  "w-full rounded-[8px] border border-[#8C9693] bg-white px-3 py-2 text-sm text-[#182420] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#182420] aria-[invalid=true]:border-[#A3281B]";

/** Radix dialog: focus trap, Esc, focus return are built in. */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer: ReactNode;
  onSubmit?: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit?.();
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className={description ? "text-[#54625E]" : "sr-only"}>{description ?? title}</DialogDescription>
          </DialogHeader>
          {children}
          <DialogFooter className="gap-2 sm:space-x-0">{footer}</DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-[8px] border border-dashed border-[#B8BEBB] p-8 text-center text-sm text-[#54625E]">{children}</p>;
}

export function QueryState({ loading, error, onRetry }: { loading: boolean; error: string | null; onRetry: () => void }) {
  if (loading) return <p role="status" className="p-6 text-sm text-[#54625E]">Đang tải…</p>;
  if (error)
    return (
      <div role="alert" className="flex items-center gap-3 rounded-[8px] border border-[#A3281B] p-4 text-sm text-[#A3281B]">
        {error}
        <Btn tone="plain" onClick={onRetry} type="button">Thử lại</Btn>
      </div>
    );
  return null;
}

export function PhotoGrid({ urls, alt }: { urls: string[]; alt: string }) {
  if (!urls.length) return <p className="text-sm text-[#54625E]">Không có ảnh</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {urls.map((u, i) => (
        <li key={u}>
          <a href={u} target="_blank" rel="noreferrer" className="block focus-visible:outline-2 focus-visible:outline-[#182420]">
            <img src={u} alt={`${alt} ${i + 1}`} loading="lazy" className="h-24 w-24 rounded-[6px] border border-[#D4D8D6] object-cover" />
          </a>
        </li>
      ))}
    </ul>
  );
}
