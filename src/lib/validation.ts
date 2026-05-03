import { z } from 'zod'

export const quoteSchema = z.object({
  name: z.string()
    .min(2, 'Name must be at least 2 characters')
    .max(50, 'Name is too long')
    .regex(/^[a-zA-Z\s]*$/, 'Name can only contain letters and spaces'),
  email: z.string()
    .email('Invalid email address'),
  phone: z.string()
    .optional()
    .refine((val) => !val || /^\d{10}$/.test(val), {
      message: 'Mobile number must be exactly 10 digits',
    }),
  details: z.string()
    .max(1000, 'Details are too long')
    .optional(),
})

export type QuoteFormData = z.infer<typeof quoteSchema>
