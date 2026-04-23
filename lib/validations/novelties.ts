import { z } from 'zod';

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (formato YYYY-MM-DD)');

export const createNoveltySchema = z
  .object({
    type: z.enum(['vacation', 'sick_leave', 'permit', 'holiday', 'training']),
    startDate: dateStringSchema,
    endDate: dateStringSchema,
    notes: z.string().max(2000).optional().nullable(),
  })
  .refine(
    (data) => data.startDate <= data.endDate,
    {
      message: 'La fecha de inicio no puede ser posterior a la fecha de fin',
      path: ['endDate'],
    },
  );

export const updateNoveltySchema = z
  .object({
    id: z.string().uuid('ID inválido'),
    type: z.enum(['vacation', 'sick_leave', 'permit', 'holiday', 'training']).optional(),
    startDate: dateStringSchema.optional(),
    endDate: dateStringSchema.optional(),
    notes: z.string().max(2000).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.startDate > data.endDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'La fecha de inicio no puede ser posterior a la fecha de fin',
      });
    }
  });

export const approveRejectNoveltySchema = z.object({
  id: z.string().uuid('ID inválido'),
  rejectionReason: z.string().max(500).optional().nullable(),
});

export type CreateNoveltyInput = z.infer<typeof createNoveltySchema>;
export type UpdateNoveltyInput = z.infer<typeof updateNoveltySchema>;
export type ApproveRejectNoveltyInput = z.infer<typeof approveRejectNoveltySchema>;
