import { requireRole } from "@/lib/auth";
import { servicesApi } from "@/lib/services-api";
import { authErrorMessage } from "@/lib/api-messages";
import { addDays, cairoToday } from "@/lib/dates";
import type { Service } from "@/types/services";
import { PageTitle } from "@/components/coming-next";
import { ServiceBooking } from "@/components/nurse/service-booking";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default async function NewServiceOrder() {
  const user = await requireRole("nurse");
  const today = cairoToday();

  let services: Service[] = [];
  let error: string | undefined;
  try {
    services = await servicesApi.listActive(user.token);
  } catch (err) {
    error = authErrorMessage(err);
  }

  return (
    <>
      <PageTitle
        title="حجز تحليل أو أشعة"
        subtitle="بدون موعد، بالدور في اليوم المختار"
      />
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : (
        <ServiceBooking
          services={services}
          today={today}
          maxDate={addDays(today, 30)}
        />
      )}
    </>
  );
}
