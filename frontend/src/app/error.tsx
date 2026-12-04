'use client';

import {
  ErrorScreen,
  type ErrorBoundaryProps,
} from '@/components/errors/error-screen';

export default function ErrorPage({ retry }: ErrorBoundaryProps) {
  return <ErrorScreen onRetry={retry} />;
}
