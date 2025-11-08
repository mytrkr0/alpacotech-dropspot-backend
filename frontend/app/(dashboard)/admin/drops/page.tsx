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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { UserRole } from '@/lib/types/users';

export default function AdminDropsPage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [drops, setDrops] = useState<Drop[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [dropToDelete, setDropToDelete] = useState<Drop | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('');

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated) {
        router.push('/signin');
        return;
      }
      if (user?.role !== UserRole.ADMIN) {
        router.push('/drops');
        return;
      }
      loadDrops();
    }
  }, [authLoading, isAuthenticated, user, router]);

  const loadDrops = async () => {
    try {
      setIsLoading(true);
      const response = await dropsApi.getDrops({
        Limit: 100,
        ...(statusFilter && { Status: statusFilter }),
      });
      setDrops(response.result);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to load drops');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!dropToDelete) return;
    try {
      await dropsApi.deleteDrop(dropToDelete.id);
      toast.success('Drop deleted successfully');
      setDeleteDialogOpen(false);
      setDropToDelete(null);
      loadDrops();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to delete drop');
    }
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'active':
        return 'default';
      case 'completed':
        return 'secondary';
      case 'cancelled':
        return 'destructive';
      default:
        return 'outline';
    }
  };

  if (authLoading || isLoading) {
    return <div className="p-8">Loading...</div>;
  }

  if (user?.role !== UserRole.ADMIN) {
    return null;
  }

  return (
    <div className="container mx-auto p-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Manage Drops</h1>
        <Link href="/admin/drops/create">
          <Button size="lg" className="gap-2">
            <span>+</span> Create New Drop
          </Button>
        </Link>
      </div>

      <div className="mb-4 flex gap-2">
        <Button
          variant={statusFilter === '' ? 'default' : 'outline'}
          onClick={() => {
            setStatusFilter('');
            loadDrops();
          }}
        >
          All
        </Button>
        <Button
          variant={statusFilter === 'active' ? 'default' : 'outline'}
          onClick={() => {
            setStatusFilter('active');
            loadDrops();
          }}
        >
          Active
        </Button>
        <Button
          variant={statusFilter === 'completed' ? 'default' : 'outline'}
          onClick={() => {
            setStatusFilter('completed');
            loadDrops();
          }}
        >
          Completed
        </Button>
        <Button
          variant={statusFilter === 'cancelled' ? 'default' : 'outline'}
          onClick={() => {
            setStatusFilter('cancelled');
            loadDrops();
          }}
        >
          Cancelled
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {drops.map((drop) => (
          <Card key={drop.id}>
            <CardHeader>
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <CardTitle>{drop.title}</CardTitle>
                  <CardDescription>{drop.description}</CardDescription>
                </div>
                <Badge variant={getStatusBadgeVariant(drop.status)}>
                  {drop.status}
                </Badge>
              </div>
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
                {drop.createdBy && (
                  <p className="text-sm text-muted-foreground">
                    Created by: {drop.createdBy.name} {drop.createdBy.surname}
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <Link href={`/admin/drops/${drop.id}/edit`} className="flex-1">
                  <Button variant="outline" className="w-full">Edit</Button>
                </Link>
                <Button
                  variant="destructive"
                  onClick={() => {
                    setDropToDelete(drop);
                    setDeleteDialogOpen(true);
                  }}
                >
                  Delete
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {drops.length === 0 && !isLoading && (
        <div className="text-center py-12">
          <p className="text-muted-foreground mb-4">No drops found</p>
          <Link href="/admin/drops/create">
            <Button size="lg" className="gap-2">
              <span>+</span> Create Your First Drop
            </Button>
          </Link>
        </div>
      )}

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the drop
              "{dropToDelete?.title}".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

