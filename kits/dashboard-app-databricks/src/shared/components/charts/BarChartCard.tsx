import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '@/shared/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table';

export interface ChartPoint {
  label: string;
  value: number;
}

interface BarChartCardProps {
  title: string;
  /** What the bars count, e.g. "Requests". */
  valueLabel: string;
  /** Header of the first column in the table view, e.g. "Month". */
  categoryLabel: string;
  data: ChartPoint[];
  /** Columns suit time. Rows suit names, longest first. */
  layout?: 'columns' | 'rows';
  formatValue?: (value: number) => string;
  /** Shorter form for the axis. */
  formatAxis?: (value: number) => string;
}

const TICK = { fill: 'var(--muted-foreground)', fontSize: 12 };
const HEIGHT = 240;

type PlotProps = Required<
  Pick<BarChartCardProps, 'data' | 'layout' | 'valueLabel' | 'formatValue' | 'formatAxis'>
>;

function Plot({ data, layout, valueLabel, formatValue, formatAxis }: PlotProps) {
  const isColumns = layout === 'columns';
  const names = { dataKey: 'label', type: 'category' as const };
  const values = {
    type: 'number' as const,
    tickFormatter: formatAxis,
    allowDecimals: false,
    tickCount: 5,
  };
  const axis = { tick: TICK, tickLine: false, axisLine: false };

  return (
    <ResponsiveContainer width="100%" height={HEIGHT}>
      <BarChart
        data={data}
        layout={isColumns ? 'horizontal' : 'vertical'}
        margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
      >
        <CartesianGrid stroke="var(--border)" vertical={!isColumns} horizontal={isColumns} />
        <XAxis {...axis} {...(isColumns ? names : values)} />
        <YAxis {...axis} {...(isColumns ? values : names)} width={isColumns ? 48 : 96} />
        <Tooltip
          cursor={{ fill: 'var(--muted)', stroke: 'none' }}
          formatter={(value) => [formatValue(Number(value)), valueLabel]}
          contentStyle={{
            background: 'var(--popover)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)',
            fontSize: 12,
          }}
          labelStyle={{ color: 'var(--muted-foreground)' }}
          itemStyle={{ color: 'var(--popover-foreground)' }}
        />
        <Bar
          dataKey="value"
          name={valueLabel}
          fill="var(--chart-1)"
          maxBarSize={24}
          radius={isColumns ? [4, 4, 0, 0] : [0, 4, 4, 0]}
          isAnimationActive={false}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** One series of bars, with a button that shows the same numbers as a table. */
export function BarChartCard({
  title,
  valueLabel,
  categoryLabel,
  data,
  layout = 'columns',
  formatValue = String,
  formatAxis = formatValue,
}: BarChartCardProps) {
  const [asTable, setAsTable] = useState(false);

  const renderContent = () => {
    if (data.every((point) => point.value === 0)) {
      return (
        <p className="text-muted-foreground py-10 text-center">Nothing to show for this period.</p>
      );
    }
    if (!asTable) {
      return <Plot {...{ data, layout, valueLabel, formatValue, formatAxis }} />;
    }
    return (
      <Table aria-label={title}>
        <TableHeader>
          <TableRow>
            <TableHead>{categoryLabel}</TableHead>
            <TableHead className="text-right">{valueLabel}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((point) => (
            <TableRow key={point.label}>
              <TableCell>{point.label}</TableCell>
              <TableCell className="text-right tabular-nums">{formatValue(point.value)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {title}
        </CardTitle>
        <CardAction>
          <Button
            variant="ghost"
            size="sm"
            aria-label={`${title}: show as ${asTable ? 'chart' : 'table'}`}
            onClick={() => setAsTable(!asTable)}
          >
            {asTable ? 'Chart' : 'Table'}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>{renderContent()}</CardContent>
    </Card>
  );
}
