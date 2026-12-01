import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { authErrorMessage } from "@/lib/api-messages";
import { formatDay } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import { pharmacyApi, PRESCRIPTION_STATUS } from "@/lib/pharmacy-api";
import type {
  PrescriptionOrder,
  PrescriptionOrderStatus,
} from "@/types/pharmacy";
import { PageTitle } from "@/components/coming-next";
import { PrescriptionButton } from "@/components/prescription-button";
import { DispenseButton } from "@/components/pharmacist/dispense-button";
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

const TABS: { status: PrescriptionOrderStatus; label: string }[] = [
  { status: "sent", label: "في الانتظار" },
  { status: "dispensed", label: "تم صرفها" },
];

export default async function PharmacistQueue({
  searchParams,
}: PageProps<"/pharmacist">) {
  const user = await requireRole("pharmacist");
  const { status: qStatus } = await searchParams;
  const status: PrescriptionOrderStatus =
    qStatus === "dispensed" ? "dispensed" : "sent";

  let orders: PrescriptionOrder[] = [];
  let error: string | undefined;
  try {
    orders = await pharmacyApi.queue(user.token, status);
  } catch (err) {
    error = authErrorMessage(err);
  }

  return (
    <>
      <PageTitle
        title="الوصفات الطبية"
        subtitle={
          status === "sent"
            ? `${orders.length} وصفة في الانتظار`
            : "آخر الوصفات التي تم صرفها"
        }
      />

      <div className="mb-4 flex gap-2">
        {TABS.map((t) => (
          <Button
            key={t.status}
            variant={t.status === status ? "default" : "outline"}
            asChild
          >
            <Link href={`/pharmacist?status=${t.status}`}>{t.label}</Link>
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
              <TableHead>المريض</TableHead>
              <TableHead>الطبيب</TableHead>
              <TableHead>تاريخ الكشف</TableHead>
              <TableHead>
                {status === "sent" ? "وقت الإرسال" : "وقت الصرف"}
              </TableHead>
              <TableHead>الحالة</TableHead>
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
                  {status === "sent"
                    ? "لا توجد وصفات في الانتظار"
                    : "لم يتم صرف وصفات بعد"}
                </TableCell>
              </TableRow>
            )}
            {orders.map((o) => {
              const s = PRESCRIPTION_STATUS[o.status];
              return (
                <TableRow key={o.id}>
                  <TableCell>
                    <p className="font-semibold">{o.patient_name}</p>
                    <p
                      dir="ltr"
                      className="text-end text-xs text-muted-foreground"
                    >
                      {o.patient_phone}
                    </p>
                  </TableCell>
                  <TableCell>{o.doctor_name}</TableCell>
                  <TableCell>{formatDay(o.visit_date)}</TableCell>
                  <TableCell>
                    {formatDate(
                      o.status === "sent"
                        ? o.sent_at
                        : (o.dispensed_at ?? o.sent_at),
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={s.variant}>{s.label}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap justify-end gap-2">
                      <PrescriptionButton
                        path={o.prescription_path}
                        label="الوصفة"
                      />
                      {o.status === "sent" && <DispenseButton orderId={o.id} />}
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
