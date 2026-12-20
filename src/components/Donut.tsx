import { PieChart, Pie, Cell } from "recharts";
import { colors } from "./ui";

export default function Donut({
  data,
  open,
}: {
  data: { name: string; value: number }[];
  open: (pocket: string) => void;
}) {
  return (
    <PieChart width={200} height={200}>
      <Pie
        data={data}
        dataKey="value"
        innerRadius={69}
        outerRadius={94}
        paddingAngle={2}
        isAnimationActive={false}
        onClick={(e) => open(e.name!)}
      >
        {data.map((d, i) => (
          <Cell key={d.name} fill={colors[i % 7]} />
        ))}
      </Pie>
    </PieChart>
  );
}
