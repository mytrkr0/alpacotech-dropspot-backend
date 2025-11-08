'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/hooks/use-auth';
import { dropsApi } from '@/lib/api/drops';
import { Drop } from '@/lib/types/drops';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { UserRole } from '@/lib/types/users';

const updateDropSchema = z.object({
  title: z.string().min(1, 'Title is required').optional(),
  description: z.string().optional(),
  startAt: z.string().optional(),
  claimStartAt: z.string().optional(),
  maxClaims: z.number().min(1, 'Max claims must be at least 1').optional(),
  status: z.enum(['active', 'completed', 'cancelled']).optional(),
}).refine((data) => {
  if (data.startAt && data.claimStartAt) {
    const startAt = new Date(data.startAt);
    const claimStartAt = new Date(data.claimStartAt);
    return claimStartAt >= startAt;
  }
  return true;
}, {
  message: 'Claim start date must be after or equal to start date',
  path: ['claimStartAt'],
});

export default function EditDropPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const dropId = params.id as string;
  const [drop, setDrop] = useState<Drop | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const form = useForm<z.infer<typeof updateDropSchema>>({
    resolver: zodResolver(updateDropSchema),
    defaultValues: {
      title: '',
      description: '',
      startAt: '',
      claimStartAt: '',
      maxClaims: 100,
      status: 'active',
    },
  });

  useEffect(() => {
    if (user?.role !== UserRole.ADMIN) {
      router.push('/drops');
      return;
    }
    loadDrop();
  }, [dropId, user, router]);

  const loadDrop = async () => {
    try {
      setIsLoading(true);
      const dropData = await dropsApi.getDrop(dropId);
      setDrop(dropData);

      // Format dates for datetime-local input
      const startAt = new Date(dropData.startAt);
      const claimStartAt = new Date(dropData.claimStartAt);
      const formatDateForInput = (date: Date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        return `${year}-${month}-${day}T${hours}:${minutes}`;
      };

      form.reset({
        title: dropData.title,
        description: dropData.description || '',
        startAt: formatDateForInput(startAt),
        claimStartAt: formatDateForInput(claimStartAt),
        maxClaims: dropData.maxClaims,
        status: dropData.status,
      });
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to load drop');
      router.push('/admin/drops');
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmit = async (values: z.infer<typeof updateDropSchema>) => {
    if (user?.role !== UserRole.ADMIN) {
      toast.error('Unauthorized');
      return;
    }

    setIsSaving(true);
    try {
      const updateData: any = {};
      if (values.title) updateData.title = values.title;
      if (values.description !== undefined) updateData.description = values.description;
      if (values.startAt) updateData.startAt = new Date(values.startAt).toISOString();
      if (values.claimStartAt) updateData.claimStartAt = new Date(values.claimStartAt).toISOString();
      if (values.maxClaims) updateData.maxClaims = values.maxClaims;
      if (values.status) updateData.status = values.status;

      await dropsApi.updateDrop(dropId, updateData);
      toast.success('Drop updated successfully');
      router.push('/admin/drops');
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to update drop');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!drop || user?.role !== UserRole.ADMIN) {
    return null;
  }

  return (
    <div className="container mx-auto p-8 max-w-2xl">
      <Button variant="ghost" onClick={() => router.back()} className="mb-4">
        ← Back
      </Button>
      <Card>
        <CardHeader>
          <CardTitle>Edit Drop</CardTitle>
          <CardDescription>Update drop details</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input placeholder="Drop title" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Drop description" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="startAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Start Date & Time</FormLabel>
                    <FormControl>
                      <Input type="datetime-local" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="claimStartAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Claim Start Date & Time</FormLabel>
                    <FormControl>
                      <Input type="datetime-local" {...field} />
                    </FormControl>
                    <FormDescription>
                      Must be after or equal to start date
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="maxClaims"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Max Claims</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        {...field}
                        onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex gap-2">
                <Button type="submit" disabled={isSaving} className="flex-1">
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </Button>
                <Button type="button" variant="outline" onClick={() => router.back()}>
                  Cancel
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}

