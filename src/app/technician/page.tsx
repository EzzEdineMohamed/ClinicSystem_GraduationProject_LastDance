import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { authErrorMessage } from "@/lib/api-messages";
import { cairoToday, formatDay } from "@/lib/dates";
import {
  ORDER_STATUS,
  orderPerson,
  servicesApi,
  SERVICE_TYPE_LABEL,
} from "@/lib/services-api";
import type { ServiceOrder, ServiceType } from "@/types/services";
import { PageTitle } from "@/components/coming-next";
import { DoneButton } from "@/components/technician/done-button";
import { ResultDialog } from "@/components/technician/result-dialog";
import { ResultButton } from "@/components/result-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function TechnicianQueue({
  searchParams,
}: PageProps<"/technician">) {
  const user = await requireRole("technician");
  const today = cairoToday();
  const { type: qType } = await searchParams;
  const type: ServiceType = qType === "radiology" ? "radiology" : "lab";

  let orders: ServiceOrder[] = [];
  let error: string | undefined;
  try {
    orders = await servicesApi.queue(user.token, today, type);
  } catch (err) {
    error = authErrorMessage(err);
  }

  const waiting = orders.filter((o) => o.status === "waiting").length;

  return (
    <>
      <PageTitle
        title="طابور اليوم"
        subtitle={`${formatDay(today)} · ${waiting} في الانتظار`}
      />

      {/* التحاليل / الأشعة */}
      <div className="mb-4 flex gap-2">
        {(["lab", "radiology"] as const).map((t) => (
          <Button key={t} variant={t === type ? "default" : "outline"} asChild>
            <Link href={`/technician?type=${t}`}>{SERVICE_TYPE_LABEL[t]}</Link>
          </Button>
        ))}
      </div>

      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الدور</TableHead>
              <TableHead>المريض</TableHead>
              <TableHead>الخدمة</TableHead>
              <TableHead>الحالة</TableHead>
              <TableHead>الخلاصة</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-10 text-center text-muted-foreground"
                >
                  لا توجد طلبات {SERVICE_TYPE_LABEL[type]} اليوم
                </TableCell>
              </TableRow>
            )}
            {orders.map((o) => {
              const person = orderPerson(o);
              const status = ORDER_STATUS[o.status];
              return (
                <TableRow key={o.id}>
                  <TableCell className="text-lg font-extrabold">
                    {o.queue_number}
                  </TableCell>
                  <TableCell>
                    <span className="font-semibold">{person.name}</span>{" "}
                    {!person.hasFile && (
                      <Badge variant="secondary">نتيجة ورقية</Badge>
                    )}
                  </TableCell>
                  <TableCell>{o.service_name}</TableCell>
                  <TableCell>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </TableCell>
                  <TableCell className="max-w-xs whitespace-normal text-sm text-muted-foreground">
                    {o.result_summary ?? "—"}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap justify-end gap-2">
                      {o.status === "waiting" && <DoneButton orderId={o.id} />}
                      {(o.status === "done" || o.status === "result_ready") && (
                        <ResultDialog order={o} />
                      )}
                      {o.result_path && <ResultButton path={o.result_path} />}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
