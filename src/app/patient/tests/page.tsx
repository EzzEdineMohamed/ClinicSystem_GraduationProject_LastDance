import Link from "next/link";
import {
  CalendarDays,
  FileText,
  Info,
  Phone,
  Receipt,
  Ticket,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { authErrorMessage } from "@/lib/api-messages";
import { cairoToday, formatDay } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { servicesApi, SERVICE_TYPE_LABEL } from "@/lib/services-api";
import type { ServiceOrder, ServiceType } from "@/types/services";
import { PageTitle } from "@/components/coming-next";
import { ResultButton } from "@/components/result-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

/** الحالة كما تظهر للمريض */
function statusOf(o: ServiceOrder, today: string) {
  if (o.status === "cancelled")
    return { label: "ملغي", variant: "destructive" as const };
  if (o.status === "result_ready")
    return { label: "النتيجة جاهزة", variant: "default" as const };
  if (o.status === "done")
    return { label: "جارٍ تجهيز النتيجة", variant: "secondary" as const };
  if (o.order_date < today)
    return { label: "لم يتم", variant: "secondary" as const };
  return { label: "محجوز", variant: "outline" as const };
}

function OrderCard({ o, today }: { o: ServiceOrder; today: string }) {
  const status = statusOf(o, today);
  const upcoming = o.status === "waiting" && o.order_date >= today;
  return (
    <article className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-bold">{o.service_name}</p>
        <Badge variant={status.variant}>{status.label}</Badge>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <span className="flex items-center gap-1.5">
          <CalendarDays className="size-4 text-muted-foreground" />{" "}
          {formatDay(o.order_date)}
        </span>
        {upcoming && (
          <span className="flex items-center gap-1.5">
            <Ticket className="size-4 text-muted-foreground" /> رقم الدور:{" "}
            <b>{o.queue_number}</b>
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <Receipt className="size-4 text-muted-foreground" />{" "}
          {formatMoney(Number(o.price))}
          <span className="text-muted-foreground">
            · {o.payment_method === "card" ? "بطاقة" : "نقدًا"}
            {o.payment_status === "refunded" && " · مسترد"}
          </span>
        </span>
      </div>

      {upcoming && o.service?.instructions && (
        <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <Info className="mt-0.5 size-4 shrink-0" /> {o.service.instructions}
        </p>
      )}

      {o.status === "result_ready" && (
        <div className="grid gap-1 rounded-lg bg-muted/50 p-3 text-sm">
          <p className="flex items-center gap-1.5 font-semibold">
            <FileText className="size-4" /> الخلاصة
          </p>
          <p className="text-muted-foreground">
            {o.result_summary ?? "راجع التقرير المرفق"}
          </p>
          {o.result_path && (
            <div className="mt-1">
              <ResultButton path={o.result_path} label="تنزيل التقرير" />
            </div>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            اعرض النتيجة على طبيبك لمعرفة ما تعنيه.
          </p>
        </div>
      )}
    </article>
  );
}

export default async function PatientTests({
  searchParams,
}: PageProps<"/patient/tests">) {
  const user = await requireRole("patient");
  const today = cairoToday();
  const { type: qType } = await searchParams;
  const type: ServiceType = qType === "radiology" ? "radiology" : "lab";

  let orders: ServiceOrder[] = [];
  let error: string | undefined;
  try {
    orders = await servicesApi.myOrders(user.token, type);
  } catch (err) {
    error = authErrorMessage(err);
  }

  // القادمة: محجوزة ويومها اليوم أو بعده (الأقرب أولًا)، والباقي: السجل (الأحدث أولًا)
  const upcoming = orders
    .filter((o) => o.status === "waiting" && o.order_date >= today)
    .reverse();
  const history = orders.filter((o) => !upcoming.includes(o));

  return (
    <>
      <PageTitle title="التحاليل والأشعة" />

      <div className="mb-6 flex gap-2">
        {(["lab", "radiology"] as const).map((t) => (
          <Button key={t} variant={t === type ? "default" : "outline"} asChild>
            <Link href={`/patient/tests?type=${t}`}>
              {SERVICE_TYPE_LABEL[t]}
            </Link>
          </Button>
        ))}
      </div>

      <a
        href="tel:+201151516684"
        className="mb-6 inline-flex w-fit items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-2 text-sm text-primary hover:bg-primary/15"
      >
        <Phone className="size-4" />
        <span>للحجز بطرق أخرى، اتصل بالعيادة على</span>
        <span dir="ltr" className="font-bold">
          01151516684
        </span>
      </a>

      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!error && orders.length === 0 && (
        <div className="rounded-xl border border-dashed bg-card p-10 text-center text-muted-foreground">
          لا توجد {SERVICE_TYPE_LABEL[type]} بعد. يمكنك الحجز من استقبال
          العيادة.
        </div>
      )}

      {upcoming.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-bold">المحجوزة</h2>
          <div className="grid gap-3">
            {upcoming.map((o) => (
              <OrderCard key={o.id} o={o} today={today} />
            ))}
          </div>
        </section>
      )}

      {history.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">السجل</h2>
          <div className="grid gap-3">
            {history.map((o) => (
              <OrderCard key={o.id} o={o} today={today} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
