import {
  ArcElement, BarController, BarElement, CategoryScale, Chart, DoughnutController, Legend, LinearScale, Tooltip,
} from 'chart.js';
import { formatVND } from './money';

Chart.register(ArcElement, BarController, BarElement, CategoryScale, DoughnutController, Legend, LinearScale, Tooltip);


export interface ChartData {
  pie: { labels: string[]; values: number[]; colors: string[] };
  day: number[];
  trend: { labels: string[]; thu: number[]; chi: number[] };
}
export interface ChartTargets { pie: HTMLCanvasElement | null; day: HTMLCanvasElement | null; trend: HTMLCanvasElement | null }

let live: Chart[] = [];
const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const money = (ctx: { parsed: unknown }) =>
  formatVND(typeof ctx.parsed === 'number' ? ctx.parsed : Number((ctx.parsed as { y: number }).y));

export function drawCharts(t: ChartTargets, d: ChartData, opts: { onDay?: (day: number) => void } = {}): void {
  live.forEach((c) => c.destroy());
  live = [];
  Chart.defaults.color = css('--ink');
  Chart.defaults.borderColor = css('--line');
  Chart.defaults.animation = false;
  Chart.defaults.font.family = css('--font');
  Chart.defaults.maintainAspectRatio = false;
  const tooltip = { callbacks: { label: money } };
  const yTicks = { callback: (v: string | number) => (Number(v) >= 1e6 ? `${Number(v) / 1e6}tr` : Number(v) >= 1e3 ? `${Number(v) / 1e3}k` : v) };

  if (t.pie && d.pie.values.length) {
    live.push(new Chart(t.pie, {
      type: 'doughnut',
      data: { labels: d.pie.labels, datasets: [{ data: d.pie.values, backgroundColor: d.pie.colors, borderColor: css('--surface'), borderWidth: 2 }] },
      options: { cutout: '62%', plugins: { legend: { display: false }, tooltip } },
    }));
  }
  if (t.day) {
    live.push(new Chart(t.day, {
      type: 'bar',
      data: { labels: d.day.map((_, i) => String(i + 1)), datasets: [{ data: d.day, backgroundColor: css('--chi'), borderRadius: 3 }] },
      options: {
        onClick: (_e, els) => { if (els.length && opts.onDay) opts.onDay(els[0].index + 1); },
        onHover: (e, els) => { const c = e.native?.target as HTMLElement | undefined; if (c) c.style.cursor = els.length ? 'pointer' : 'default'; },
        plugins: { legend: { display: false }, tooltip },
        scales: {
          y: { beginAtZero: true, ticks: yTicks },
          // Ghi ngày 1, 5, 10, ...; ngày cuối chỉ ghi khi cách mốc 5 gần nhất từ 3 ngày trở lên, tránh chồng chữ.
          x: { ticks: { autoSkip: false, maxRotation: 0, callback: (_v: string | number, i: number, ticks: unknown[]) => { const day = i + 1; const last = ticks.length; return day === 1 || day % 5 === 0 || (day === last && last - Math.floor(last / 5) * 5 >= 3) ? String(day) : ''; } } },
        },
      },
    }));
  }
  if (t.trend) {
    live.push(new Chart(t.trend, {
      type: 'bar',
      data: { labels: d.trend.labels, datasets: [
        { label: 'Thu', data: d.trend.thu, backgroundColor: css('--thu'), borderRadius: 3 },
        { label: 'Chi', data: d.trend.chi, backgroundColor: css('--chi'), borderRadius: 3 },
      ] },
      options: { plugins: { legend: { position: 'bottom' }, tooltip }, scales: { y: { beginAtZero: true, ticks: yTicks } } },
    }));
  }
}

export function destroyCharts(): void {
  live.forEach((c) => c.destroy());
  live = [];
}
