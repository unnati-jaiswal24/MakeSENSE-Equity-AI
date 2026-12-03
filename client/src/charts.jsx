import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

function FinancialChart({ data, metric, color, compact = false }) {
  return (
    <div
      className={compact ? 'chart compact' : 'chart'}
      role="group"
      aria-label={metric + ' comparison in illustrative INR crore'}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 6, right: 6, left: 0, bottom: 0 }}
          accessibilityLayer
        >
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <XAxis
            dataKey="year"
            tick={{ fill: 'var(--chart-label)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          {!compact && (
            <YAxis
              width={44}
              tick={{ fill: 'var(--chart-label)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
          )}
          <Tooltip
            cursor={{ fill: 'var(--chart-hover)' }}
            contentStyle={{ background: 'var(--surface)', borderColor: 'var(--line)', borderRadius: 8 }}
            labelStyle={{ color: 'var(--ink)' }}
            itemStyle={{ color: 'var(--accent)' }}
            formatter={(value) => [
              '₹' + value + ' crore',
              metric === 'income' ? 'Total income' : 'Net profit',
            ]}
          />
          <Bar
            dataKey={metric}
            fill={color}
            radius={[5, 5, 0, 0]}
            maxBarSize={54}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
export const IncomeChart = (props) => (
  <FinancialChart {...props} metric="income" color="var(--income-bar)" />
)
export const ProfitChart = (props) => (
  <FinancialChart {...props} metric="profit" color="var(--profit-bar)" />
)
