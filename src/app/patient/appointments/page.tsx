import Link from "next/link";
import {
  CalendarDays,
  Clock,
  FileText,
  Receipt,
  Stethoscope,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { authErrorMessage } from "@/lib/api-messages";
import { bookingApi } from "@/lib/booking-api";
import { pharmacyApi } from "@/lib/pharmacy-api";
import { cairoToday, formatDay } from "@/lib/dates";
import { formatMoney, formatTime } from "@/lib/format";
import type { MyAppointment } from "@/types/booking";
import type { PrescriptionOrder } from "@/types/pharmacy";
import { PageTitle } from "@/components/coming-next";
import { PrescriptionButton } from "@/components/prescription-button";
import { SendToPharmacy } from "@/components/patient/send-to-pharmacy";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function statusOf(a: MyAppointment, today: string) {
  if (a.status === "cancelled")
    return { label: "ملغي", variant: "destructive" as const };
  if (a.status === "attended")
    return { label: "تم الكشف", variant: "default" as const };
  if (a.appointment_date < today)
    return { label: "لم يحضر", variant: "secondary" as const };
  return { label: "محجوز", variant: "outline" as const };
}

function AppointmentCard({
  a,
  today,
  pharmacy,
}: {
  a: MyAppointment;
  today: string;
  pharmacy?: PrescriptionOrder;
}) {
  const status = statusOf(a, today);
  return (
    <article className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 font-bold">
            <Stethoscope className="size-4 text-primary" />
            {a.doctor.profile.full_name}
          </p>
          <p className="text-sm text-muted-foreground">{a.doctor.specialty}</p>
        </div>
        <Badge variant={status.variant}>{status.label}</Badge>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <span className="flex items-center gap-1.5">
          <CalendarDays className="size-4 text-muted-foreground" />
          {formatDay(a.appointment_date)}
        </span>
        <span className="flex items-center gap-1.5">
          <Clock className="size-4 text-muted-foreground" />
          {formatTime(a.start_time)} – {formatTime(a.end_time)}
        </span>
        <span className="flex items-center gap-1.5">
          <Receipt className="size-4 text-muted-foreground" />
          {formatMoney(a.fee)}
          {a.payment && (
            <span className="text-muted-foreground">
              · {a.payment.method === "card" ? "بطاقة" : "نقدًا"} ·
              {a.source === "online" ? "عبر الإنترنت" : "من العيادة"}
            </span>
          )}
        </span>
      </div>

      {a.payment?.gateway_reference && (
        <p className="text-xs text-muted-foreground">
          رقم العملية:
          <span dir="ltr" className="font-mono">
            {a.payment.gateway_reference}
          </span>
        </p>
      )}

      {a.status === "attended" && (
        <div className="grid gap-1 rounded-lg bg-muted/50 p-3 text-sm">
          <p className="flex items-center gap-1.5 font-semibold">
            <FileText className="size-4" /> التشخيص
          </p>
          <p className="text-muted-foreground">
            {a.diagnosis ?? "لم يكتب الطبيب تشخيصًا"}
          </p>
          {a.prescription_path ? (
            <div className="mt-1 flex flex-wrap items-start gap-3">
              <PrescriptionButton
                path={a.prescription_path}
                label="تحميل الوصفة الطبية"
              />
              <SendToPharmacy appointmentId={a.id} order={pharmacy} />
            </div>
          ) : (
            a.diagnosis && (
              <p className="text-xs text-muted-foreground">
                الوصفة الطبية ورقية من العيادة
              </p>
            )
          )}
        </div>
      )}
    </article>
  );
}

export default async function PatientAppointments() {
  const user = await requireRole("patient");
  const today = cairoToday();

  let appointments: MyAppointment[] = [];
  let prescriptions: PrescriptionOrder[] = [];
  let error: string | undefined;
  try {
    [appointments, prescriptions] = await Promise.all([
      bookingApi.myAppointments(user.token),
      pharmacyApi.mine(user.token),
    ]);
  } catch (err) {
    error = authErrorMessage(err);
  }

  const upcoming = appointments
    .filter((a) => a.status === "booked" && a.appointment_date >= today)
    .reverse();
  const past = appointments.filter((a) => !upcoming.includes(a));
  const pharmacyOf = new Map(prescriptions.map((o) => [o.appointment_id, o]));

  return (
    <>
      <PageTitle title="سجل حجوزاتي" subtitle={`${appointments.length} حجز`} />

      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!error && appointments.length === 0 && (
        <div className="grid justify-items-center gap-3 rounded-xl border border-dashed bg-card p-10 text-center">
          <p className="text-muted-foreground">لا توجد حجوزات بعد</p>
          <Button asChild>
            <Link href="/patient">احجز كشف</Link>
          </Button>
        </div>
      )}

      {upcoming.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-bold">الحجوزات القادمة</h2>
          <div className="grid gap-3">
            {upcoming.map((a) => (
              <AppointmentCard key={a.id} a={a} today={today} />
            ))}
          </div>
        </section>
      )}

      {past.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">الحجوزات السابقة</h2>
          <div className="grid gap-3">
            {past.map((a) => (
              <AppointmentCard
                key={a.id}
                a={a}
                today={today}
                pharmacy={pharmacyOf.get(a.id)}
              />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
