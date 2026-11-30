import { ApiError, request } from "@/lib/api";
import { authErrorMessage } from "@/lib/api-messages";

import type {
  BookServicesInput,
  BookServicesResult,
  Service,
  ServiceInput,
  ServiceOrder,
  ServiceType,
  ServiceUpdate,
} from "@/types/services";

export const SERVICE_TYPE_LABEL: Record<ServiceType, string> = {
  lab: "التحاليل",
  radiology: "الأشعة",
};

const COLUMNS = "id,type,name,price,instructions,is_active,created_at";

const ORDER_COLUMNS =
  "id,service_id,type,service_name,patient_id,guest_name,guest_phone,order_date,queue_number," +
  "price,status,payment_method,payment_status,reference,created_at,result_summary,result_path," +
  "patient:patients(full_name,phone)";

// للمريض: من غير بياناته (معروفة)، ومعاها تعليمات الخدمة
const MY_ORDER_COLUMNS =
  "id,service_id,type,service_name,patient_id,guest_name,guest_phone,order_date,queue_number," +
  "price,status,payment_method,payment_status,reference,created_at,result_summary,result_path," +
  "service:services(instructions)";

const BASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const PUBLIC_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

/** أنواع ملف التقرير المسموحة، نفس إعدادات bucket النتائج */
export const RESULT_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};
export const RESULT_MAX_BYTES = 10 * 1024 * 1024; // 10 ميجا

export const ORDER_STATUS = {
  waiting: { label: "في الانتظار", variant: "outline" },
  done: { label: "تم", variant: "secondary" },
  result_ready: { label: "النتيجة جاهزة", variant: "default" },
  cancelled: { label: "ملغي", variant: "destructive" },
} as const;

