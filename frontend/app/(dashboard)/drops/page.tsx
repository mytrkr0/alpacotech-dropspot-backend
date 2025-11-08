'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/hooks/use-auth';
import { dropsApi } from '@/lib/api/drops';
import { Drop } from '@/lib/types/drops';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import Link from 'next/link';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { UserRole } from '@/lib/types/users';

export default function DropsPage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [drops, setDrops] = useState<Drop[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated) {
        router.push('/signin');
        return;
      }
      // Redirect admin users to admin page
      if (user?.role === UserRole.ADMIN) {
        router.push('/admin/drops');
        return;
      }
      loadDrops();
    }
  }, [authLoading, isAuthenticated, user, router]);

  const loadDrops = async () => {
    try {
      setIsLoading(true);
      const response = await dropsApi.getDrops({
        Status: 'active',
        Limit: 100
      });
      setDrops(response.result);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to load drops');
    } finally {
      setIsLoading(false);
    }
  };

  if (authLoading || isLoading) {
    return <div className="p-8">Loading...</div>;
  }

  if (!isAuthenticated || user?.role === UserRole.ADMIN) {
    return null;
  }

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-3xl font-bold mb-6">Available Drops</h1>
      {drops.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground">No active drops available</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {drops.map((drop) => (
            <Card key={drop.id}>
              <CardHeader>
                <CardTitle>{drop.title}</CardTitle>
                <CardDescription>{drop.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 mb-4">
                  <p className="text-sm">
                    <strong>Starts:</strong> {format(new Date(drop.startAt), 'PPp')}
                  </p>
                  <p className="text-sm">
                    <strong>Claim Starts:</strong> {format(new Date(drop.claimStartAt), 'PPp')}
                  </p>
                  <p className="text-sm">
                    <strong>Max Claims:</strong> {drop.maxClaims}
                  </p>
                  <Badge variant="default" className="mt-2">
                    {drop.status}
                  </Badge>
                </div>
                <Link href={`/drops/${drop.id}`}>
                  <Button className="w-full">View Details & Claim</Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

