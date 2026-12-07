import { Suspense } from 'react';
import { AuthSplitScreen } from '@/components/auth/AuthSplitScreen';

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm font-bold text-forest-900">Loading registration...</div>}>
      <AuthSplitScreen initialMode="register" />
    </Suspense>
  );
}
