"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { orderErrorMessage, servicesApi } from "@/lib/services-api";
import { getAccessToken } from "@/lib/session";
import { Button } from "@/components/ui/button";

export function DoneButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function onClick() {
    const token = getAccessToken();
    if (!token) return setError("انتهت الجلسة، حدّث الصفحة");
    setPending(true);
    setError(undefined);
    try {
      await servicesApi.markDone(token, orderId);
      router.refresh();
    } catch (err) {
      setError(orderErrorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <span className="inline-grid gap-1">
      <Button size="sm" onClick={onClick} disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Check />} تم
      </Button>
      {error && <span className="text-xs text-destructive">{error}</span>}
    </span>
  );
}
