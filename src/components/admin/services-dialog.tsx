"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Pencil, Plus, Power } from "lucide-react";
import { servicesApi, serviceErrorOf } from "@/lib/services-api";
import { getAccessToken } from "@/lib/session";
import { serviceSchema, serviceUpdateSchema } from "@/lib/validation/services";
import { fieldErrorsOf, type FieldErrors } from "@/lib/validation/auth";
import type { Service } from "@/types/services";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Field, FieldError } from "@/components/ui/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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

const SESSION_ENDED = "انتهت الجلسة، حدّث الصفحة وحاول مرة أخرى";

/** خانات الفورم: نفسها في الإضافة والتعديل (النوع يظهر في الإضافة فقط) */
function ServiceFields({
  service,
  fe,
}: {
  service?: Service;
  fe: FieldErrors;
}) {
  const id = service?.id ?? "new";
  return (
    <>
      {!service && (
        <Field>
          <Label>نوع الخدمة</Label>
          <RadioGroup
            name="type"
            defaultValue="lab"
            className="flex h-10 items-center gap-6"
          >
            <label className="flex items-center gap-2 text-sm">
              <RadioGroupItem value="lab" />
              تحليل
            </label>
            <label className="flex items-center gap-2 text-sm">
              <RadioGroupItem value="radiology" />
              أشعة
            </label>
          </RadioGroup>
          <FieldError errors={fe.type} />
        </Field>
      )}
      <Field>
        <Label htmlFor={`name-${id}`}>اسم الخدمة</Label>
        <Input
          id={`name-${id}`}
          name="name"
          defaultValue={service?.name}
          aria-invalid={!!fe.name}
        />
        <FieldError errors={fe.name} />
      </Field>
      <Field>
        <Label htmlFor={`price-${id}`}>السعر (جنيه)</Label>
        <Input
          id={`price-${id}`}
          name="price"
          dir="ltr"
          inputMode="decimal"
          defaultValue={service?.price}
          aria-invalid={!!fe.price}
        />
        <FieldError errors={fe.price} />
      </Field>
      <Field>
        <Label htmlFor={`instructions-${id}`}>تعليمات للمريض (اختياري)</Label>
        <Input
          id={`instructions-${id}`}
          name="instructions"
          placeholder="مثال: صيام 8 ساعات"
          defaultValue={service?.instructions ?? ""}
          aria-invalid={!!fe.instructions}
        />
        <FieldError errors={fe.instructions} />
      </Field>
    </>
  );
}

/** زر «إضافة خدمة» + الفورم */
export function AddServiceDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [fe, setFe] = useState<FieldErrors>({});

  function onOpenChange(next: boolean) {
    if (pending) return;
    setOpen(next);
    if (!next) {
      setError(undefined);
      setFe({});
    }
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = serviceSchema.safeParse(
      Object.fromEntries(new FormData(e.currentTarget)),
    );
    if (!parsed.success) return setFe(fieldErrorsOf(parsed.error));

    const token = getAccessToken();
    if (!token) return setError(SESSION_ENDED);

    setFe({});
    setError(undefined);
    setPending(true);
    try {
      await servicesApi.add(token, parsed.data);
      setOpen(false);
      router.refresh();
    } catch (err) {
      const res = serviceErrorOf(err);
      if (res.name) setFe({ name: [res.name] });
      else setError(res.error);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <Plus /> إضافة خدمة
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>إضافة خدمة</DialogTitle>
          <DialogDescription>
            تحليل أو أشعة يمكن للاستقبال حجزها للمرضى.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={onSubmit}
          method="post"
          noValidate
          className="grid gap-4"
        >
          <fieldset disabled={pending} className="contents">
            {error && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <ServiceFields fe={fe} />
            <SubmitButton pending={pending} pendingText="جارٍ الإضافة…">
              إضافة
            </SubmitButton>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** «تعديل»: الاسم والسعر والتعليمات */
function EditService({ service }: { service: Service }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [fe, setFe] = useState<FieldErrors>({});

  function onOpenChange(next: boolean) {
    if (pending) return;
    setOpen(next);
    if (!next) {
      setError(undefined);
      setFe({});
    }
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = serviceUpdateSchema.safeParse(
      Object.fromEntries(new FormData(e.currentTarget)),
    );
    if (!parsed.success) return setFe(fieldErrorsOf(parsed.error));

    const token = getAccessToken();
    if (!token) return setError(SESSION_ENDED);

    setFe({});
    setError(undefined);
    setPending(true);
    try {
      await servicesApi.update(token, service.id, parsed.data);
      setOpen(false);
      router.refresh();
    } catch (err) {
      const res = serviceErrorOf(err);
      if (res.name) setFe({ name: [res.name] });
      else setError(res.error);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Pencil /> تعديل
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>تعديل {service.name}</DialogTitle>
          <DialogDescription>
            نوع الخدمة لا يتغير بعد الإضافة.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={onSubmit}
          method="post"
          noValidate
          className="grid gap-4"
        >
          <fieldset disabled={pending} className="contents">
            {error && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <ServiceFields service={service} fe={fe} />
            <SubmitButton pending={pending} pendingText="جارٍ الحفظ…">
              حفظ
            </SubmitButton>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** «إيقاف» / «تفعيل» */
function ToggleService({ service }: { service: Service }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const stopping = service.is_active;

  async function onConfirm(e: React.MouseEvent) {
    e.preventDefault(); // نترك النافذة مفتوحة حتى يصل الرد
    const token = getAccessToken();
    if (!token) return setError(SESSION_ENDED);

    setPending(true);
    try {
      await servicesApi.update(token, service.id, {
        is_active: !service.is_active,
      });
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(serviceErrorOf(err).error);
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
          className={stopping ? "text-destructive hover:text-destructive" : ""}
        >
          <Power /> {stopping ? "إيقاف" : "تفعيل"}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {stopping ? "إيقاف" : "تفعيل"} {service.name}؟
          </AlertDialogTitle>
          <AlertDialogDescription>
            {stopping
              ? "لن تظهر هذه الخدمة عند الحجز، وستبقى في سجلات المرضى السابقة."
              : "ستظهر الخدمة مرة أخرى عند الحجز."}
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
            className={
              stopping
                ? "bg-destructive text-white hover:bg-destructive/90"
                : ""
            }
          >
            {pending ? "انتظر…" : stopping ? "نعم، أوقفها" : "نعم، فعّلها"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function ServiceActions({ service }: { service: Service }) {
  return (
    <div className="flex justify-end gap-1">
      <EditService service={service} />
      <ToggleService service={service} />
    </div>
  );
}
