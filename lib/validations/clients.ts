import { z } from 'zod';

export const createClientSchema = z.object({
  name: z
    .string()
    .min(2, 'El nombre debe tener al menos 2 caracteres')
    .max(200),
  code: z.string().max(50).optional().nullable(),
});

export const updateClientSchema = z.object({
  id: z.string().uuid('ID inválido'),
  name: z
    .string()
    .min(2, 'El nombre debe tener al menos 2 caracteres')
    .max(200)
    .optional(),
  code: z.string().max(50).optional().nullable(),
  active: z.boolean().optional(),
});

export type CreateClientInput = z.infer<typeof createClientSchema>;
export type UpdateClientInput = z.infer<typeof updateClientSchema>;
