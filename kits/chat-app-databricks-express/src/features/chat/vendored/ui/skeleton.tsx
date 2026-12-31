// From databricks/app-templates, changed for this kit. License: ../LICENSE (Databricks use only).
import { cn } from '@/shared/utils';

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('bg-muted animate-pulse rounded-md', className)} {...props} />;
}

export { Skeleton };
