type StatsCardProps = {
  title: string;
  value: string | number;
  color: string;
};

export default function StatsCard({ title, value, color }: StatsCardProps) {
  return (
    <div className="stats-card" style={{ borderColor: color }}>
      <h2>{title}</h2>
      <p style={{ color }}>{value}</p>
    </div>
  );
}
