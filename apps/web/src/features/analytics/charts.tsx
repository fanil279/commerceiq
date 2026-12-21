'use client';

import {
    Bar,
    BarChart,
    CartesianGrid,
    Legend,
    Line,
    LineChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { ChartSurface } from '@/components/shared/chart-surface';
import { EmptyState } from '@/components/shared/empty-state';

const CHART_COLORS = {
    primary: '#1f4e79',
    secondary: '#3d6f8f',
    tertiary: '#6b7c8a',
    warning: '#8a6a3d',
};

type ChartPoint = Record<string, string | number | null>;

type LineSeries = {
    key: string;
    label: string;
    color?: string;
};

type AnalyticsLineChartProps = {
    title: string;
    description?: string;
    data: ChartPoint[];
    xKey: string;
    series: LineSeries[];
    yLabel: string;
};

type AnalyticsBarChartProps = {
    title: string;
    description?: string;
    data: ChartPoint[];
    xKey: string;
    series: LineSeries[];
    yLabel: string;
    layout?: 'horizontal' | 'vertical';
};

function ChartEmpty() {
    return (
        <EmptyState
            title="No chart series to display"
            description="The current filters returned no rows for this visualisation."
        />
    );
}

export function AnalyticsLineChart({
    title,
    description,
    data,
    xKey,
    series,
    yLabel,
}: AnalyticsLineChartProps) {
    return (
        <ChartSurface title={title} description={description}>
            {data.length === 0 ? (
                <ChartEmpty />
            ) : (
                <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={data} margin={{ top: 8, right: 12, left: 8, bottom: 8 }}>
                            <CartesianGrid stroke="#d5dde5" vertical={false} />
                            <XAxis dataKey={xKey} tick={{ fontSize: 12 }} />
                            <YAxis
                                tick={{ fontSize: 12 }}
                                label={{ value: yLabel, angle: -90, position: 'insideLeft' }}
                            />
                            <Tooltip />
                            <Legend />
                            {series.map((item, index) => (
                                <Line
                                    key={item.key}
                                    type="monotone"
                                    dataKey={item.key}
                                    name={item.label}
                                    stroke={
                                        item.color ??
                                        Object.values(CHART_COLORS)[index] ??
                                        CHART_COLORS.primary
                                    }
                                    strokeWidth={2}
                                    dot={false}
                                />
                            ))}
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            )}
        </ChartSurface>
    );
}

export function AnalyticsBarChart({
    title,
    description,
    data,
    xKey,
    series,
    yLabel,
    layout = 'horizontal',
}: AnalyticsBarChartProps) {
    return (
        <ChartSurface title={title} description={description}>
            {data.length === 0 ? (
                <ChartEmpty />
            ) : (
                <div className={layout === 'vertical' ? 'h-96' : 'h-72'}>
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                            data={data}
                            layout={layout}
                            margin={{ top: 8, right: 12, left: 8, bottom: 8 }}
                        >
                            <CartesianGrid
                                stroke="#d5dde5"
                                vertical={layout === 'vertical'}
                                horizontal={layout === 'horizontal'}
                            />
                            {layout === 'vertical' ? (
                                <>
                                    <XAxis type="number" tick={{ fontSize: 12 }} />
                                    <YAxis
                                        type="category"
                                        dataKey={xKey}
                                        width={148}
                                        tick={{ fontSize: 12 }}
                                    />
                                </>
                            ) : (
                                <>
                                    <XAxis dataKey={xKey} tick={{ fontSize: 12 }} />
                                    <YAxis
                                        tick={{ fontSize: 12 }}
                                        label={{
                                            value: yLabel,
                                            angle: -90,
                                            position: 'insideLeft',
                                        }}
                                    />
                                </>
                            )}
                            <Tooltip />
                            {series.length > 1 ? <Legend /> : null}
                            {series.map((item, index) => (
                                <Bar
                                    key={item.key}
                                    dataKey={item.key}
                                    name={item.label}
                                    fill={
                                        item.color ??
                                        Object.values(CHART_COLORS)[index] ??
                                        CHART_COLORS.primary
                                    }
                                />
                            ))}
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            )}
        </ChartSurface>
    );
}
