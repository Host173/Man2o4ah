// Form schemas for the accounts pages (frontend.md §7). UX only: the backend validates again (GEN-13).
import { z } from 'zod';
import isEmail from 'validator/lib/isEmail';

/**
 * Uses the same validator.js defaults as LoginDto's @IsEmail(), including Unicode
 * and quoted local parts. Login accepts any non-empty
 * password (auth.md §4), so the password rule is not applied here.
 */
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Enter your email address.')
    .pipe(z.string().refine(isEmail, 'Enter a valid email address.')),
  password: z.string().min(1, 'Enter your password.'),
});

export type LoginValues = z.infer<typeof loginSchema>;
