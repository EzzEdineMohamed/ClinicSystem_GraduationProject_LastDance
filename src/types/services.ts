export type ServiceType = "lab" | "radiology";

export interface Service {
  id: string;
  type: ServiceType;
  name: string;
  price: number;
  instructions: string | null;
  is_active: boolean;
  created_at: string;
}

export interface ServiceInput {
  type: ServiceType;
  name: string;
  price: number;
  instructions: string | null;
}

export type ServiceUpdate = Partial<
  Pick<Service, "name" | "price" | "instructions" | "is_active">
>;

export type ServiceOrderStatus =
  | "waiting"
  | "done"
  | "result_ready"
  | "cancelled";

export interface ServiceOrder {
  id: string;
  service_id: string;
  type: ServiceType;
  service_name: string;
  patient_id: string | null;
  guest_name: string | null;
  guest_phone: string | null;
  order_date: string;
  queue_number: number;
  price: number;
  status: ServiceOrderStatus;
  payment_method: "cash" | "card";
  payment_status: "pending" | "paid" | "failed" | "refunded";
  reference: string;
  created_at: string;
  result_summary: string | null;
  result_path: string | null;
  patient: { full_name: string; phone: string } | null;
  service?: { instructions: string | null } | null;
}

export interface BookServicesInput {
  p_service_ids: string[];
  p_method: "cash" | "card";
  p_date: string;
  p_patient_id?: string;
  p_guest_name?: string;
  p_guest_phone?: string;
}

export interface BookServicesResult {
  reference: string;
  order_date: string;
  total: number;
  items: {
    id: string;
    service_name: string;
    type: ServiceType;
    queue_number: number;
    price: number;
  }[];
}
