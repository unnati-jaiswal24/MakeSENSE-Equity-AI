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
          <CartesianGrid stroke="#e5eee7" vertical={false} />
          <XAxis
            dataKey="year"
            tick={{ fill: '#5c7066', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          {!compact && (
            <YAxis
              width={44}
              tick={{ fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
          )}
          <Tooltip
            cursor={{ fill: '#eaf4ee' }}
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
  <FinancialChart {...props} metric="income" color="#34836a" />
)
export const ProfitChart = (props) => (
  <FinancialChart {...props} metric="profit" color="#547286" />
)
