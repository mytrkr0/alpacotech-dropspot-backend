'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/hooks/use-auth';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { UserRole } from '@/lib/types/users';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isAuthenticated, isLoading, user, signOut } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/signin');
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen">
      <nav className="border-b">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex gap-4">
            {user?.role === UserRole.ADMIN ? (
              <>
                <Link href="/admin/drops">
                  <Button variant="ghost">Manage Drops</Button>
                </Link>
                <Link href="/admin/drops/create">
                  <Button variant="ghost">Create Drop</Button>
                </Link>
                <Link href="/admin/users">
                  <Button variant="ghost">Users</Button>
                </Link>
              </>
            ) : (
              <Link href="/drops">
                <Button variant="ghost">Drops</Button>
              </Link>
            )}
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm">
              {user?.name} {user?.surname}
              {user?.role === UserRole.ADMIN && (
                <span className="ml-2 text-xs bg-primary text-primary-foreground px-2 py-1 rounded">
                  Admin
                </span>
              )}
            </span>
            <Button variant="outline" onClick={signOut}>
              Sign Out
            </Button>
          </div>
        </div>
      </nav>
      {children}
    </div>
  );
}

