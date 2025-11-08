'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/hooks/use-auth';
import { dropsApi } from '@/lib/api/drops';
import { Drop } from '@/lib/types/drops';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { format, isAfter, isBefore } from 'date-fns';
import { Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

type DropUserStatus = 'not_eligible' | 'eligible' | 'waitlist' | 'claimed' | 'loading';

export default function DropDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [drop, setDrop] = useState<Drop | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [claimCode, setClaimCode] = useState<string | null>(null);
  const [showClaimDialog, setShowClaimDialog] = useState(false);
  const [userStatus, setUserStatus] = useState<DropUserStatus>('loading');
  const dropId = params.id as string;

  useEffect(() => {
    if (isAuthenticated) {
      loadDrop();
      checkExistingClaim();
    }
  }, [isAuthenticated, dropId]);

  useEffect(() => {
    // Update master status state when drop or claimCode changes
    if (!drop) {
      setUserStatus('loading');
      return;
    }

    const now = new Date();
    const startAt = new Date(drop.startAt);
    const claimStartAt = new Date(drop.claimStartAt);

    // If user already claimed, show claimed status
    if (claimCode) {
      setUserStatus('claimed');
      return;
    }

    // If drop hasn't started yet
    if (isBefore(now, startAt)) {
      setUserStatus('not_eligible');
      return;
    }

    // If user is already on waitlist (canLeave is true)
    if (drop.canLeave) {
      // Check if claim window is open
      if (isAfter(now, claimStartAt) || now.getTime() >= claimStartAt.getTime()) {
        setUserStatus('waitlist'); // Can claim
      } else {
        setUserStatus('waitlist'); // On waitlist, waiting for claim window
      }
      return;
    }

    // If drop has started but claim window hasn't opened yet
    // Check if now >= startAt (drop has started or is starting now)
    if ((isAfter(now, startAt) || now.getTime() >= startAt.getTime()) && isBefore(now, claimStartAt)) {
      // Can join waitlist if canJoin is true
      if (drop.canJoin) {
        setUserStatus('eligible');
      } else {
        setUserStatus('not_eligible');
      }
      return;
    }

    // If claim window is open
    if (isAfter(now, claimStartAt) || now.getTime() >= claimStartAt.getTime()) {
      // If can join, show eligible (shouldn't happen if claim window is open, but just in case)
      if (drop.canJoin && !drop.canLeave) {
        setUserStatus('eligible');
      } else if (drop.canClaim) {
        setUserStatus('eligible');
      } else {
        setUserStatus('not_eligible');
      }
      return;
    }

    // Default fallback
    setUserStatus('not_eligible');
  }, [drop, claimCode]);

  const checkExistingClaim = async () => {
    try {
      const claim = await dropsApi.getUserClaim(dropId);
      setClaimCode(claim.claimCode);
    } catch (error: any) {
      // User hasn't claimed yet (404) or other error - ignore and set to null
      if (error.response?.status === 404) {
        // Normal case: user hasn't claimed yet
        setClaimCode(null);
      } else {
        // Other errors - log but don't break the UI
        console.warn('Error checking existing claim:', error);
        setClaimCode(null);
      }
    }
  };

  const loadDrop = async () => {
    try {
      setIsLoading(true);
      const dropData = await dropsApi.getDrop(dropId);
      setDrop(dropData);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to load drop');
      router.push('/drops');
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoin = async () => {
    if (isActionLoading || userStatus !== 'eligible') return;
    
    setIsActionLoading(true);
    setUserStatus('loading'); // Show loading state during lock acquisition
    try {
      await dropsApi.joinDrop(dropId);
      toast.success('Successfully joined the waitlist');
      await loadDrop(); // Refresh to update canJoin/canLeave flags
      await checkExistingClaim(); // Re-check claim status
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to join drop');
      // Re-check status on error
      await loadDrop();
      await checkExistingClaim();
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleLeave = async () => {
    if (isActionLoading || userStatus !== 'waitlist') return;
    
    setIsActionLoading(true);
    setUserStatus('loading');
    try {
      await dropsApi.leaveDrop(dropId);
      toast.success('Successfully left the waitlist');
      await loadDrop();
      await checkExistingClaim();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to leave drop');
      await loadDrop();
      await checkExistingClaim();
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleClaim = async () => {
    if (isActionLoading || userStatus !== 'waitlist') return;
    
    setIsActionLoading(true);
    setUserStatus('loading'); // Show loading state during lock acquisition
    try {
      const response = await dropsApi.claimDrop(dropId);
      setClaimCode(response.claimCode);
      setShowClaimDialog(true);
      toast.success('Successfully claimed the drop!');
      await loadDrop();
      await checkExistingClaim();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to claim drop');
      // Re-check status on error
      await loadDrop();
      await checkExistingClaim();
    } finally {
      setIsActionLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!drop) {
    return <div className="p-8">Drop not found</div>;
  }

  // Define date variables for rendering
  const now = new Date();
  const startAt = new Date(drop.startAt);
  const claimStartAt = new Date(drop.claimStartAt);

  // Status messages based on master status state
  const getStatusMessage = () => {
    if (!drop) return null;

    switch (userStatus) {
      case 'not_eligible':
        if (isBefore(now, startAt)) {
          return `Drop starts in: ${format(startAt, 'PPp')}`;
        }
        return 'You are not eligible to join this drop';
      case 'waitlist':
        if (isAfter(now, claimStartAt) || now.getTime() === claimStartAt.getTime()) {
          return 'Claim window is open! You can claim this drop.';
        }
        return 'You are on the waitlist. Claim window opens: ' + format(claimStartAt, 'PPp');
      case 'eligible':
        if (isAfter(now, startAt) && isBefore(now, claimStartAt)) {
          return 'Claim window opens: ' + format(claimStartAt, 'PPp');
        }
        return 'You can join the waitlist';
      case 'claimed':
        return null; // Handled separately below
      case 'loading':
        return 'Processing...';
      default:
        return null;
    }
  };

  return (
    <div className="container mx-auto p-8 max-w-2xl">
      <Button variant="ghost" onClick={() => router.back()} className="mb-4">
        ← Back
      </Button>
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">{drop.title}</CardTitle>
          <CardDescription>{drop.description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <p>
              <strong>Status:</strong> <span className="capitalize">{drop.status}</span>
            </p>
            <p>
              <strong>Starts:</strong> {format(startAt, 'PPp')}
            </p>
            <p>
              <strong>Claim Starts:</strong> {format(claimStartAt, 'PPp')}
            </p>
            <p>
              <strong>Max Claims:</strong> {drop.maxClaims}
            </p>
          </div>

          <div className="space-y-2 pt-4">
            {/* Status Messages - Based on Master Status State */}
            {userStatus === 'claimed' && claimCode && (
              <div className="bg-green-50 dark:bg-green-900/20 p-3 rounded-lg border border-green-200 dark:border-green-800">
                <p className="text-sm font-medium text-green-800 dark:text-green-200">
                  ✓ You have successfully claimed this drop!
                </p>
              </div>
            )}
            {getStatusMessage() && (
              <p className="text-sm text-muted-foreground">
                {getStatusMessage()}
              </p>
            )}

            {/* Action Buttons - Based on Master Status State */}
            <div className="flex gap-2">
              {userStatus === 'eligible' && drop.canJoin && (
                <Button
                  onClick={handleJoin}
                  disabled={isActionLoading || !drop.canJoin}
                  className="flex-1"
                >
                  {isActionLoading ? 'Processing...' : 'Join Waitlist'}
                </Button>
              )}
              {userStatus === 'waitlist' && (
                <>
                  <Button
                    onClick={handleLeave}
                    disabled={isActionLoading}
                    variant="outline"
                    className="flex-1"
                  >
                    {isActionLoading ? 'Processing...' : 'Leave Waitlist'}
                  </Button>
                  {(isAfter(new Date(), new Date(drop.claimStartAt)) || new Date().getTime() === new Date(drop.claimStartAt).getTime()) && drop.canClaim && (
                    <Button
                      onClick={handleClaim}
                      disabled={isActionLoading}
                      variant="default"
                      className="flex-1"
                    >
                      {isActionLoading ? 'Processing...' : 'Claim Drop'}
                    </Button>
                  )}
                </>
              )}
              {userStatus === 'claimed' && claimCode && (
                <Button
                  onClick={() => setShowClaimDialog(true)}
                  variant="default"
                  className="flex-1"
                >
                  View Claim Code
                </Button>
              )}
              {userStatus === 'loading' && (
                <Button disabled className="flex-1">
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Processing...
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Claim Code Dialog */}
      <Dialog open={showClaimDialog} onOpenChange={setShowClaimDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Your Claim Code</DialogTitle>
            <DialogDescription>
              Save this code! You can use it to redeem your drop.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="bg-muted p-4 rounded-lg text-center">
              <p className="text-2xl font-mono font-bold tracking-wider">
                {claimCode}
              </p>
            </div>
            <p className="text-sm text-muted-foreground mt-4 text-center">
              This is a one-time code. Please save it securely.
            </p>
          </div>
          <DialogFooter>
            <Button
              onClick={() => {
                navigator.clipboard.writeText(claimCode || '');
                toast.success('Claim code copied to clipboard');
              }}
            >
              Copy Code
            </Button>
            <Button variant="outline" onClick={() => setShowClaimDialog(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

