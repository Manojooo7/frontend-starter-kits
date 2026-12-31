import { Link } from 'react-router-dom';
import { RequestsTable } from '@/features/requests';
import { Button } from '@/shared/ui/button';

export default function RequestsPage() {
  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Requests</h1>
        <Button asChild>
          <Link to="/requests/new">New request</Link>
        </Button>
      </div>
      <RequestsTable />
    </section>
  );
}
