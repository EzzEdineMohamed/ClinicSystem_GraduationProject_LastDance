"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Upload } from "lucide-react";
import {
  orderErrorMessage,
  orderPerson,
  RESULT_MAX_BYTES,
  RESULT_TYPES,
  servicesApi,
} from "@/lib/services-api";
import { getAccessToken } from "@/lib/session";
import type { ServiceOrder } from "@/types/services";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function ResultDialog({ order }: { order: ServiceOrder }) {
  const router = useRouter();
  const person = orderPerson(order);
  const editing = order.status === "result_ready";
  const needsFile = person.hasFile && !order.result_path; // أول مرة لمريض له ملف

  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [file, setFile] = useState<File | null>(null);
  const [summary, setSummary] = useState(order.result_summary ?? "");

  function onOpenChange(next: boolean) {
    if (pending) return;
    setOpen(next);
    if (!next) {
      setError(undefined);
      setFile(null);
      setSummary(order.result_summary ?? "");
    }
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    setError(undefined);
    if (f && !RESULT_TYPES[f.type]) {
      e.target.value = "";
      return setError("التقرير يجب أن يكون PDF أو صورة JPG أو PNG");
    }
    if (f && f.size > RESULT_MAX_BYTES) {
      e.target.value = "";
      return setError("حجم التقرير أكبر من 10 ميجا");
    }
    setFile(f);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (needsFile && !file) return setError("ارفع ملف التقرير أولًا");
    if (summary.trim().length > 500)
      return setError("الخلاصة 500 حرف بحد أقصى");
    const token = getAccessToken();
    if (!token) return setError("انتهت الجلسة، حدّث الصفحة وحاول مرة أخرى");

    setPending(true);
    setError(undefined);
    try {
      // 1) الملف أولًا، لأن الدالة تتأكد أنه مرفوع فعلًا
      const path = file
        ? await servicesApi.uploadResult(token, order.id, file)
        : undefined;
      // 2) الخلاصة والمسار
      await servicesApi.saveResult(token, order.id, summary.trim(), path);
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(orderErrorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm" variant={editing ? "ghost" : "default"}>
          <Upload /> {editing ? "تعديل النتيجة" : "النتيجة"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {order.service_name} · دور {order.queue_number}
          </DialogTitle>
          <DialogDescription>{person.name}</DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {person.hasFile ? (
            <div className="grid gap-1">
              <Label htmlFor={`file-${order.id}`}>
                ملف التقرير{" "}
                {editing && "(اختياري: ارفع ملفًا جديدًا ليحل محل القديم)"}
              </Label>
              <input
                id={`file-${order.id}`}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                onChange={onFile}
                disabled={pending}
                className="text-sm file:me-3 file:rounded-md file:border file:bg-muted file:px-3 file:py-1.5 file:text-sm"
              />
              <p className="text-xs text-muted-foreground">
                PDF أو صورة، 10 ميجا بحد أقصى. التقرير النهائي بإمضاء الطبيب.
              </p>
            </div>
          ) : (
            <Alert>
              <AlertDescription>
                المريض ليس له حساب على الموقع، النتيجة تُسلَّم ورقيًا.
              </AlertDescription>
            </Alert>
          )}

          <div className="grid gap-1">
            <Label htmlFor={`summary-${order.id}`}>الخلاصة (اختياري)</Label>
            <textarea
              id={`summary-${order.id}`}
              rows={3}
              maxLength={500}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              disabled={pending}
              placeholder="انقل سطر الخلاصة من التقرير، مثال: جميع القيم في المعدل الطبيعي"
              className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
            />
          </div>

          <SubmitButton pending={pending} pendingText="جارٍ الحفظ…">
            {person.hasFile ? "رفع وحفظ" : "حفظ"}
          </SubmitButton>
        </form>
      </DialogContent>
    </Dialog>
  );
}
