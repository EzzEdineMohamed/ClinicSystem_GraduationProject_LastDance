"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, Printer, Search } from "lucide-react";
import { nurseApi } from "@/lib/nurse-api";
import {
  orderErrorMessage,
  servicesApi,
  SERVICE_TYPE_LABEL,
} from "@/lib/services-api";
import { getAccessToken } from "@/lib/session";
import { EG_MOBILE } from "@/lib/validation/auth";
import { formatMoney } from "@/lib/format";
import { formatDay } from "@/lib/dates";
import type {
  BookServicesResult,
  Service,
  ServiceType,
} from "@/types/services";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

type FoundPatient = { id: string; full_name: string; phone: string };
const TYPES: ServiceType[] = ["lab", "radiology"];

export function ServiceBooking({
  services,
  today,
  maxDate,
}: {
  services: Service[];
  today: string;
  maxDate: string;
}) {
  // المريض
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState<string>();
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [patient, setPatient] = useState<FoundPatient | null>(null);
  const [guestName, setGuestName] = useState("");
  // الخدمات والدفع
  const [selected, setSelected] = useState<string[]>([]);
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState<"cash" | "card">("cash");
  // الإرسال
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<BookServicesResult | null>(null);

  const digits = phone.replace(/\D/g, "");
  const total = services
    .filter((s) => selected.includes(s.id))
    .reduce((sum, s) => sum + Number(s.price), 0);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (!EG_MOBILE.test(digits))
      return setPhoneError("رقم موبايل مصري صحيح (11 رقمًا يبدأ بـ 01)");
    const token = getAccessToken();
    if (!token) return setError("انتهت الجلسة، حدّث الصفحة وحاول مرة أخرى");
    setPhoneError(undefined);
    setError(undefined);
    setSearching(true);
    try {
      setPatient(await nurseApi.findPatientByPhone(token, digits));
      setSearched(true);
    } catch (err) {
      setError(orderErrorMessage(err));
    } finally {
      setSearching(false);
    }
  }

  function toggle(id: string) {
    setSelected((cur) =>
      cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id],
    );
  }

  async function book() {
    setError(undefined);
    if (!searched) return setError("ابحث برقم المريض أولًا");
    if (!patient && guestName.trim().length < 3)
      return setError("اكتب اسم المريض (3 حروف على الأقل)");
    if (selected.length === 0) return setError("اختر خدمة واحدة على الأقل");
    const token = getAccessToken();
    if (!token) return setError("انتهت الجلسة، حدّث الصفحة وحاول مرة أخرى");

    setPending(true);
    try {
      const base = { p_service_ids: selected, p_method: method, p_date: date };
      setResult(
        await servicesApi.book(
          token,
          patient
            ? { ...base, p_patient_id: patient.id }
            : {
                ...base,
                p_guest_name: guestName.trim(),
                p_guest_phone: digits,
              },
        ),
      );
    } catch (err) {
      setError(orderErrorMessage(err));
    } finally {
      setPending(false);
    }
  }

  function reset() {
    setPhone("");
    setSearched(false);
    setPatient(null);
    setGuestName("");
    setSelected([]);
    setDate(today);
    setMethod("cash");
    setResult(null);
    setError(undefined);
  }

  // ===== الإيصال بعد الحجز =====
  if (result) {
    const queues = TYPES.map((t) => ({
      t,
      item: result.items.find((i) => i.type === t),
    })).filter((x) => x.item);
    return (
      <Card className="max-w-xl print:shadow-none">
        <CardHeader>
          <CardTitle>تم الحجز</CardTitle>
          <p className="text-sm text-muted-foreground">
            {patient ? patient.full_name : guestName} ·{" "}
            {formatDay(result.order_date)}
          </p>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap gap-3">
            {queues.map(({ t, item }) => (
              <div
                key={t}
                className="rounded-lg border bg-primary/5 px-4 py-3 text-center"
              >
                <div className="text-xs text-muted-foreground">
                  رقم الدور في {SERVICE_TYPE_LABEL[t]}
                </div>
                <div className="text-3xl font-extrabold text-primary">
                  {item!.queue_number}
                </div>
              </div>
            ))}
          </div>
          <ul className="grid gap-1 text-sm">
            {result.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-4">
                <span>{i.service_name}</span>
                <span>{formatMoney(Number(i.price))}</span>
              </li>
            ))}
          </ul>
          <div className="flex justify-between border-t pt-3 font-bold">
            <span>الإجمالي ({method === "cash" ? "نقدًا" : "بطاقة"})</span>
            <span>{formatMoney(Number(result.total))}</span>
          </div>
          <p className="text-xs text-muted-foreground" dir="ltr">
            {result.reference}
          </p>
          {!patient && (
            <p className="text-sm text-muted-foreground">
              النتيجة تُسلَّم ورقيًا لأن المريض ليس له حساب.
            </p>
          )}
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button onClick={() => window.print()} variant="outline">
              <Printer /> طباعة
            </Button>
            <Button onClick={reset}>حجز جديد</Button>
            <Button variant="ghost" asChild>
              <Link href={`/nurse/services?date=${result.order_date}`}>
                طلبات اليوم
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // ===== الفورم =====
  return (
    <div className="grid max-w-3xl gap-4">
      {error && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* 1) المريض */}
      <Card>
        <CardHeader>
          <CardTitle>1. المريض</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <form onSubmit={search} className="flex flex-wrap items-end gap-2">
            <div className="grid gap-1">
              <Label htmlFor="phone">رقم الموبايل</Label>
              <Input
                id="phone"
                dir="ltr"
                inputMode="numeric"
                className="w-52"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setSearched(false);
                  setPatient(null);
                }}
                aria-invalid={!!phoneError}
              />
            </div>
            <Button type="submit" variant="outline" disabled={searching}>
              <Search /> {searching ? "جارٍ البحث…" : "بحث"}
            </Button>
          </form>
          {phoneError && (
            <p className="text-sm text-destructive">{phoneError}</p>
          )}

          {searched && patient && (
            <p className="flex items-center gap-2">
              <span className="font-semibold">{patient.full_name}</span>
              <Badge>له ملف</Badge>
              <span className="text-sm text-muted-foreground">
                النتيجة ستظهر في حسابه
              </span>
            </p>
          )}
          {searched && !patient && (
            <div className="grid gap-1">
              <Label htmlFor="guest">لا يوجد ملف بهذا الرقم. اسم المريض</Label>
              <Input
                id="guest"
                className="max-w-sm"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                سيُحجز كضيف، ويستلم النتيجة ورقيًا.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2) الخدمات */}
      <Card>
        <CardHeader>
          <CardTitle>2. الخدمات</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5">
          {TYPES.map((t) => {
            const list = services.filter((s) => s.type === t);
            return (
              <div key={t}>
                <h3 className="mb-2 font-bold">{SERVICE_TYPE_LABEL[t]}</h3>
                {list.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    لا توجد خدمات متاحة.
                  </p>
                )}
                <div className="grid gap-2 sm:grid-cols-2">
                  {list.map((s) => (
                    <label
                      key={s.id}
                      className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary/5"
                    >
                      <input
                        type="checkbox"
                        className="mt-1 size-4 accent-[var(--primary)]"
                        checked={selected.includes(s.id)}
                        onChange={() => toggle(s.id)}
                      />
                      <span className="grid flex-1 gap-0.5">
                        <span className="flex justify-between gap-2">
                          <span className="font-semibold">{s.name}</span>
                          <span className="text-sm">
                            {formatMoney(Number(s.price))}
                          </span>
                        </span>
                        {s.instructions && (
                          <span className="text-xs text-muted-foreground">
                            {s.instructions}
                          </span>
                        )}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* 3) اليوم والدفع */}
      <Card>
        <CardHeader>
          <CardTitle>3. اليوم والدفع</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap items-end gap-6">
            <div className="grid gap-1">
              <Label htmlFor="date">اليوم</Label>
              <Input
                id="date"
                type="date"
                dir="ltr"
                className="w-44"
                min={today}
                max={maxDate}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="grid gap-1">
              <Label>طريقة الدفع</Label>
              <RadioGroup
                value={method}
                onValueChange={(v) => setMethod(v as "cash" | "card")}
                className="flex h-9 items-center gap-6"
              >
                <label className="flex items-center gap-2 text-sm">
                  <RadioGroupItem value="cash" /> نقدًا
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <RadioGroupItem value="card" /> بطاقة
                </label>
              </RadioGroup>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <div className="text-lg font-bold">
              الإجمالي: {formatMoney(total)}
              <span className="ms-2 text-sm font-normal text-muted-foreground">
                ({selected.length} خدمة)
              </span>
            </div>
            <Button onClick={book} disabled={pending}>
              {pending ? "جارٍ الحجز…" : "تأكيد الحجز والدفع"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
