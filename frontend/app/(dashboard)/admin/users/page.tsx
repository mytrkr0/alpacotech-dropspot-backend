'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/hooks/use-auth';
import { usersApi } from '@/lib/api/users';
import { User, UserRole } from '@/lib/types/users';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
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
import { format } from 'date-fns';

export default function AdminUsersPage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('');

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
      loadUsers();
    }
  }, [authLoading, isAuthenticated, user, router]);

  const loadUsers = async () => {
    try {
      setIsLoading(true);
      const response = await usersApi.getUsers({
        Limit: 100,
        ...(searchTerm && { Search: searchTerm }),
        ...(roleFilter && { Role: roleFilter }),
      });
      setUsers(response.result);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to load users');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!userToDelete) return;
    try {
      await usersApi.deleteUser(userToDelete.id);
      toast.success('User deleted successfully');
      setDeleteDialogOpen(false);
      setUserToDelete(null);
      loadUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to delete user');
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadUsers();
  };

  if (authLoading || isLoading) {
    return <div className="p-8">Loading...</div>;
  }

  if (user?.role !== UserRole.ADMIN) {
    return null;
  }

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-3xl font-bold mb-6">Manage Users</h1>

      <div className="mb-6 flex gap-4">
        <form onSubmit={handleSearch} className="flex-1 flex gap-2">
          <Input
            placeholder="Search users by email, name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="max-w-md"
          />
          <Button type="submit">Search</Button>
          {searchTerm && (
            <Button type="button" variant="outline" onClick={() => {
              setSearchTerm('');
              loadUsers();
            }}>
              Clear
            </Button>
          )}
        </form>
        <div className="flex gap-2">
          <Button
            variant={roleFilter === '' ? 'default' : 'outline'}
            onClick={() => {
              setRoleFilter('');
              loadUsers();
            }}
          >
            All
          </Button>
          <Button
            variant={roleFilter === UserRole.ADMIN ? 'default' : 'outline'}
            onClick={() => {
              setRoleFilter(UserRole.ADMIN);
              loadUsers();
            }}
          >
            Admin
          </Button>
          <Button
            variant={roleFilter === UserRole.BASIC ? 'default' : 'outline'}
            onClick={() => {
              setRoleFilter(UserRole.BASIC);
              loadUsers();
            }}
          >
            Basic
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {users.map((userItem) => (
          <Card key={userItem.id}>
            <CardHeader>
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <CardTitle>{userItem.name} {userItem.surname}</CardTitle>
                  <CardDescription>{userItem.email}</CardDescription>
                </div>
                <Badge variant={userItem.role === UserRole.ADMIN ? 'default' : 'secondary'}>
                  {userItem.role}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 mb-4">
                <p className="text-sm">
                  <strong>Mobile:</strong> {userItem.mobile}
                </p>
                <p className="text-sm">
                  <strong>ID:</strong> {userItem.userHashID}
                </p>
                {userItem.createdOn && (
                  <p className="text-sm text-muted-foreground">
                    Created: {format(new Date(userItem.createdOn), 'PPp')}
                  </p>
                )}
                {userItem.lastLogin && (
                  <p className="text-sm text-muted-foreground">
                    Last login: {format(new Date(userItem.lastLogin), 'PPp')}
                  </p>
                )}
              </div>
              <Button
                variant="destructive"
                className="w-full"
                onClick={() => {
                  setUserToDelete(userItem);
                  setDeleteDialogOpen(true);
                }}
                disabled={userItem.id === user?.id}
              >
                {userItem.id === user?.id ? 'Cannot delete yourself' : 'Delete User'}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      {users.length === 0 && !isLoading && (
        <div className="text-center py-12">
          <p className="text-muted-foreground">No users found</p>
        </div>
      )}

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the user
              "{userToDelete?.name} {userToDelete?.surname}" ({userToDelete?.email}).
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

