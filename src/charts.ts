import {
  ArcElement, BarController, BarElement, CategoryScale, Chart, DoughnutController, Legend, LinearScale, Tooltip,
} from 'chart.js';
import { formatVND } from './money';
import { PALETTE } from './palette';

Chart.register(ArcElement, BarController, BarElement, CategoryScale, DoughnutController, Legend, LinearScale, Tooltip);


export interface ChartData {
  pie: { labels: string[]; values: number[] };
  day: number[];
  trend: { labels: string[]; thu: number[]; chi: number[] };
}
export interface ChartTargets { pie: HTMLCanvasElement | null; day: HTMLCanvasElement | null; trend: HTMLCanvasElement | null }

let live: Chart[] = [];
const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const money = (ctx: { parsed: unknown }) =>
  formatVND(typeof ctx.parsed === 'number' ? ctx.parsed : Number((ctx.parsed as { y: number }).y));

export function drawCharts(t: ChartTargets, d: ChartData): void {
  live.forEach((c) => c.destroy());
  live = [];
  Chart.defaults.color = css('--ink');
  Chart.defaults.borderColor = css('--line');
  Chart.defaults.animation = false;
  Chart.defaults.maintainAspectRatio = false;
  const tooltip = { callbacks: { label: money } };
  const yTicks = { callback: (v: string | number) => (Number(v) >= 1e6 ? `${Number(v) / 1e6}tr` : Number(v) >= 1e3 ? `${Number(v) / 1e3}k` : v) };

  if (t.pie && d.pie.values.length) {
    live.push(new Chart(t.pie, {
      type: 'doughnut',
      data: { labels: d.pie.labels, datasets: [{ data: d.pie.values, backgroundColor: d.pie.values.map((_, i) => PALETTE[i % PALETTE.length]), borderWidth: 1 }] },
      options: { plugins: { legend: { display: false }, tooltip } },
    }));
  }
  if (t.day) {
    live.push(new Chart(t.day, {
      type: 'bar',
      data: { labels: d.day.map((_, i) => String(i + 1)), datasets: [{ data: d.day, backgroundColor: '#b91c1c' }] },
      options: { plugins: { legend: { display: false }, tooltip }, scales: { y: { beginAtZero: true, ticks: yTicks }, x: { ticks: { autoSkip: true, maxTicksLimit: 10 } } } },
    }));
  }
  if (t.trend) {
    live.push(new Chart(t.trend, {
      type: 'bar',
      data: { labels: d.trend.labels, datasets: [
        { label: 'Thu', data: d.trend.thu, backgroundColor: '#0b6e33' },
        { label: 'Chi', data: d.trend.chi, backgroundColor: '#b91c1c' },
      ] },
      options: { plugins: { legend: { position: 'bottom' }, tooltip }, scales: { y: { beginAtZero: true, ticks: yTicks } } },
    }));
  }
}

export function destroyCharts(): void {
  live.forEach((c) => c.destroy());
  live = [];
}
