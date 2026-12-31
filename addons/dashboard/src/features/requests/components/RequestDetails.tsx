import { Link } from 'react-router-dom';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { formatDay } from '@/shared/utils/format';
import { LoadedRequest } from './LoadedRequest';
import { RequestSummary } from './RequestSummary';
import { StatusBadge } from './StatusBadge';

export function RequestDetails({ id }: { id: string }) {
  return (
    <LoadedRequest id={id}>
      {(request) => (
        <section className="mx-auto max-w-3xl space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold wrap-anywhere">
              {request.title || 'Untitled request'}
            </h1>
            <StatusBadge status={request.status} />
            {request.status === 'draft' && (
              <Button asChild className="ml-auto">
                <Link to={`/requests/${request.id}/edit`}>Continue editing</Link>
              </Button>
            )}
          </div>
          <p className="text-muted-foreground text-sm">
            {request.number} by {request.requestedBy}
            {request.submittedAt && `, submitted ${formatDay(request.submittedAt)}`}
          </p>
          <Card>
            <CardContent>
              <RequestSummary request={request} />
            </CardContent>
          </Card>
        </section>
      )}
    </LoadedRequest>
  );
}
