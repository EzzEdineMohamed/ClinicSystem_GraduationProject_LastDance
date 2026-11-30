import Link from "next/link";
import { CalendarDays, Plus } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { authErrorMessage } from "@/lib/api-messages";
import { addDays, cairoToday, formatDay } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import {
  ORDER_STATUS,
  orderPerson,
  servicesApi,
  SERVICE_TYPE_LABEL,
} from "@/lib/services-api";
import type { ServiceOrder } from "@/types/services";
import { PageTitle } from "@/components/coming-next";
import { CancelServiceOrder } from "@/components/nurse/cancel-service-order";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function NurseServiceOrders({
  searchParams,
}: PageProps<"/nurse/services">) {
  const user = await requireRole("nurse");
  const today = cairoToday();
  const { date: qDate } = await searchParams;
  const date =
    typeof qDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(qDate)
      ? qDate
      : today;

  let orders: ServiceOrder[] = [];
  let error: string | undefined;
  try {
    orders = await servicesApi.dayOrders(user.token, date);
  } catch (err) {
    error = authErrorMessage(err);
  }

  const active = orders.filter((o) => o.status !== "cancelled");
  const dayHref = (d: string) => `/nurse/services?date=${d}`;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageTitle
          title="التحاليل والأشعة"
          subtitle={`${formatDay(date)} · ${active.filter((o) => o.type === "lab").length} تحليل · ${
            active.filter((o) => o.type === "radiology").length
          } أشعة`}
        />
        <Button asChild>
          <Link href="/nurse/services/new">
            <Plus /> حجز تحليل أو أشعة
          </Link>
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <form method="get" className="flex items-end gap-2">
          <label className="grid gap-1 text-sm">
            اليوم
            <Input
              type="date"
              name="date"
              defaultValue={date}
              className="w-44"
              dir="ltr"
            />
          </label>
          <Button type="submit">
            <CalendarDays /> عرض
          </Button>
        </form>
        <div className="flex gap-1">
          <Button variant="outline" size="sm" asChild>
            <Link href={dayHref(addDays(date, -1))}>اليوم السابق</Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={dayHref(today)}>اليوم</Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={dayHref(addDays(date, 1))}>اليوم التالي</Link>
          </Button>
        </div>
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
              <TableHead>النوع</TableHead>
              <TableHead>الدور</TableHead>
              <TableHead>المريض</TableHead>
              <TableHead>الموبايل</TableHead>
              <TableHead>الخدمة</TableHead>
              <TableHead>الدفع</TableHead>
              <TableHead>الحالة</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="py-10 text-center text-muted-foreground"
                >
                  لا توجد طلبات في هذا اليوم
                </TableCell>
              </TableRow>
            )}
            {orders.map((o) => {
              const person = orderPerson(o);
              const status = ORDER_STATUS[o.status];
              return (
                <TableRow
                  key={o.id}
                  className={o.status === "cancelled" ? "opacity-60" : ""}
                >
                  <TableCell>{SERVICE_TYPE_LABEL[o.type]}</TableCell>
                  <TableCell className="text-lg font-extrabold">
                    {o.queue_number}
                  </TableCell>
                  <TableCell>
                    <span className="font-semibold">{person.name}</span>{" "}
                    {!person.hasFile && (
                      <Badge variant="secondary">بدون ملف</Badge>
                    )}
                  </TableCell>
                  <TableCell dir="ltr" className="text-start">
                    {person.phone}
                  </TableCell>
                  <TableCell>{o.service_name}</TableCell>
                  <TableCell>
                    {formatMoney(Number(o.price))}
                    <div className="text-xs text-muted-foreground">
                      {o.payment_method === "card" ? "بطاقة" : "نقدًا"}
                      {o.payment_status === "refunded" && " · مسترد"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </TableCell>
                  <TableCell>
                    {o.status === "waiting" && <CancelServiceOrder order={o} />}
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
