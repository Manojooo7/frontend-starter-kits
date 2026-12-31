import { Link } from 'react-router-dom';
import { Dashboard } from '@/features/dashboard';
import { LatestRequests } from '@/features/requests';

export default function HomePage() {
  return (
    <div className="space-y-8">
      <Dashboard />
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Latest requests</h2>
          <Link className="text-sm underline underline-offset-4" to="/requests">
            See all
          </Link>
        </div>
        <LatestRequests />
      </section>
    </div>
  );
}
