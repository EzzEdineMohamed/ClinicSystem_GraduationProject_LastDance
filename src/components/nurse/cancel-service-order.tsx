"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, X } from "lucide-react";
import { orderErrorMessage, servicesApi } from "@/lib/services-api";
import { getAccessToken } from "@/lib/session";
import { formatMoney } from "@/lib/format";
import type { ServiceOrder } from "@/types/services";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function CancelServiceOrder({ order }: { order: ServiceOrder }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function onConfirm(e: React.MouseEvent) {
    e.preventDefault(); // نترك النافذة مفتوحة حتى يصل الرد
    const token = getAccessToken();
    if (!token) return setError("انتهت الجلسة، حدّث الصفحة وحاول مرة أخرى");
    setPending(true);
    try {
      await servicesApi.cancelOrder(token, order.id);
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(orderErrorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (!next) setError(undefined);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive hover:text-destructive"
        >
          <X /> إلغاء
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>إلغاء {order.service_name}؟</AlertDialogTitle>
          <AlertDialogDescription>
            سيُسجَّل استرداد {formatMoney(Number(order.price))} للمريض. لا يمكن
            التراجع عن الإلغاء.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>رجوع</AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            disabled={pending}
            className="bg-destructive text-white hover:bg-destructive/90"
          >
            {pending ? "انتظر…" : "نعم، ألغِ الطلب"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
