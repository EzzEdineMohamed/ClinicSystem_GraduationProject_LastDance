"use client";

import { useState } from "react";
import { FlaskConical, Loader2 } from "lucide-react";
import {
  orderErrorMessage,
  servicesApi,
  SERVICE_TYPE_LABEL,
} from "@/lib/services-api";
import { getAccessToken } from "@/lib/session";
import { formatDay } from "@/lib/dates";
import type { ServiceOrder, ServiceType } from "@/types/services";
import { ResultButton } from "@/components/result-button";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const STATUS: Record<
  ServiceOrder["status"],
  {
    label: string;
    variant: "outline" | "secondary" | "default" | "destructive";
  }
> = {
  waiting: { label: "محجوز", variant: "outline" },
  done: { label: "جارٍ تجهيز النتيجة", variant: "secondary" },
  result_ready: { label: "النتيجة جاهزة", variant: "default" },
  cancelled: { label: "ملغي", variant: "destructive" },
};

export function PatientTestsDialog({
  patientId,
  patientName,
}: {
  patientId: string;
  patientName: string;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [orders, setOrders] = useState<ServiceOrder[] | null>(null);

  // نجيب السجل أول ما الدكتور يفتح النافذة، مش مع تحميل الصفحة
  async function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) return;
    const token = getAccessToken();
    if (!token) return setError("انتهت الجلسة، حدّث الصفحة");
    setLoading(true);
    setError(undefined);
    try {
      setOrders(await servicesApi.patientOrders(token, patientId));
    } catch (err) {
      setError(orderErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="mt-1">
          <FlaskConical /> التحاليل والأشعة
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>التحاليل والأشعة</DialogTitle>
          <DialogDescription>{patientName}</DialogDescription>
        </DialogHeader>

        {loading && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> جارٍ التحميل…
          </p>
        )}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {!loading && orders && orders.length === 0 && (
          <p className="text-sm text-muted-foreground">
            لا توجد تحاليل أو أشعة لهذا المريض.
          </p>
        )}

        {!loading &&
          orders &&
          (["lab", "radiology"] as ServiceType[]).map((type) => {
            const list = orders.filter((o) => o.type === type);
            if (list.length === 0) return null;
            return (
              <section key={type} className="grid gap-2">
                <h3 className="font-bold">{SERVICE_TYPE_LABEL[type]}</h3>
                {list.map((o) => (
                  <article
                    key={o.id}
                    className="grid gap-1 rounded-lg border p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">{o.service_name}</span>
                      <Badge variant={STATUS[o.status].variant}>
                        {STATUS[o.status].label}
                      </Badge>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {formatDay(o.order_date)}
                    </span>
                    {o.status === "result_ready" && (
                      <>
                        <p className="text-sm">
                          <span className="font-semibold">الخلاصة: </span>
                          {o.result_summary ?? "راجع التقرير المرفق"}
                        </p>
                        {o.result_path && (
                          <div>
                            <ResultButton path={o.result_path} />
                          </div>
                        )}
                      </>
                    )}
                  </article>
                ))}
              </section>
            );
          })}
      </DialogContent>
    </Dialog>
  );
}
