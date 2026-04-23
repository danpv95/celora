import { z } from 'zod';

// hours: 0.25 increments, range 0.25–24
const hoursSchema = z
  .string()
  .refine((v) => !isNaN(Number(v)), 'Las horas deben ser un número')
  .transform((v) => v)
  .pipe(
    z.string().refine((v) => {
      const n = Number(v);
      return n >= 0.25 && n <= 24;
    }, 'Las horas deben estar entre 0.25 y 24'),
  );

// date string YYYY-MM-DD, no future
const pastOrTodayDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (formato YYYY-MM-DD)')
  .refine((v) => {
    const d = new Date(v);
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    return d <= today;
  }, 'La fecha no puede ser futura');

export const createTimeEntrySchema = z
  .object({
    date: pastOrTodayDateSchema,
    kind: z.enum(['project', 'support']),
    initiativeId: z.string().uuid('Initiative ID inválido'),
    stageId: z.string().uuid('Stage ID inválido').optional().nullable(),
    activityTypeId: z.string().uuid('Activity type ID inválido').optional().nullable(),
    ticketId: z.string().max(120).optional().nullable(),
    hours: hoursSchema,
    notes: z.string().max(2000).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.kind === 'support') {
      if (!data.stageId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['stageId'],
          message: 'La etapa es requerida para entradas de soporte',
        });
      }
      if (!data.activityTypeId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['activityTypeId'],
          message: 'El tipo de actividad es requerido para entradas de soporte',
        });
      }
      if (!data.ticketId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['ticketId'],
          message: 'El ticket ID es requerido para entradas de soporte',
        });
      }
    }
  });

export const updateTimeEntrySchema = z
  .object({
    id: z.string().uuid('ID inválido'),
    date: pastOrTodayDateSchema.optional(),
    kind: z.enum(['project', 'support']).optional(),
    initiativeId: z.string().uuid('Initiative ID inválido').optional(),
    stageId: z.string().uuid('Stage ID inválido').optional().nullable(),
    activityTypeId: z.string().uuid('Activity type ID inválido').optional().nullable(),
    ticketId: z.string().max(120).optional().nullable(),
    hours: hoursSchema.optional(),
    notes: z.string().max(2000).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.kind === 'support') {
      if (data.stageId === null || data.stageId === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['stageId'],
          message: 'La etapa es requerida para entradas de soporte',
        });
      }
      if (data.activityTypeId === null || data.activityTypeId === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['activityTypeId'],
          message: 'El tipo de actividad es requerido para entradas de soporte',
        });
      }
    }
  });

export const approveRejectTimeEntrySchema = z.object({
  id: z.string().uuid('ID inválido'),
  rejectionReason: z.string().max(500).optional().nullable(),
});

export type CreateTimeEntryInput = z.infer<typeof createTimeEntrySchema>;
export type UpdateTimeEntryInput = z.infer<typeof updateTimeEntrySchema>;
export type ApproveRejectTimeEntryInput = z.infer<typeof approveRejectTimeEntrySchema>;
