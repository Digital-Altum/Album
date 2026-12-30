import { z } from "zod";

export const spaceId = z.string().uuid();
export const constellationFields = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500),
});
export const invitationEmail = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());
export const coverExtensions = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;
