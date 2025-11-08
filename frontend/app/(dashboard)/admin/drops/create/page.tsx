'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/hooks/use-auth';
import { dropsApi } from '@/lib/api/drops';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { UserRole } from '@/lib/types/users';

const createDropSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  startAt: z.string().min(1, 'Start date is required'),
  claimStartAt: z.string().min(1, 'Claim start date is required'),
  maxClaims: z.number().min(1, 'Max claims must be at least 1'),
}).refine((data) => {
  const startAt = new Date(data.startAt);
  const claimStartAt = new Date(data.claimStartAt);
  return claimStartAt >= startAt;
}, {
  message: 'Claim start date must be after or equal to start date',
  path: ['claimStartAt'],
});

export default function CreateDropPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<z.infer<typeof createDropSchema>>({
    resolver: zodResolver(createDropSchema),
    defaultValues: {
      title: '',
      description: '',
      startAt: '',
      claimStartAt: '',
      maxClaims: 100,
    },
  });

  const onSubmit = async (values: z.infer<typeof createDropSchema>) => {
    if (user?.role !== UserRole.ADMIN) {
      toast.error('Unauthorized');
      return;
    }

    setIsLoading(true);
    try {
      await dropsApi.createDrop({
        title: values.title,
        description: values.description || undefined,
        startAt: new Date(values.startAt).toISOString(),
        claimStartAt: new Date(values.claimStartAt).toISOString(),
        maxClaims: values.maxClaims,
      });
      toast.success('Drop created successfully');
      router.push('/admin/drops');
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to create drop');
    } finally {
      setIsLoading(false);
    }
  };

  if (user?.role !== UserRole.ADMIN) {
    router.push('/drops');
    return null;
  }

  return (
    <div className="container mx-auto p-8 max-w-2xl">
      <Button variant="ghost" onClick={() => router.back()} className="mb-4">
        ← Back
      </Button>
      <Card>
        <CardHeader>
          <CardTitle>Create New Drop</CardTitle>
          <CardDescription>Fill in the details to create a new drop</CardDescription>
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
              <div className="flex gap-2">
                <Button type="submit" disabled={isLoading} className="flex-1">
                  {isLoading ? 'Creating...' : 'Create Drop'}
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

