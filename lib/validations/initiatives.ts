import { z } from 'zod';

export const createInitiativeSchema = z.object({
  clientId: z.string().uuid('Client ID inválido'),
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(300),
  externalId: z.string().max(100).optional().nullable(),
  type: z.enum(['project', 'support']),
  estimatedHours: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v && v.trim() !== '' ? v : null))
    .pipe(
      z
        .string()
        .nullable()
        .refine((v) => v === null || (!isNaN(Number(v)) && Number(v) > 0), {
          message: 'Las horas estimadas deben ser un número positivo',
        }),
    ),
  active: z.boolean().optional().default(true),
});

export const updateInitiativeSchema = z.object({
  id: z.string().uuid('ID inválido'),
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(300).optional(),
  externalId: z.string().max(100).optional().nullable(),
  type: z.enum(['project', 'support']).optional(),
  estimatedHours: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v && v.trim() !== '' ? v : null))
    .pipe(
      z
        .string()
        .nullable()
        .refine((v) => v === null || (!isNaN(Number(v)) && Number(v) > 0), {
          message: 'Las horas estimadas deben ser un número positivo',
        }),
    ),
  active: z.boolean().optional(),
  clientId: z.string().uuid('Client ID inválido').optional(),
});

export const assignUserToInitiativeSchema = z.object({
  initiativeId: z.string().uuid('Initiative ID inválido'),
  userId: z.string().uuid('User ID inválido'),
  roleOnProject: z.enum(['manager', 'tech_lead', 'consultor']),
});

export const unassignUserFromInitiativeSchema = z.object({
  initiativeId: z.string().uuid('Initiative ID inválido'),
  userId: z.string().uuid('User ID inválido'),
});

export type CreateInitiativeInput = z.infer<typeof createInitiativeSchema>;
export type UpdateInitiativeInput = z.infer<typeof updateInitiativeSchema>;
export type AssignUserToInitiativeInput = z.infer<typeof assignUserToInitiativeSchema>;
export type UnassignUserFromInitiativeInput = z.infer<typeof unassignUserFromInitiativeSchema>;
