import { useAuth } from '@/shared/auth';
import { Button } from '@/shared/ui/button';

export default function SignInPage() {
  const { signIn } = useAuth();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 text-center">
      <h1 className="text-2xl font-semibold">React Starter</h1>
      <p className="text-muted-foreground">Sign in to continue.</p>
      <Button onClick={() => void signIn()}>Sign in</Button>
    </main>
  );
}
