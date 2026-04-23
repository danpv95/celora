import { z } from 'zod';

export const updateSelfSchema = z.object({
  name: z
    .string()
    .min(2, 'El nombre debe tener al menos 2 caracteres')
    .max(120)
    .optional(),
  rememberMe: z.boolean().optional(),
});

export const adminUpdateUserSchema = z.object({
  userId: z.string().uuid('ID de usuario inválido'),
  role: z.enum(['owner', 'lead', 'consultor']).optional(),
  active: z.boolean().optional(),
  canRegisterProjects: z.boolean().optional(),
  canRegisterSupport: z.boolean().optional(),
  area: z.enum(['bi', 'dev', 'rpa', 'qa']).optional().nullable(),
  leadId: z.string().uuid('ID de lead inválido').optional().nullable(),
});

export const deactivateUserSchema = z.object({
  userId: z.string().uuid('ID de usuario inválido'),
});

export type UpdateSelfInput = z.infer<typeof updateSelfSchema>;
export type AdminUpdateUserInput = z.infer<typeof adminUpdateUserSchema>;
export type DeactivateUserInput = z.infer<typeof deactivateUserSchema>;
