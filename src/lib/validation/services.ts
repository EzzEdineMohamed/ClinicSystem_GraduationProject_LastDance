import { z } from "zod";

export const serviceSchema = z.object({
  type: z.enum(["lab", "radiology"], { error: "اختر نوع الخدمة" }),
  name: z
    .string()
    .trim()
    .min(2, "يجب أن يكون اسم الخدمة حرفين على الأقل")
    .max(100, "اسم الخدمة طويل جدًا"),
  price: z.coerce
    .number({ error: "اكتب السعر بالأرقام" })
    .positive("يجب أن يكون السعر أكبر من صفر")
    .max(100000, "السعر كبير جدًا"),
  instructions: z
    .string()
    .trim()
    .max(300, "التعليمات 300 حرف بحد أقصى")
    .optional()
    .transform((v) => (v ? v : null)),
});

// في التعديل النوع لا يتغير
export const serviceUpdateSchema = serviceSchema.omit({ type: true });
