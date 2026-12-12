import { z } from "zod";
import type { EmailValidator } from "../../application/ports.js";

const emailSchema = z.email();

// Zod's email rule is the one the register route has always used.
export function createZodEmailValidator(): EmailValidator {
  return { isValid: (email) => emailSchema.safeParse(email).success };
}
