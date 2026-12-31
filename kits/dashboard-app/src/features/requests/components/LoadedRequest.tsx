import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/shared/ui/button';
import { Spinner } from '@/shared/ui/spinner';
import { useRequest } from '../hooks';
import type { RequestRecord } from '../types';

/** Loads one request, and covers the waiting and the failure. */
export function LoadedRequest({
  id,
  children,
}: {
  id: string;
  children: (request: RequestRecord) => ReactNode;
}) {
  const { data, isPending, refetch } = useRequest(id);

  if (data) return children(data);
  if (isPending) return <Spinner className="mx-auto mt-10 size-6" />;
  return (
    <div role="alert" className="space-y-4 py-10 text-center">
      <p className="text-muted-foreground">This request couldn&apos;t be loaded.</p>
      <div className="flex justify-center gap-3">
        <Button variant="outline" onClick={() => void refetch()}>
          Try again
        </Button>
        <Button variant="ghost" asChild>
          <Link to="/requests">All requests</Link>
        </Button>
      </div>
    </div>
  );
}
