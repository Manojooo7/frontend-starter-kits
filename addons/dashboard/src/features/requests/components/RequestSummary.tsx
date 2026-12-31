import type { ReactNode } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { displayValue } from '@/shared/utils';
import { formatDay, formatMoney } from '@/shared/utils/format';
import { itemTotal, requestTotal } from '../draft';
import type { RequestDraft } from '../types';

function Entry({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="wrap-anywhere whitespace-pre-line">{children}</dd>
    </div>
  );
}

/** Everything in a request, read-only. Used by the review step and the request page. */
export function RequestSummary({ request }: { request: RequestDraft }) {
  const { category, otherCategory, items } = request;

  return (
    <div className="space-y-6 text-sm">
      <dl className="grid gap-4 sm:grid-cols-2">
        <Entry label="Title">{displayValue(request.title)}</Entry>
        <Entry label="Category">
          {category === 'Other' ? `Other: ${otherCategory}` : displayValue(category)}
        </Entry>
        <Entry label="Department">{displayValue(request.department)}</Entry>
        <Entry label="Priority">{displayValue(request.priority)}</Entry>
        <Entry label="Needed by">
          {request.neededBy ? formatDay(`${request.neededBy}T00:00`) : '-'}
        </Entry>
        <Entry label="Reason">{displayValue(request.reason)}</Entry>
      </dl>
      <Table aria-label="Items">
        <TableHeader>
          <TableRow>
            <TableHead>Item</TableHead>
            <TableHead className="text-right">Quantity</TableHead>
            <TableHead className="text-right">Unit price</TableHead>
            <TableHead className="text-right">Total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item, index) => (
            // The list is read-only here, so its order never changes.
            <TableRow key={index}>
              <TableCell className="wrap-anywhere whitespace-normal">
                {displayValue(item.name)}
              </TableCell>
              <TableCell className="text-right tabular-nums">{item.quantity ?? '-'}</TableCell>
              <TableCell className="text-right tabular-nums">
                {formatMoney(item.unitPrice ?? 0)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatMoney(itemTotal(item))}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={3}>Total</TableCell>
            <TableCell className="text-right tabular-nums">
              {formatMoney(requestTotal(items))}
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}
