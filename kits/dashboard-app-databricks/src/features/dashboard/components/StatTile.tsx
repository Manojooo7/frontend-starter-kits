import type { ReactNode } from 'react';
import { Card, CardContent } from '@/shared/ui/card';

interface StatTileProps {
  label: string;
  value: string;
  /** What to compare it with, or a link to the details. */
  note?: ReactNode;
}

export function StatTile({ label, value, note }: StatTileProps) {
  return (
    <Card>
      <CardContent className="space-y-1">
        <dt className="text-muted-foreground">{label}</dt>
        <dd className="text-2xl font-semibold">{value}</dd>
        {note && <dd className="text-muted-foreground text-xs">{note}</dd>}
      </CardContent>
    </Card>
  );
}
