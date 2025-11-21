import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Legend,
  Tooltip,
  type ChartData,
} from "chart.js";

ChartJS.register(
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Legend,
  Tooltip
);

type ChartsProps = {
  scoreHistory: number[];
  deathHistory: number[];
};

export default function Charts({ scoreHistory, deathHistory }: ChartsProps) {
  const data: ChartData<"line"> = {
    labels: scoreHistory.map((_, i) => i),
    datasets: [
      {
        label: "Score",
        data: scoreHistory,
        borderColor: "#00cfff",
        backgroundColor: "rgba(0, 207, 255, 0.2)",
        tension: 0.2,
      },
      {
        label: "Deaths",
        data: deathHistory,
        borderColor: "#ff3b30",
        backgroundColor: "rgba(255, 59, 48, 0.2)",
        tension: 0.2,
      },
    ],
  };

  return (
    <div className="chart-container">
      <Line data={data} />
    </div>
  );
}
