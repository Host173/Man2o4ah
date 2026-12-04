import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { isComponentPreviewEnabled } from '../components/preview-enabled';
import { ErrorDemo } from './error-demo';

export default async function ErrorTestPage() {
  if (!isComponentPreviewEnabled()) notFound();
  await requireUser();
  return <ErrorDemo />;
}
