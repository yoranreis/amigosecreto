import { z } from "zod";

export const organizerLoginSchema = z.object({
  accessKey: z.string().trim().min(1, "Informe a chave de acesso do organizador.").max(256),
});

export const createEventSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Informe um nome com pelo menos 2 caracteres.")
    .max(80, "Use no máximo 80 caracteres para o nome do evento."),
  eventDate: z
    .string()
    .trim()
    .max(60, "Data muito longa.")
    .optional()
    .nullable(),
  giftBudget: z
    .string()
    .trim()
    .max(60, "Valor sugerido muito longo.")
    .optional()
    .nullable(),
});

export const updateEventSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  eventDate: z.string().trim().max(60).optional().nullable(),
  giftBudget: z.string().trim().max(60).optional().nullable(),
});

export const approvalSchema = z.object({
  status: z.enum(["PENDING", "APPROVED"]),
});

export const exclusionSchema = z.object({
  fromId: z.string().trim().min(4).max(64),
  toId: z.string().trim().min(4).max(64),
  mutual: z.boolean().optional().default(true),
});

const cleanNameSchema = z
  .string()
  .trim()
  .min(2, "Digite um nome com pelo menos 2 letras.")
  .max(60, "Use no máximo 60 caracteres.")
  .refine(
    (val) => !/[<>]/.test(val),
    "Evite caracteres especiais inválidos no nome."
  );

export const participantRegisterSchema = z.object({
  name: cleanNameSchema,
  childrenNames: z
    .array(cleanNameSchema)
    .max(5, "É possível cadastrar no máximo 5 crianças por responsável.")
    .optional()
    .default([]),
});

export const addChildSchema = z.object({
  name: cleanNameSchema,
});

export const revealRequestSchema = z.object({
  participantId: z.string().trim().min(4).max(64).optional(),
});

export const participantRecoverSchema = z.object({
  recoveryCode: z
    .string()
    .trim()
    .min(12, "Informe o código secreto completo.")
    .max(40, "Código secreto inválido."),
});

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9][a-z0-9-]{2,64}$/.test(slug);
}
