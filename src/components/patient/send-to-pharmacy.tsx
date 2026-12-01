"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pill } from "lucide-react";
import {
  pharmacyApi,
  pharmacyErrorMessage,
  PRESCRIPTION_STATUS,
} from "@/lib/pharmacy-api";
import { getAccessToken } from "@/lib/session";
import type { PrescriptionOrder } from "@/types/pharmacy";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function SendToPharmacy({
  appointmentId,
  order,
}: {
  appointmentId: string;
  order?: PrescriptionOrder;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  if (order) {
    const status = PRESCRIPTION_STATUS[order.status];
    return (
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Pill className="size-4" /> الصيدلية:
        <Badge variant={status.variant}>{status.label}</Badge>
      </p>
    );
  }

  async function onClick() {
    const token = getAccessToken();
    if (!token) return setError("انتهت الجلسة، أعد تحميل الصفحة");
    setPending(true);
    setError(undefined);
    try {
      await pharmacyApi.send(token, appointmentId);
      router.refresh();
    } catch (err) {
      setError(pharmacyErrorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid justify-items-start gap-1">
      <Button size="sm" onClick={onClick} disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Pill />} إرسال
        للصيدلية
      </Button>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
