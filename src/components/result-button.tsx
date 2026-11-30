"use client";

import { useState } from "react";
import { FileText, Loader2 } from "lucide-react";
import { orderErrorMessage, servicesApi } from "@/lib/services-api";
import { getAccessToken } from "@/lib/session";
import { Button } from "@/components/ui/button";

export function ResultButton({
  path,
  label = "عرض التقرير",
}: {
  path: string;
  label?: string;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function onClick() {
    const token = getAccessToken();
    if (!token) return setError("انتهت الجلسة، حدّث الصفحة");
    // نفتح التبويب أولًا حتى لا يمنعه المتصفح كنافذة منبثقة
    const tab = window.open("", "_blank");
    setPending(true);
    setError(undefined);
    try {
      const url = await servicesApi.resultUrl(token, path);
      if (tab) tab.location.href = url;
      else window.location.href = url;
    } catch (err) {
      tab?.close();
      setError(orderErrorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <span className="inline-grid gap-1">
      <Button variant="outline" size="sm" onClick={onClick} disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <FileText />} {label}
      </Button>
      {error && <span className="text-xs text-destructive">{error}</span>}
    </span>
  );
}
