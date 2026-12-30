import { Link } from 'react-router-dom';
import { hasRole, useAuth } from '@/shared/auth';
import { Button } from '@/shared/ui/button';

export default function HomePage() {
  const { user } = useAuth();

  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-semibold">Welcome, {user?.name}</h1>
      <p className="text-muted-foreground">
        Edit <code>src/pages/HomePage.tsx</code> to get started.
      </p>
      {hasRole(user, ['admin']) && (
        <Button asChild>
          <Link to="/users">See the example feature</Link>
        </Button>
      )}
    </section>
  );
}
