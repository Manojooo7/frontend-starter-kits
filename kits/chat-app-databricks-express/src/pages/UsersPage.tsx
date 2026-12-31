import { AddUserDialog, UsersTable } from '@/features/users';

// Pages compose features; they hold no business logic of their own.
export default function UsersPage() {
  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Users</h1>
        <AddUserDialog />
      </div>
      <UsersTable />
    </section>
  );
}
