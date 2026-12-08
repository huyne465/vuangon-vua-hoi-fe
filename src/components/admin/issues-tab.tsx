import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, errorText, type AppStatus, type Issue } from "@/lib/admin/api";
import { Btn, Empty, Field, fmtDate, inputCls, Modal, PhotoGrid, QueryState, StatusTag, vnd } from "./ui";

const FILTERS: [AppStatus, string][] = [
  ["pending", "Chờ xử lý"],
  ["approved", "Đã hoàn tiền"],
  ["rejected", "Từ chối"],
];

export function IssuesTab() {
  const qc = useQueryClient();
  const [status, setStatus] = useState<AppStatus>("pending");
  const [target, setTarget] = useState<{ issue: Issue; kind: "approve" | "reject" } | null>(null);
  const q = useQuery({ queryKey: ["admin", "issues", status], queryFn: () => api.issues(status) });
  const items = q.data?.items ?? [];
  const done = () => {
    setTarget(null);
    void qc.invalidateQueries({ queryKey: ["admin", "issues"] });
    void qc.invalidateQueries({ queryKey: ["admin", "balance"] });
  };

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-2">
        {FILTERS.map(([v, label]) => (
          <Btn key={v} type="button" tone={status === v ? "primary" : "plain"} aria-pressed={status === v} onClick={() => setStatus(v)}>
            {label}
          </Btn>
        ))}
      </div>
      <QueryState loading={q.isPending} error={q.error ? errorText(q.error) : null} onRetry={() => void q.refetch()} />
      {q.isSuccess && !items.length && <Empty>Không có báo lỗi nào.</Empty>}
      <ul className="space-y-3">
        {items.map((i) => (
          <li key={i.id} className="space-y-2 rounded-[8px] border border-[#D4D8D6] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-[#182420]">
                {i.store.name} · {i.reservation.bagName} <span className="font-normal text-[#54625E]">#{i.reservation.code}</span>
              </h2>
              <StatusTag status={i.status} />
            </div>
            <p className="text-sm text-[#182420]">{i.description}</p>
            <p className="text-xs text-[#54625E]">
              {i.user.email ?? "—"} · gửi {fmtDate(i.createdAt)} · {i.reservation.quantity} túi · {vnd(i.reservation.totalPrice)} (đã trả {vnd(i.reservation.paidVnd)})
            </p>
            <PhotoGrid urls={i.photoUrl ? [i.photoUrl] : []} alt="Ảnh báo lỗi" />
            {i.adminNote && <p className="text-sm text-[#182420]"><strong>Ghi chú:</strong> {i.adminNote}</p>}
            {i.status === "pending" && (
              <div className="flex gap-2 pt-1">
                <Btn type="button" onClick={() => setTarget({ issue: i, kind: "approve" })}>Duyệt (hoàn tiền)</Btn>
                <Btn type="button" tone="danger" onClick={() => setTarget({ issue: i, kind: "reject" })}>Từ chối</Btn>
              </div>
            )}
          </li>
        ))}
      </ul>
      {target && <IssueDialog key={target.issue.id + target.kind} {...target} onClose={() => setTarget(null)} onDone={done} />}
    </div>
  );
}

function IssueDialog({ issue, kind, onClose, onDone }: { issue: Issue; kind: "approve" | "reject"; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const approve = kind === "approve";
  const m = useMutation({
    mutationFn: (n: string) => (approve ? api.approveIssue(issue.id) : api.rejectIssue(issue.id, n)),
    onSuccess: () => {
      toast.success(approve ? "Đã duyệt, khoản hoàn tiền được ghi nhận" : "Đã từ chối báo lỗi");
      onDone();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const submit = () => {
    const n = note.trim();
    const e = !approve && !n ? "Vui lòng nhập lý do" : n.length > 500 ? "Tối đa 500 ký tự" : null;
    setErr(e);
    if (!e) m.mutate(n);
  };
  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={submit}
      title={approve ? "Duyệt báo lỗi và hoàn tiền" : "Từ chối báo lỗi"}
      description={approve ? `Hoàn tiền cho đơn #${issue.reservation.code} của ${issue.store.name}. Không thể hoàn tác.` : "Lý do sẽ hiển thị cho người mua."}
      footer={
        <>
          <Btn type="button" tone="plain" onClick={onClose}>Hủy</Btn>
          <Btn type="submit" tone={approve ? "primary" : "danger"} busy={m.isPending}>
            {approve ? "Xác nhận hoàn tiền" : "Xác nhận từ chối"}
          </Btn>
        </>
      }
    >
      {!approve && (
        <Field label="Lý do từ chối" error={err}>
          {(p) => <textarea {...p} className={inputCls} rows={4} maxLength={600} value={note} onChange={(e) => setNote(e.target.value)} />}
        </Field>
      )}
    </Modal>
  );
}
