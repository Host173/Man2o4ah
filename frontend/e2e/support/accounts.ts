import type { Role } from '../../src/lib/api/types';

// Public fixture credentials from backend/test/support/full-app.ts, not real accounts.
export const accounts: Record<Role, { email: string; password: string }> = {
  user: { email: 'sara@example.com', password: 'Demo12345' },
  admin: { email: 'admin@example.com', password: 'Admin12345' },
  airline_moderator: { email: 'nile.mod@example.com', password: 'Demo12345' },
  hotel_moderator: { email: 'nileview.mod@example.com', password: 'Demo12345' },
};

export function authFile(role: Role): string {
  return `e2e/.auth/${role}.json`;
}
