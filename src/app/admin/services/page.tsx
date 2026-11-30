import { requireRole } from "@/lib/auth";
import { servicesApi, SERVICE_TYPE_LABEL } from "@/lib/services-api";
import { authErrorMessage } from "@/lib/api-messages";
import { formatMoney } from "@/lib/format";
import type { Service, ServiceType } from "@/types/services";
import { PageTitle } from "@/components/coming-next";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AddServiceDialog,
  ServiceActions,
} from "@/components/admin/services-dialog";

function ServicesTable({
  type,
  services,
}: {
  type: ServiceType;
  services: Service[];
}) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 text-lg font-bold">
        {SERVICE_TYPE_LABEL[type]}{" "}
        <span className="text-sm font-normal text-muted-foreground">
          ({services.length})
        </span>
      </h2>
      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الاسم</TableHead>
              <TableHead>السعر</TableHead>
              <TableHead>تعليمات للمريض</TableHead>
              <TableHead>الحالة</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {services.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="py-8 text-center text-muted-foreground"
                >
                  لا توجد خدمات بعد. اضغط &quot;إضافة خدمة&quot;.
                </TableCell>
              </TableRow>
            )}
            {services.map((s) => (
              <TableRow key={s.id} className={s.is_active ? "" : "opacity-60"}>
                <TableCell className="font-semibold">{s.name}</TableCell>
                <TableCell>{formatMoney(Number(s.price))}</TableCell>
                <TableCell className="max-w-xs whitespace-normal text-muted-foreground">
                  {s.instructions ?? "—"}
                </TableCell>
                <TableCell>
                  <Badge variant={s.is_active ? "default" : "secondary"}>
                    {s.is_active ? "متاحة" : "موقوفة"}
                  </Badge>
                </TableCell>
                <TableCell>
                  <ServiceActions service={s} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}

export default async function AdminServices() {
  const user = await requireRole("admin");

  let services: Service[] = [];
  let error: string | undefined;
  try {
    services = await servicesApi.list(user.token);
  } catch (err) {
    error = authErrorMessage(err);
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageTitle title="الخدمات" subtitle="التحاليل والأشعة وأسعارها" />
        <AddServiceDialog />
      </div>

      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <ServicesTable
        type="lab"
        services={services.filter((s) => s.type === "lab")}
      />
      <ServicesTable
        type="radiology"
        services={services.filter((s) => s.type === "radiology")}
      />
    </>
  );
}
