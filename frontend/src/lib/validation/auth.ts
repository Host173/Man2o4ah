// Form schemas for the accounts pages (frontend.md §7). UX only: the backend validates again (GEN-13).
import { z } from 'zod';

/**
 * Mirrors LoginDto: a trimmed email and any non-empty password. Login accepts any
 * password (auth.md §4), so the password rule is not applied here.
 */
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Enter your email address.')
    .pipe(z.email('Enter a valid email address.')),
  password: z.string().min(1, 'Enter your password.'),
});

export type LoginValues = z.infer<typeof loginSchema>;
