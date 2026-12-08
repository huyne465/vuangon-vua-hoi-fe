import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, errorText, type AdminStore, type StoreStatus } from "@/lib/admin/api";
import { Btn, bpsToPct, Empty, Field, fmtDate, inputCls, Modal, QueryState, StatusTag } from "./ui";

export function StoresTab() {
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<AdminStore | null>(null);
  const [members, setMembers] = useState<AdminStore | null>(null);
  const query = useQuery({ queryKey: ["admin", "stores", q], queryFn: () => api.stores(q || undefined) });
  const items = query.data?.items ?? [];

  return (
    <div className="space-y-4">
      <form
        role="search"
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setQ(text.trim());
        }}
      >
        <Field label="Tìm quán (tên hoặc slug)">
          {(p) => <input {...p} type="search" className={`${inputCls} sm:w-72`} value={text} onChange={(e) => setText(e.target.value)} />}
        </Field>
        <Btn type="submit">Tìm</Btn>
      </form>
      <QueryState loading={query.isPending} error={query.error ? errorText(query.error) : null} onRetry={() => void query.refetch()} />
      {query.isSuccess && !items.length && <Empty>Không có quán nào.</Empty>}
      {items.length > 0 && (
        <div className="overflow-x-auto rounded-[8px] border border-[#D4D8D6] bg-white">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Danh sách quán</caption>
            <thead className="bg-[#F0F2F1] text-[#182420]">
              <tr>
                {["Quán", "Địa chỉ", "Trạng thái", "Hoa hồng", ""].map((h) => (
                  <th key={h} scope="col" className="px-3 py-2 font-semibold">{h || <span className="sr-only">Thao tác</span>}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((s) => (
                <tr key={s.id} className="border-t border-[#E8E8E8]">
                  <th scope="row" className="px-3 py-2 font-semibold text-[#182420]">
                    {s.name}
                    <span className="block text-xs font-normal text-[#54625E]">{s.slug}</span>
                  </th>
                  <td className="px-3 py-2 text-[#182420]">{[s.address, s.district].filter(Boolean).join(", ")}</td>
                  <td className="px-3 py-2"><StatusTag status={s.status} /></td>
                  <td className="px-3 py-2 text-[#182420]">{bpsToPct(s.commissionBps)}</td>
                  <td className="space-x-2 whitespace-nowrap px-3 py-2">
                    <Btn type="button" tone="plain" onClick={() => setEdit(s)} aria-label={`Sửa ${s.name}`}>Sửa</Btn>
                    <Btn type="button" tone="plain" onClick={() => setMembers(s)} aria-label={`Thành viên ${s.name}`}>Thành viên</Btn>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edit && <EditDialog key={edit.id} store={edit} onClose={() => setEdit(null)} />}
      {members && <MembersDialog store={members} onClose={() => setMembers(null)} />}
    </div>
  );
}

function EditDialog({ store, onClose }: { store: AdminStore; onClose: () => void }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<StoreStatus>(store.status);
  const [pct, setPct] = useState(String(store.commissionBps / 100));
  const [err, setErr] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: (b: Parameters<typeof api.patchStore>[1]) => api.patchStore(store.id, b),
    onSuccess: () => {
      toast.success("Đã lưu thay đổi");
      void qc.invalidateQueries({ queryKey: ["admin", "stores"] });
      void qc.invalidateQueries({ queryKey: ["admin", "reconciliation"] });
      onClose();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const submit = () => {
    const pc = Number(pct);
    if (pct.trim() === "" || !(pc >= 0 && pc <= 100)) return setErr("Hoa hồng từ 0 đến 100%");
    setErr(null);
    m.mutate({ status, commissionBps: Math.round(pc * 100) });
  };
  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={submit}
      title={`Sửa "${store.name}"`}
      footer={
        <>
          <Btn type="button" tone="plain" onClick={onClose}>Hủy</Btn>
          <Btn type="submit" busy={m.isPending}>Lưu</Btn>
        </>
      }
    >
      <Field label="Trạng thái">
        {(p) => (
          <select {...p} className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as StoreStatus)}>
            <option value="ACTIVE">Đang bán (ACTIVE)</option>
            <option value="INACTIVE">Tạm ngưng (INACTIVE)</option>
            {store.status === "DRAFT" && <option value="DRAFT">Nháp (DRAFT)</option>}
          </select>
        )}
      </Field>
      <Field label="Hoa hồng (%)" error={err}>
        {(p) => <input {...p} className={inputCls} inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} />}
      </Field>
    </Modal>
  );
}

function MembersDialog({ store, onClose }: { store: AdminStore; onClose: () => void }) {
  const q = useQuery({ queryKey: ["admin", "members", store.id], queryFn: () => api.members(store.id) });
  const items = q.data?.items ?? [];
  return (
    <Modal open onClose={onClose} title={`Thành viên "${store.name}"`} footer={<Btn type="button" tone="plain" onClick={onClose}>Đóng</Btn>}>
      <QueryState loading={q.isPending} error={q.error ? errorText(q.error) : null} onRetry={() => void q.refetch()} />
      {q.isSuccess && !items.length && <Empty>Quán chưa có thành viên.</Empty>}
      <ul className="space-y-2">
        {items.map((m) => (
          <li key={m.userId} className="flex justify-between gap-2 text-sm text-[#182420]">
            <span>{m.fullName ?? m.email ?? m.userId}{m.fullName && m.email ? ` · ${m.email}` : ""}</span>
            <span className="text-[#54625E]">{m.role} · {fmtDate(m.createdAt)}</span>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
