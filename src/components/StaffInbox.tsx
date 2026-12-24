import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  CheckCircle2,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  deleteFeedbackSubmission,
  listFeedbackSubmissions,
  signInWithGoogle,
  signOutAdmin,
  updateFeedbackStatus,
  type FeedbackRecord,
  type FeedbackStatus,
} from '../lib/firebase';

const STATUS_BADGE: Record<FeedbackStatus, string> = {
  new: 'bg-[#ebf3fe] text-[#0969da] dark:bg-[#162336] dark:text-[#6cb6ff]',
  reviewed: 'bg-[#fff8c5] text-[#9a6700] dark:bg-[#33270d] dark:text-[#e3b341]',
  resolved: 'bg-[#e8f8ed] text-[#1a7f37] dark:bg-[#14301f] dark:text-[#3fb950]',
};

function formatDate(record: FeedbackRecord): string {
  try {
    const dt = record.createdAt?.toDate?.();
    if (!dt) return 'Just now';
    return dt.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return 'Just now';
  }
}

export function StaffInbox({ onClose }: { onClose: () => void }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [records, setRecords] = useState<FeedbackRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const isAdminUser = Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase(),
  );

  const loadInbox = useCallback(async () => {
    if (!isAdminUser) return;
    setLoading(true);
    setError(null);
    try {
      const items = await listFeedbackSubmissions(50);
      setRecords(items);
    } catch {
      setError('Could not load submissions. Confirm your account has admin access.');
    } finally {
      setLoading(false);
    }
  }, [isAdminUser]);

  useEffect(() => {
    if (authReady && isAdminUser) {
      void loadInbox();
    }
  }, [authReady, isAdminUser, loadInbox]);

  const handleSignIn = async () => {
    setError(null);
    try {
      await signInWithGoogle();
    } catch {
      setError('Sign-in was cancelled or blocked. Please try again.');
    }
  };

  const handleStatusChange = async (id: string, status: FeedbackStatus) => {
    setBusyId(id);
    setError(null);
    try {
      await updateFeedbackStatus(id, status);
      setRecords((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status } : item)),
      );
    } catch {
      setError('Could not update status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await deleteFeedbackSubmission(id);
      setRecords((prev) => prev.filter((item) => item.id !== id));
    } catch {
      setError('Could not delete submission.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-[#dce2ec] bg-white dark:border-[#242e3c] dark:bg-[#111720]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eaeef4] bg-[#f7f9fc] px-5 py-3.5 dark:border-[#1e2733] dark:bg-[#0f141c]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#0969da] dark:text-[#58a6ff]" />
          <h2 className="text-sm font-semibold text-[#11161c] dark:text-[#f0f5fb]">
            Support Inbox
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {isAdminUser && (
            <button
              type="button"
              onClick={() => void loadInbox()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#d6dde8] bg-white px-2.5 py-1 text-xs font-medium text-[#3b4554] hover:bg-[#f3f5f8] disabled:opacity-50 dark:border-[#2a3444] dark:bg-[#151c25] dark:text-[#c7d2e0]"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          )}
          {user && (
            <button
              type="button"
              onClick={() => void signOutAdmin()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#d6dde8] bg-white px-2.5 py-1 text-xs font-medium text-[#3b4554] hover:bg-[#f3f5f8] dark:border-[#2a3444] dark:bg-[#151c25] dark:text-[#c7d2e0]"
            >
              <LogOut className="h-3 w-3" />
              <span>Sign out</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2.5 py-1 text-xs font-medium text-[#5a6575] hover:bg-[#e8edf4] hover:text-[#11161c] dark:text-[#92a0b3] dark:hover:bg-[#1e2734]"
          >
            Back to form
          </button>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        {!authReady ? (
          <div className="flex items-center justify-center py-10 text-xs text-[#687587]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Checking session…
          </div>
        ) : !user ? (
          <div className="space-y-4 py-6 text-center">
            <p className="text-sm text-[#465161] dark:text-[#a8b5c6]">
              Sign in with the KOP administrator Google account to review or delete submitted messages.
            </p>
            <button
              type="button"
              onClick={() => void handleSignIn()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0969da] px-4 py-2 text-xs font-medium text-white hover:bg-[#085ec4] dark:bg-[#238636] dark:hover:bg-[#2ea043]"
            >
              Sign in with Google
            </button>
          </div>
        ) : !isAdminUser ? (
          <div className="py-8 text-center">
            <p className="text-sm font-medium text-[#b42318] dark:text-[#f97066]">
              Access denied
            </p>
            <p className="mt-1 text-xs text-[#647082] dark:text-[#8694a8]">
              Signed in as {user.email}. Only verified KOP administrators can view the support inbox.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {error && (
              <p className="rounded-lg border border-[#f0c7c9] bg-[#fff5f5] px-3 py-2 text-xs text-[#b42318] dark:border-[#5b2429] dark:bg-[#261215] dark:text-[#f97066]">
                {error}
              </p>
            )}

            {loading && records.length === 0 ? (
              <div className="flex items-center justify-center py-10 text-xs text-[#687587]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading submissions…
              </div>
            ) : records.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#687587] dark:text-[#8694a8]">
                No feedback submissions yet.
              </p>
            ) : (
              <ul className="divide-y divide-[#eaeef4] dark:divide-[#1e2733]">
                {records.map((item) => (
                  <li key={item.id} className="space-y-2.5 py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#11161c] dark:text-[#f0f5fb]">
                          [{item.category}]
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-medium capitalize ${STATUS_BADGE[item.status]}`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <span className="text-[11px] tabular-nums text-[#6d798b] dark:text-[#7e8ca0]">
                        {formatDate(item)}
                      </span>
                    </div>

                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#242c37] dark:text-[#dce5f0]">
                      {item.message}
                    </p>

                    {item.attachmentNames && item.attachmentNames.length > 0 && (
                      <p className="text-[11px] text-[#647082] dark:text-[#8290a3]">
                        Referenced files: {item.attachmentNames.join(', ')}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {item.status !== 'reviewed' && (
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleStatusChange(item.id, 'reviewed')}
                          className="rounded-md border border-[#d6dde8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#3b4554] hover:bg-[#f3f5f8] disabled:opacity-50 dark:border-[#2a3444] dark:bg-[#151c25] dark:text-[#c7d2e0]"
                        >
                          Mark reviewed
                        </button>
                      )}
                      {item.status !== 'resolved' && (
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleStatusChange(item.id, 'resolved')}
                          className="inline-flex items-center gap-1 rounded-md border border-[#b9e6c7] bg-[#f3fcf6] px-2.5 py-1 text-[11px] font-medium text-[#1a7f37] hover:bg-[#e5f7eb] disabled:opacity-50 dark:border-[#234d31] dark:bg-[#12261a] dark:text-[#56d364]"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Resolve</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleDelete(item.id)}
                        className="ml-auto inline-flex items-center gap-1 rounded-md border border-[#f0c7c9] bg-[#fff5f5] px-2.5 py-1 text-[11px] font-medium text-[#b42318] hover:bg-[#fee4e2] disabled:opacity-50 dark:border-[#5b2429] dark:bg-[#261215] dark:text-[#f97066]"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
