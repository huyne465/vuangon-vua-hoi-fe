import { useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { api, errorText } from "@/lib/admin/api";
import { bpsToPct, Empty, Field, inputCls, QueryState, vnd } from "./ui";

const th = "px-3 py-2 font-semibold";

/** Read-only: per-store balance + reconciliation. No payout actions (demo). */
export function ReconciliationTab() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const stores = useQuery({ queryKey: ["admin", "stores", ""], queryFn: () => api.stores() });
  const balances = useQueries({
    queries: (stores.data?.items ?? []).map((s) => ({ queryKey: ["admin", "balance", s.id], queryFn: () => api.balance(s.id) })),
  });
  const recon = useQuery({
    queryKey: ["admin", "reconciliation", from, to],
    queryFn: () => api.reconciliation(from || undefined, to || undefined),
  });

  return (
    <div className="space-y-8">
      <section aria-labelledby="bal-h" className="space-y-3">
        <h2 id="bal-h" className="text-lg font-bold text-[#182420]">Số dư từng quán</h2>
        <QueryState loading={stores.isPending} error={stores.error ? errorText(stores.error) : null} onRetry={() => void stores.refetch()} />
        {stores.isSuccess && !stores.data.items.length && <Empty>Chưa có quán.</Empty>}
        {stores.isSuccess && stores.data.items.length > 0 && (
          <div className="overflow-x-auto rounded-[8px] border border-[#D4D8D6] bg-white">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Số dư từng quán</caption>
              <thead className="bg-[#F0F2F1]">
                <tr>
                  <th scope="col" className={th}>Quán</th>
                  <th scope="col" className={`${th} text-right`}>Phải trả quán</th>
                  <th scope="col" className={`${th} text-right`}>Đã chi trả</th>
                  <th scope="col" className={`${th} text-right`}>Còn lại</th>
                  <th scope="col" className={`${th} text-right`}>Có thể chi trả</th>
                </tr>
              </thead>
              <tbody>
                {stores.data.items.map((s, i) => {
                  const b = balances[i];
                  return (
                    <tr key={s.id} className="border-t border-[#E8E8E8] text-[#182420]">
                      <th scope="row" className="px-3 py-2 font-semibold">{s.name}</th>
                      {b?.data ? (
                        <>
                          <td className="px-3 py-2 text-right">{vnd(b.data.sellerPayableVnd)}</td>
                          <td className="px-3 py-2 text-right">{vnd(b.data.paidOutVnd)}</td>
                          <td className="px-3 py-2 text-right font-semibold">{vnd(b.data.balanceVnd)}</td>
                          <td className="px-3 py-2 text-right">{vnd(b.data.availableVnd)}</td>
                        </>
                      ) : (
                        <td colSpan={4} className="px-3 py-2 text-[#54625E]">{b?.error ? errorText(b.error) : "Đang tải…"}</td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="rec-h" className="space-y-3">
        <h2 id="rec-h" className="text-lg font-bold text-[#182420]">Đối soát theo ngày bán</h2>
        <div className="flex flex-wrap gap-3">
          <Field label="Từ ngày">{(p) => <input {...p} type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} />}</Field>
          <Field label="Đến ngày" hint="Để trống: từ đầu tháng đến hôm nay">
            {(p) => <input {...p} type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} />}
          </Field>
        </div>
        <QueryState loading={recon.isPending} error={recon.error ? errorText(recon.error) : null} onRetry={() => void recon.refetch()} />
        {recon.isSuccess && (
          <>
            <p className="text-sm text-[#54625E]">Kỳ: {recon.data.from} → {recon.data.to}</p>
            {!recon.data.items.length ? (
              <Empty>Không có đơn đã nhận hoặc vắng mặt trong kỳ này.</Empty>
            ) : (
              <div className="overflow-x-auto rounded-[8px] border border-[#D4D8D6] bg-white">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Đối soát</caption>
                  <thead className="bg-[#F0F2F1]">
                    <tr>
                      <th scope="col" className={th}>Quán</th>
                      <th scope="col" className={`${th} text-right`}>Đã nhận (đơn / túi)</th>
                      <th scope="col" className={`${th} text-right`}>Doanh thu</th>
                      <th scope="col" className={`${th} text-right`}>Chưa chốt</th>
                      <th scope="col" className={`${th} text-right`}>Hoa hồng chưa chốt</th>
                      <th scope="col" className={`${th} text-right`}>Vắng mặt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recon.data.items.map((r) => (
                      <tr key={r.store.id} className="border-t border-[#E8E8E8] text-[#182420]">
                        <th scope="row" className="px-3 py-2 font-semibold">
                          {r.store.name}
                          <span className="block text-xs font-normal text-[#54625E]">Hoa hồng {bpsToPct(r.store.commissionBps)}</span>
                        </th>
                        <td className="px-3 py-2 text-right">{r.pickedUp.tickets} / {r.pickedUp.bags}</td>
                        <td className="px-3 py-2 text-right">{vnd(r.pickedUp.collectedVnd)}</td>
                        <td className="px-3 py-2 text-right">{vnd(r.unsettled.collectedVnd)}</td>
                        <td className="px-3 py-2 text-right">{vnd(r.unsettled.commissionVnd)}</td>
                        <td className="px-3 py-2 text-right">{r.noShows.tickets} đơn / {r.noShows.bags} túi</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
