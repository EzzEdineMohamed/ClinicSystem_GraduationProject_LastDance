import { requireRole } from "@/lib/auth";
import { adminApi } from "@/lib/admin-api";
import { authErrorMessage } from "@/lib/api-messages";
import { formatDate } from "@/lib/format";
import type { StaffMember } from "@/types/admin";
import { PageTitle } from "@/components/coming-next";
import { AddStaffDialog } from "@/components/admin/add-staff-dialog";
import { StaffActions } from "@/components/admin/staff-actions";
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

export default async function AdminTechnicians() {
  const user = await requireRole("admin");

  let technicians: StaffMember[] = [];
  let error: string | undefined;
  try {
    technicians = await adminApi.listStaff(user.token, "technician");
  } catch (err) {
    error = authErrorMessage(err);
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageTitle
          title="فني المعمل والأشعة"
          subtitle={`${technicians.length} فني`}
        />
        <AddStaffDialog role="technician" />
      </div>

      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>الاسم</TableHead>
              <TableHead>البريد الإلكتروني</TableHead>
              <TableHead>الموبايل</TableHead>
              <TableHead>تاريخ الإضافة</TableHead>
              <TableHead>الحالة</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {technicians.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-10 text-center text-muted-foreground"
                >
                  لا يوجد فنيون بعد. اضغط &quot;إضافة فني معمل&quot;.
                </TableCell>
              </TableRow>
            )}
            {technicians.map((t) => (
              <TableRow key={t.id}>
                <TableCell className="font-semibold">{t.full_name}</TableCell>
                <TableCell dir="ltr" className="text-start">
                  {t.email}
                </TableCell>
                <TableCell dir="ltr" className="text-start">
                  {t.phone}
                </TableCell>
                <TableCell>{formatDate(t.created_at)}</TableCell>
                <TableCell>
                  <Badge variant={t.is_active ? "default" : "secondary"}>
                    {t.is_active ? "نشط" : "موقوف"}
                  </Badge>
                </TableCell>
                <TableCell>
                  <StaffActions member={t} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
