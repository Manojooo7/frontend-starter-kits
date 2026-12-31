import { format } from 'date-fns';
import { Link } from 'react-router-dom';
import { BarChartCard } from '@/shared/components/charts/BarChartCard';
import { useUrlParam } from '@/shared/hooks/useUrlParam';
import { Button } from '@/shared/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Skeleton } from '@/shared/ui/skeleton';
import { formatMoney, formatShortMoney } from '@/shared/utils/format';
import { useSummary } from '../hooks';
import type { DashboardSummary } from '../types';
import { StatTile } from './StatTile';

const PERIODS = ['3', '6', '12'];

const formatDays = (days: number | null) =>
  days === null ? '–' : `${days.toFixed(1).replace('.0', '')} days`;

// 'yyyy-MM' to the first of that month, in local time so it can't slip a month.
const monthLabel = (month: string) => format(new Date(`${month}-01T00:00`), 'MMM yy');

function Loading() {
  return (
    <div className="space-y-4">
      <span className="sr-only">Loading</span>
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-72 w-full" />
    </div>
  );
}

function Summary({ data, months }: { data: DashboardSummary; months: string }) {
  const { current, previous } = data;
  const before = `in the ${months} months before`;

  return (
    <>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="Waiting for approval"
          value={String(data.waiting)}
          note={
            <Link className="underline underline-offset-4" to="/requests?status=Submitted">
              Show them
            </Link>
          }
        />
        <StatTile
          label="Submitted"
          value={String(current.submitted)}
          note={`${previous.submitted} ${before}`}
        />
        <StatTile
          label="Approved value"
          value={formatShortMoney(current.approvedValue)}
          note={`${formatShortMoney(previous.approvedValue)} ${before}`}
        />
        <StatTile
          label="Average time to decide"
          value={formatDays(current.averageDaysToDecide)}
          note={`${formatDays(previous.averageDaysToDecide)} ${before}`}
        />
      </dl>
      <div className="grid gap-4 lg:grid-cols-2">
        <BarChartCard
          title="Requests per month"
          categoryLabel="Month"
          valueLabel="Requests"
          data={data.byMonth.map(({ month, submitted }) => ({
            label: monthLabel(month),
            value: submitted,
          }))}
        />
        <BarChartCard
          title="Requested value by department"
          categoryLabel="Department"
          valueLabel="Value"
          layout="rows"
          data={data.byDepartment.map(({ department, value }) => ({ label: department, value }))}
          formatValue={formatMoney}
          formatAxis={formatShortMoney}
        />
      </div>
    </>
  );
}

export function Dashboard() {
  // In the URL, so the view can be bookmarked and shared.
  const [months, setMonths] = useUrlParam('months', '6', { values: PERIODS });
  const { data, isError, refetch } = useSummary(Number(months));

  const renderBody = () => {
    if (isError) {
      return (
        <div role="alert" className="space-y-3 rounded-md border py-10 text-center">
          <p className="text-muted-foreground">The numbers couldn&apos;t be loaded.</p>
          <Button variant="outline" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      );
    }
    return data ? <Summary data={data} months={String(data.byMonth.length)} /> : <Loading />;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <Select value={months} onValueChange={(value) => setMonths(value)}>
          <SelectTrigger aria-label="Period">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PERIODS.map((period) => (
              <SelectItem key={period} value={period}>
                Last {period} months
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {renderBody()}
    </div>
  );
}