export const servicesApi = {
  /** GET: كل الخدمات (التحاليل أولًا ثم الأشعة) */
  list: (token: string) =>
    request<Service[]>(`/rest/v1/services?select=${COLUMNS}&order=type,name`, {
      method: "GET",
      token,
    }),

  /** POST: خدمة جديدة، ويرجع الصف بعد الإضافة */
  add: async (token: string, input: ServiceInput) => {
    const rows = await request<Service[]>(
      `/rest/v1/services?select=${COLUMNS}`,
      {
        token,
        body: input,
        headers: { Prefer: "return=representation" },
      },
    );
    return rows[0];
  },

  /** PATCH: تعديل خدمة أو إيقافها */
  update: async (token: string, id: string, changes: ServiceUpdate) => {
    const rows = await request<Service[]>(
      `/rest/v1/services?id=eq.${id}&select=${COLUMNS}`,
      {
        method: "PATCH",
        token,
        body: changes,
        headers: { Prefer: "return=representation" },
      },
    );
    // RLS منعت التعديل: Supabase يرجع قائمة فارغة بدل error
    if (rows.length === 0)
      throw new ApiError(403, "forbidden", "هذه العملية للمدير فقط");
    return rows[0];
  },

  /** GET: الخدمات المتاحة فقط (للحجز) */
  listActive: (token: string) =>
    request<Service[]>(
      `/rest/v1/services?select=${COLUMNS}&is_active=eq.true&order=type,name`,
      {
        method: "GET",
        token,
      },
    ),

  /** RPC: حجز خدمة أو أكثر والدفع */
  book: (token: string, input: BookServicesInput) =>
    request<BookServicesResult>("/rest/v1/rpc/book_services", {
      token,
      body: input,
    }),

  /** GET: طلبات يوم معين بالترتيب: التحاليل ثم الأشعة، وكل نوع بالدور */
  dayOrders: (token: string, date: string) =>
    request<ServiceOrder[]>(
      `/rest/v1/service_orders?select=${ORDER_COLUMNS}&order_date=eq.${date}` +
        `&order=type,queue_number,service_name`,
      { method: "GET", token },
    ),

  /** RPC: إلغاء طلب لم يُنفَّذ بعد */
  cancelOrder: (token: string, orderId: string) =>
    request<{ ok: boolean; message: string; refund_amount: number }>(
      "/rest/v1/rpc/cancel_service_order",
      {
        token,
        body: { p_order_id: orderId },
      },
    ),

  /** GET: طابور يوم ونوع (من غير الملغي)، بالدور */
  queue: (token: string, date: string, type: ServiceType) =>
    request<ServiceOrder[]>(
      `/rest/v1/service_orders?select=${ORDER_COLUMNS}&order_date=eq.${date}&type=eq.${type}` +
        `&status=neq.cancelled&order=queue_number,service_name`,
      { method: "GET", token },
    ),

  /** RPC: «تم» (سحب العينة أو عمل الأشعة) */
  markDone: (token: string, orderId: string) =>
    request<{ ok: boolean; message: string }>(
      "/rest/v1/rpc/mark_service_done",
      {
        token,
        body: { p_order_id: orderId },
      },
    ),

  /** رفع ملف التقرير إلى Storage، ويرجع مساره */
  uploadResult: async (token: string, orderId: string, file: File) => {
    const ext = RESULT_TYPES[file.type];
    if (!ext)
      throw new ApiError(
        400,
        "bad_type",
        "التقرير يجب أن يكون PDF أو صورة JPG أو PNG",
      );
    if (file.size > RESULT_MAX_BYTES)
      throw new ApiError(400, "too_big", "حجم التقرير أكبر من 10 ميجا");

    const path = `${orderId}.${ext}`;
    let res: Response;
    try {
      res = await fetch(`${BASE_URL}/storage/v1/object/results/${path}`, {
        method: "POST",
        headers: {
          apikey: PUBLIC_KEY,
          Authorization: `Bearer ${token}`,
          "Content-Type": file.type,
          "x-upsert": "true", // لو رفع مرة أخرى لنفس الطلب، الجديد مكان القديم
        },
        body: file,
      });
    } catch {
      throw new ApiError(
        0,
        "network",
        "تعذّر الاتصال بالخادم. تأكد من الإنترنت.",
      );
    }
    if (!res.ok)
      throw new ApiError(
        res.status,
        "upload_failed",
        "تعذّر رفع التقرير، حاول مرة أخرى",
      );
    return path;
  },

  /** RPC: حفظ النتيجة (الخلاصة ومسار الملف) */
  saveResult: (
    token: string,
    orderId: string,
    summary: string,
    path?: string,
  ) =>
    request<{ ok: boolean; message: string }>(
      "/rest/v1/rpc/set_service_result",
      {
        token,
        body: { p_order_id: orderId, p_summary: summary, p_path: path ?? null },
      },
    ),

  /** لينك مؤقت (5 دقائق) لملف التقرير */
  resultUrl: async (token: string, path: string) => {
    const { signedURL } = await request<{ signedURL: string }>(
      `/storage/v1/object/sign/results/${path}`,
      {
        token,
        body: { expiresIn: 300 },
      },
    );
    return `${BASE_URL}/storage/v1${signedURL}`;
  },
  /** GET: تحاليل أو أشعة المريض. الـ RLS بترجّع طلباته هو فقط */
  myOrders: (token: string, type: ServiceType) =>
    request<ServiceOrder[]>(
      `/rest/v1/service_orders?select=${MY_ORDER_COLUMNS}&type=eq.${type}` +
        `&order=order_date.desc,queue_number,service_name`,
      { method: "GET", token },
    ),

  /** GET: تحاليل وأشعة مريض معين (للدكتور). الـ RLS بترجّعها لو المريض من مرضاه فقط */
  patientOrders: (token: string, patientId: string) =>
    request<ServiceOrder[]>(
      `/rest/v1/service_orders?select=${MY_ORDER_COLUMNS}&patient_id=eq.${patientId}` +
        `&status=neq.cancelled&order=order_date.desc,type,service_name`,
      { method: "GET", token },
    ),
};

/** يحوّل أخطاء الداتابيز لرسالة عربي: تحت خانة الاسم، أو فوق الفورم */
export function serviceErrorOf(err: unknown): {
  name?: string;
  error?: string;
} {
  if (err instanceof ApiError) {
    if (err.code === "23505")
      return { name: "توجد خدمة بنفس الاسم في هذا النوع" };
    if (err.code === "23514")
      return { error: "البيانات غير صحيحة، راجع الاسم والسعر" };
    if (err.status === 403 || err.code === "42501")
      return { error: "هذه العملية للمدير فقط" };
  }
  return { error: authErrorMessage(err) };
}

/** اسم ورقم صاحب الطلب: من ملفه أو بيانات الضيف */
export function orderPerson(o: ServiceOrder) {
  return {
    name: o.patient?.full_name ?? o.guest_name ?? "—",
    phone: o.patient?.phone ?? o.guest_phone ?? "",
    hasFile: o.patient_id !== null,
  };
}

/** رسائل الحجز والإلغاء والنتائج: من الداتابيز، أو من فحص الملف قبل الرفع */
export function orderErrorMessage(err: unknown): string {
  if (
    err instanceof ApiError &&
    (err.code === "P0001" ||
      err.code === "42501" ||
      ["bad_type", "too_big", "upload_failed"].includes(err.code))
  )
    return err.message;
  return authErrorMessage(err);
}
