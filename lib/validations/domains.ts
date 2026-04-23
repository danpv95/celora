import { z } from 'zod';

// RFC-5321 compliant domain pattern
const domainPattern = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;

export const addDomainSchema = z.object({
  domain: z
    .string()
    .min(3, 'El dominio debe tener al menos 3 caracteres')
    .max(253, 'El dominio es demasiado largo')
    .toLowerCase()
    .refine((v) => domainPattern.test(v), 'Dominio inválido (ej: empresa.com)'),
});

export const removeDomainSchema = z.object({
  domainId: z.string().uuid('ID de dominio inválido'),
});

export type AddDomainInput = z.infer<typeof addDomainSchema>;
export type RemoveDomainInput = z.infer<typeof removeDomainSchema>;
