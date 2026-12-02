import { requireRole } from '@/lib/auth';

// Role backstop: a wrongly-roled user bounces even if a page here forgets its own check.
// Pages still call requireRole() themselves (layouts don't re-run on client navigation).
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireRole('airline_moderator');
  return children;
}
