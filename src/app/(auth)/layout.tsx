import type { ReactNode } from 'react';
import Link from 'next/link';
import { Logo } from '@/components/shared/Logo';

interface AuthLayoutProps {
  children: ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background p-4">
      <div className="mb-8">
        <Link href="/" aria-label="Back to homepage">
          <Logo className="h-10 w-auto text-primary" />
        </Link>
      </div>
      <div className="w-full max-w-md">
        {children}
      </div>
    </div>
  );
}
