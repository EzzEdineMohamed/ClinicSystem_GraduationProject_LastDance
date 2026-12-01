export type PrescriptionOrderStatus = "sent" | "dispensed";

export interface PrescriptionOrder {
  id: string;
  appointment_id: string;
  patient_name: string;
  patient_phone: string;
  doctor_name: string;
  visit_date: string;
  prescription_path: string;
  status: PrescriptionOrderStatus;
  sent_at: string;
  dispensed_at: string | null;
}
