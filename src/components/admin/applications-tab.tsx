import { useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, errorText, type AppStatus, type StoreApplication } from "@/lib/admin/api";
import { Btn, Empty, Field, fmtDate, inputCls, Modal, PhotoGrid, QueryState, StatusTag } from "./ui";

const FILTERS: [AppStatus, string][] = [
  ["pending", "Chờ duyệt"],
  ["approved", "Đã duyệt"],
  ["rejected", "Từ chối"],
];

export function ApplicationsTab() {
  const qc = useQueryClient();
  const [status, setStatus] = useState<AppStatus>("pending");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"approve" | "reject" | null>(null);

  const q = useInfiniteQuery({
    queryKey: ["admin", "applications", status],
    queryFn: ({ pageParam }) => api.applications(status, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.nextCursor ?? undefined,
  });
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  const selected = items.find((a) => a.id === selectedId) ?? null;
  const done = () => {
    setDialog(null);
    setSelectedId(null);
    void qc.invalidateQueries({ queryKey: ["admin", "applications"] });
    void qc.invalidateQueries({ queryKey: ["admin", "stores"] });
  };

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-2">
        {FILTERS.map(([v, label]) => (
          <Btn key={v} type="button" tone={status === v ? "primary" : "plain"} aria-pressed={status === v} onClick={() => { setStatus(v); setSelectedId(null); }}>
            {label}
          </Btn>
        ))}
      </div>

      <QueryState loading={q.isPending} error={q.error ? errorText(q.error) : null} onRetry={() => void q.refetch()} />
      {q.isSuccess && !items.length && <Empty>Không có hồ sơ nào ở trạng thái này.</Empty>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        {items.length > 0 && (
          <ul className="space-y-2" aria-label="Danh sách hồ sơ">
            {items.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(a.id)}
                  aria-current={a.id === selectedId}
                  className={`w-full rounded-[8px] border p-3 text-left focus-visible:outline-2 focus-visible:outline-[#182420] ${a.id === selectedId ? "border-[#C3441B] bg-[#FFF8F4]" : "border-[#D4D8D6] bg-white hover:bg-[#F7F8F7]"}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#182420]">{a.name}</span>
                    <StatusTag status={a.status} />
                  </span>
                  <span className="mt-1 block text-xs text-[#54625E]">
                    {a.applicant.email ?? a.applicant.fullName ?? "—"} · {fmtDate(a.createdAt)}
                  </span>
                </button>
              </li>
            ))}
            {q.hasNextPage && (
              <li>
                <Btn tone="plain" type="button" busy={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>
                  Tải thêm
                </Btn>
              </li>
            )}
          </ul>
        )}

        {selected && (
          <section aria-label={`Chi tiết hồ sơ ${selected.name}`} className="space-y-3 rounded-[8px] border border-[#D4D8D6] bg-white p-4">
            <ApplicationDetail a={selected} />
            {selected.status === "pending" && (
              <div className="flex gap-2 pt-2">
                <Btn type="button" onClick={() => setDialog("approve")}>Duyệt</Btn>
                <Btn type="button" tone="danger" onClick={() => setDialog("reject")}>Từ chối</Btn>
              </div>
            )}
          </section>
        )}
      </div>

      {selected && <ApproveDialog a={selected} open={dialog === "approve"} onClose={() => setDialog(null)} onDone={done} />}
      {selected && <RejectDialog a={selected} open={dialog === "reject"} onClose={() => setDialog(null)} onDone={done} />}
    </div>
  );
}

function ApplicationDetail({ a }: { a: StoreApplication }) {
  const rows: [string, string][] = [
    ["Loại", a.category],
    ["Mã số thuế / GPKD", a.taxCode],
    ["Điện thoại", a.phone],
    ["Địa chỉ", [a.address, a.district].filter(Boolean).join(", ")],
    ["Người gửi", [a.applicant.fullName, a.applicant.email].filter(Boolean).join(" · ") || "—"],
    ["Ngày gửi", fmtDate(a.createdAt)],
  ];
  return (
    <>
      <h2 className="flex items-center gap-2 text-lg font-bold text-[#182420]">
        {a.name} <StatusTag status={a.status} />
      </h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-[#54625E]">{k}</dt>
            <dd className="break-words text-[#182420]">{v}</dd>
          </div>
        ))}
      </dl>
      {a.description && <p className="text-sm text-[#182420]">{a.description}</p>}
      <PhotoGrid urls={a.photoUrls} alt={`Ảnh món của ${a.name}`} />
      {a.adminNote && <p className="text-sm text-[#182420]"><strong>Ghi chú admin:</strong> {a.adminNote}</p>}
    </>
  );
}

function ApproveDialog({ a, open, onClose, onDone }: { a: StoreApplication; open: boolean; onClose: () => void; onDone: () => void }) {
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [pct, setPct] = useState("10");
  const [errs, setErrs] = useState<Partial<Record<"lat" | "lng" | "pct", string>>>({});
  const m = useMutation({
    mutationFn: (body: Parameters<typeof api.approveApplication>[1]) => api.approveApplication(a.id, body),
    onSuccess: (r) => {
      toast.success(`Đã duyệt, tạo quán "${r.store.name}"`);
      onDone();
    },
    onError: (e) => toast.error(errorText(e)),
  });

  const submit = () => {
    const e: Partial<Record<"lat" | "lng" | "pct", string>> = {};
    const num = (s: string) => (s.trim() === "" ? undefined : Number(s));
    const la = num(lat), ln = num(lng), pc = Number(pct);
    if (la !== undefined && !(la >= -90 && la <= 90)) e.lat = "Vĩ độ từ -90 đến 90";
    if (ln !== undefined && !(ln >= -180 && ln <= 180)) e.lng = "Kinh độ từ -180 đến 180";
    if (pct.trim() === "" || !(pc >= 0 && pc <= 100)) e.pct = "Hoa hồng từ 0 đến 100%";
    setErrs(e);
    if (Object.keys(e).length) return;
    m.mutate({ ...(la !== undefined && { lat: la }), ...(ln !== undefined && { lng: ln }), commissionBps: Math.round(pc * 100) });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      onSubmit={submit}
      title={`Duyệt "${a.name}"`}
      description="Quán sẽ được tạo ở trạng thái đang bán và người gửi trở thành chủ quán."
      footer={
        <>
          <Btn type="button" tone="plain" onClick={onClose}>Hủy</Btn>
          <Btn type="submit" busy={m.isPending}>Xác nhận duyệt</Btn>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Vĩ độ (tùy chọn)" error={errs.lat}>
          {(p) => <input {...p} className={inputCls} inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} />}
        </Field>
        <Field label="Kinh độ (tùy chọn)" error={errs.lng}>
          {(p) => <input {...p} className={inputCls} inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} />}
        </Field>
      </div>
      <Field label="Hoa hồng (%)" error={errs.pct} hint="Mặc định 10%">
        {(p) => <input {...p} className={inputCls} inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} />}
      </Field>
    </Modal>
  );
}

function RejectDialog({ a, open, onClose, onDone }: { a: StoreApplication; open: boolean; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: (n: string) => api.rejectApplication(a.id, n),
    onSuccess: () => {
      toast.success("Đã từ chối hồ sơ");
      onDone();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const submit = () => {
    const n = note.trim();
    const e = !n ? "Vui lòng nhập lý do" : n.length > 500 ? "Tối đa 500 ký tự" : null;
    setErr(e);
    if (!e) m.mutate(n);
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      onSubmit={submit}
      title={`Từ chối "${a.name}"`}
      description="Lý do sẽ được gửi tới người đăng ký."
      footer={
        <>
          <Btn type="button" tone="plain" onClick={onClose}>Hủy</Btn>
          <Btn type="submit" tone="danger" busy={m.isPending}>Xác nhận từ chối</Btn>
        </>
      }
    >
      <Field label="Lý do từ chối" error={err}>
        {(p) => <textarea {...p} className={inputCls} rows={4} maxLength={600} value={note} onChange={(e) => setNote(e.target.value)} />}
      </Field>
    </Modal>
  );
}
