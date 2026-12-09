'use client';

import { Suspense } from 'react';
import { RegisterForm } from '@/features/auth/ui/RegisterForm';

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  );
}
