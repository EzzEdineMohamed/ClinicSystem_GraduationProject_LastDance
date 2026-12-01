import { ApiError, request } from "@/lib/api";
import { authErrorMessage } from "@/lib/api-messages";
import type {
  PrescriptionOrder,
  PrescriptionOrderStatus,
} from "@/types/pharmacy";

const COLUMNS =
  "id,appointment_id,patient_name,patient_phone,doctor_name,visit_date," +
  "prescription_path,status,sent_at,dispensed_at";

export const PRESCRIPTION_STATUS = {
  sent: { label: "في الصيدلية", variant: "outline" },
  dispensed: { label: "تم الصرف", variant: "default" },
} as const;

export const pharmacyApi = {
  mine: (token: string) =>
    request<PrescriptionOrder[]>(
      `/rest/v1/prescription_orders?select=${COLUMNS}`,
      { method: "GET", token },
    ),

  send: (token: string, appointmentId: string) =>
    request<{ ok: boolean; id: string; message: string }>(
      "/rest/v1/rpc/send_prescription",
      { token, body: { p_appointment_id: appointmentId } },
    ),

  queue: (token: string, status: PrescriptionOrderStatus) =>
    request<PrescriptionOrder[]>(
      `/rest/v1/prescription_orders?select=${COLUMNS}&status=eq.${status}` +
        (status === "sent"
          ? "&order=sent_at"
          : "&order=dispensed_at.desc&limit=50"),
      { method: "GET", token },
    ),

  dispense: (token: string, orderId: string) =>
    request<{ ok: boolean; message: string }>(
      "/rest/v1/rpc/dispense_prescription",
      { token, body: { p_order_id: orderId } },
    ),
};

export function pharmacyErrorMessage(err: unknown): string {
  if (err instanceof ApiError && (err.code === "P0001" || err.code === "42501"))
    return err.message;
  return authErrorMessage(err);
}
