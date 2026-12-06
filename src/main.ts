import '@fontsource/be-vietnam-pro/latin-400.css';
import '@fontsource/be-vietnam-pro/vietnamese-400.css';
import '@fontsource/be-vietnam-pro/latin-600.css';
import '@fontsource/be-vietnam-pro/vietnamese-600.css';
import '@fontsource/be-vietnam-pro/latin-800.css';
import '@fontsource/be-vietnam-pro/vietnamese-800.css';
import './style.css';
import { db, seedCategories } from './db';
import { shiftMonth, todayLocal, weekdayVN } from './dates';
import { evalAmount, formatCompact, formatExpr, formatVND, hasOperator, parseVND } from './money';
import { addTransaction, deleteTransaction, listByMonth, summarize, updateTransaction } from './repo';
import { budgetStatuses, newAlerts, removeBudget, setBudget, type BudgetStatus } from './budget';
import { byCategory, byDay, byDayThu, calendarCells, compareChi, dayStats, perDayAllowance, totalsByMonth, type CategoryShare, type MonthTotal } from './report';
import { catColor } from './palette';
import { addCategory, renameCategory, setHidden } from './categories';
import { exportData, importData, lastBackupAt, parseBackup } from './backup';
import type { Category, Kind, Transaction } from './types';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

type Tab = 'nhap' | 'lichsu' | 'nganSach' | 'baoCao' | 'caiDat';
const state = {
  tab: 'nhap' as Tab,
  warn: '',
  kind: 'chi' as Kind,
  categoryId: 0,
  month: todayLocal().slice(0, 7),
  editing: null as Transaction | null,
  cats: [] as Category[],
  /** Gồm cả danh mục đã ẩn: giao dịch cũ vẫn cần tên để hiển thị. */
  allCats: [] as Category[],
  toast: '',
  error: '',
  /** Tab Lịch sử: danh sách hoặc lịch tháng. */
  logView: 'list' as 'list' | 'cal',
  selDay: null as string | null,
  /** Ngày điền sẵn khi bấm "Thêm giao dịch ngày này" ở lịch. */
  draftDate: null as string | null,
};
const app = document.querySelector<HTMLDivElement>('#app')!;
const catName = (id: number) => state.allCats.find((c) => c.id === id)?.name ?? '(đã xóa)';

async function loadCats() {
  state.allCats = await db.categories.orderBy('order').toArray();
  state.cats = state.allCats.filter((c) => !c.hidden);
}
function pickDefaultCategory() {
  const first = state.cats.find((c) => c.kind === state.kind);
  state.categoryId = first?.id ?? 0;
}

const ICONS: Record<Tab, string> = {
  nhap: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  lichsu: '<path d="M5 7h14M5 12h14M5 17h9"/>',
  nganSach: '<path d="M4.5 17a8 8 0 1 1 15 0"/><path d="M12 13l3.5-4"/>',
  baoCao: '<path d="M6 20v-9M12 20V5M18 20v-6"/>',
  caiDat: '<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
};

function barHtml(): string {
  const tabs: [Tab, string][] = [
    ['nhap', state.editing ? 'Sửa' : 'Nhập'], ['lichsu', 'Lịch sử'], ['nganSach', 'Ngân sách'], ['baoCao', 'Báo cáo'], ['caiDat', 'Cài đặt'],
  ];
  return `<nav class="bar" aria-label="Chức năng"><div>${tabs.map(([t, label]) =>
    `<button data-tab="${t}" class="${state.tab === t ? 'on' : ''}" ${state.tab === t ? 'aria-current="page"' : ''}>
      <span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[t]}</svg></span>${label}</button>`).join('')}</div></nav>`;
}

function formHtml(): string {
  const e = state.editing;
  const cats = state.cats.filter((c) => c.kind === state.kind);
  return `
  <form id="f" autocomplete="off">
    <section class="hero" data-mode="${state.kind}">
      <div class="seg">
        <button type="button" data-kind="chi" class="${state.kind === 'chi' ? 'on chi' : ''}">Chi</button>
        <button type="button" data-kind="thu" class="${state.kind === 'thu' ? 'on thu' : ''}">Thu</button>
      </div>
      <label class="amt" id="amtwrap"><span class="sr">Số tiền, có thể gõ phép tính như 45.000 + 30.000</span>
        <input id="amount" inputmode="numeric" placeholder="0" value="${e ? esc(formatVND(e.amount).replace(' ₫', '')) : ''}" ${e ? '' : 'autofocus'}>
        <span class="cur">₫</span></label>
      <p class="calc" id="calc" aria-live="polite"></p>
      <div class="ops" role="group" aria-label="Phép tính">
        <button type="button" data-op="+" aria-label="Cộng">+</button>
        <button type="button" data-op="-" aria-label="Trừ">−</button>
        <button type="button" data-op="×" aria-label="Nhân">×</button>
        <button type="button" data-op="÷" aria-label="Chia">÷</button>
        <button type="button" data-op="=" aria-label="Tính kết quả">=</button>
      </div>
    </section>
    <div class="chips" role="radiogroup" aria-label="Danh mục">
      ${cats.map((c) => `<button type="button" role="radio" aria-checked="${c.id === state.categoryId}" data-cat="${c.id}" style="--c:${catColor(c.id!)}" class="${c.id === state.categoryId ? 'on' : ''}"><i></i>${esc(c.name)}</button>`).join('')}
    </div>
    <div class="group">
      <label class="field"><span>Ghi chú</span><input id="note" maxlength="100" placeholder="Không bắt buộc" value="${e ? esc(e.note) : ''}"></label>
      <label class="field"><span>Ngày</span><input id="date" type="date" value="${e ? e.date : state.draftDate ?? todayLocal()}" required></label>
    </div>
    <p class="err" role="alert">${esc(state.error)}</p>
    <div class="row">
      <button class="primary" type="submit">${e ? 'Cập nhật' : 'Lưu'}</button>
      ${e ? '<button type="button" id="cancel" class="ghost">Hủy</button><button type="button" id="del" class="ghost danger">Xóa</button>' : ''}
    </div>
  </form>`;
}

const monthNavHtml = () => `
  <div class="monthnav">
    <button id="prev" aria-label="Tháng trước">‹</button>
    <strong>Tháng ${state.month.slice(5)}, ${state.month.slice(0, 4)}</strong>
    <button id="next" aria-label="Tháng sau">›</button>
  </div>`;

function overviewHtml(list: Transaction[]): string {
  const s = summarize(list);
  return `<div class="balance"><small>Còn lại trong tháng</small><div class="big ${s.conLai < 0 ? 'chi' : ''}">${formatVND(s.conLai)}</div></div>
  <div class="split">
    <div class="thu"><small>Thu</small><b>${formatVND(s.thu)}</b></div>
    <div class="chi"><small>Chi</small><b>${formatVND(s.chi)}</b></div>
  </div>`;
}

let budgets: BudgetStatus[] = [];
const budgetLabel = (id: number) => (id === 0 ? 'Tổng chi' : catName(id));

function budgetHtml(): string {
  const chiCats = state.cats.filter((c) => c.kind === 'chi');
  const rows = budgets.map((b) => {
    const pct = Math.min(100, Math.floor((b.spent * 100) / b.limit));
    const note = b.spent === b.limit ? 'Đã dùng hết' : b.level === 'over' ? `Vượt ${formatVND(b.spent - b.limit)}` : `Còn ${formatVND(b.limit - b.spent)}`;
    return `<div class="bud ${b.level}">
      <div class="top"><b>${esc(budgetLabel(b.categoryId))}</b>
        <button class="link danger" data-delbud="${b.categoryId}" aria-label="Xóa ngân sách ${esc(budgetLabel(b.categoryId))}">Xóa</button></div>
      <div class="bar-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
      <div class="meta"><span>${formatVND(b.spent)} / ${formatVND(b.limit)}</span><span class="lv">${note}</span></div>
    </div>`;
  }).join('');
  return `${monthNavHtml()}
  ${rows ? `<div class="group">${rows}</div>` : '<p class="empty">Chưa có ngân sách nào.<br>Hạn mức bạn đặt sẽ áp dụng cho mọi tháng.</p>'}
  <h2>Đặt ngân sách</h2>
  <form id="bf" autocomplete="off">
    <div class="group">
      <label class="field"><span>Áp dụng</span>
        <select id="bcat"><option value="0">Tổng chi tháng</option>
          ${chiCats.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
      <label class="field"><span>Hạn mức</span><input id="blimit" inputmode="numeric" placeholder="Số tiền mỗi tháng"></label>
    </div>
    <p class="err" role="alert">${esc(state.error)}</p>
    <div class="row"><button class="primary" type="submit">Lưu ngân sách</button></div>
  </form>`;
}

const txRowHtml = (t: Transaction): string => {
  const name = catName(t.categoryId);
  return `<button class="tx" data-id="${t.id}">
      <span class="dot" style="--c:${catColor(t.categoryId)}" aria-hidden="true">${esc([...name][0]?.toUpperCase() ?? '?')}</span>
      <span class="what"><b>${esc(name)}</b>${t.note ? `<small>${esc(t.note)}</small>` : ''}</span>
      <span class="sum ${t.kind}">${t.kind === 'thu' ? '+' : '-'}${formatVND(t.amount)}</span></button>`;
};

const dayTitle = (date: string) => `${weekdayVN(date)}, ${date.slice(8)}/${date.slice(5, 7)}`;
/** Dùng trong thuộc tính aria-label: không để ký hiệu ₫ lọt vào vì render() thay nó bằng thẻ HTML. */
const dong = (n: number) => formatVND(n).replace(' ₫', ' đồng');

const viewToggleHtml = () => `
  <div class="seg views" role="group" aria-label="Kiểu xem">
    <button type="button" data-view="list" class="${state.logView === 'list' ? 'on' : ''}">Danh sách</button>
    <button type="button" data-view="cal" class="${state.logView === 'cal' ? 'on' : ''}">Lịch</button>
  </div>`;

let totalBudgetLimit: number | undefined;

function selectedDay(): string | null {
  if (state.selDay?.startsWith(state.month)) return state.selDay;
  const today = todayLocal();
  return today.startsWith(state.month) ? today : null;
}

function calendarHtml(list: Transaction[]): string {
  const chi = byDay(list, state.month);
  const thu = byDayThu(list, state.month);
  const max = Math.max(0, ...chi);
  const today = todayLocal();
  const sel = selectedDay();
  const total = chi.reduce((a, b) => a + b, 0);
  const st = dayStats(chi, state.month, today);
  const allow = perDayAllowance(totalBudgetLimit, total, state.month, today);

  const rows: string[] = [];
  if (st.avg !== null) rows.push(`<div class="catrow"><span>Chi trung bình mỗi ngày</span><b>${formatVND(st.avg)}</b></div>`);
  if (st.max) rows.push(`<div class="catrow"><span>Ngày chi nhiều nhất</span><b>${String(st.max.day).padStart(2, '0')}/${state.month.slice(5)}, ${formatVND(st.max.amount)}</b></div>`);
  if (allow?.kind === 'ok') rows.push(`<div class="catrow"><span>Có thể chi mỗi ngày<small> trong ${allow.daysLeft} ngày còn lại</small></span><b>${formatVND(allow.perDay)}</b></div>`);
  if (allow?.kind === 'over') rows.push(`<div class="catrow"><span>Ngân sách tổng tháng này</span><b class="chi">${allow.over === 0 ? 'Đã dùng hết' : `Vượt ${formatVND(allow.over)}`}</b></div>`);

  const cells = calendarCells(state.month).map((d) => {
    if (d === null) return '<span class="cell blank"></span>';
    const date = `${state.month}-${String(d).padStart(2, '0')}`;
    const v = chi[d - 1];
    const t = thu[d - 1];
    const heat = v > 0 && max > 0 ? Math.round(10 + 45 * Math.sqrt(v / max)) : 0;
    const label = `Ngày ${d}, ${v ? `chi ${dong(v)}` : 'không chi'}${t ? `, thu ${dong(t)}` : ''}`;
    return `<button type="button" class="cell ${date === sel ? 'sel' : ''} ${date === today ? 'today' : ''}" data-day="${date}" style="--h:${heat}%" aria-label="${label}" aria-pressed="${date === sel}">
      <span class="dn">${d}</span>${v ? `<span class="amc">${formatCompact(v)}</span>` : '<span></span>'}${t ? '<i class="tdot"></i>' : ''}</button>`;
  }).join('');

  let detail = '<p class="empty">Chọn một ngày để xem chi tiết.</p>';
  if (sel) {
    const dayList = list.filter((t) => t.date === sel);
    const dc = dayList.filter((t) => t.kind === 'chi').reduce((a, t) => a + t.amount, 0);
    const dt = dayList.filter((t) => t.kind === 'thu').reduce((a, t) => a + t.amount, 0);
    detail = `<div class="day"><span>${dayTitle(sel)}</span><span>${dt ? `<b class="thu">+${formatVND(dt)}</b> ` : ''}${dc ? `<b>-${formatVND(dc)}</b>` : ''}</span></div>
      ${dayList.length ? `<div class="group">${dayList.map(txRowHtml).join('')}</div>` : '<p class="empty">Không có giao dịch ngày này.</p>'}
      <div class="row"><button type="button" class="ghost" data-add="${sel}" style="flex:1">Thêm giao dịch ngày này</button></div>`;
  }

  return `${rows.length ? `<div class="group mt stats">${rows.join('')}</div>` : ''}
  <div class="dow" aria-hidden="true">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((x) => `<span>${x}</span>`).join('')}</div>
  <div class="cal">${cells}</div>
  <p class="note legend-cal">Màu đậm hơn là ngày chi nhiều hơn. Chấm lục là ngày có khoản thu.</p>
  ${detail}`;
}

function listHtml(list: Transaction[]): string {
  const head = monthNavHtml() + viewToggleHtml() + overviewHtml(list);
  if (state.logView === 'cal') return head + calendarHtml(list);
  if (!list.length) return head + '<p class="empty">Chưa có giao dịch trong tháng này.</p>';
  const chiOf = new Map<string, number>();
  for (const t of list) if (t.kind === 'chi') chiOf.set(t.date, (chiOf.get(t.date) ?? 0) + t.amount);
  let html = head;
  let day = '';
  for (const t of list) {
    if (t.date !== day) {
      if (day) html += '</div>';
      day = t.date;
      const chi = chiOf.get(day);
      html += `<div class="day"><span>${dayTitle(day)}</span>${chi ? `<b>-${formatVND(chi)}</b>` : ''}</div><div class="group">`;
    }
    html += txRowHtml(t);
  }
  return html + '</div>';
}

let lastBackup: number | null = null;

function settingsHtml(): string {
  const section = (kind: Kind, title: string) => `<h2>${title}</h2><div class="group">` + state.allCats.filter((c) => c.kind === kind).map((c) =>
    `<div class="catrow ${c.hidden ? 'hid' : ''}"><span>${esc(c.name)}${c.hidden ? ' <small>(đã ẩn)</small>' : ''}</span>
      <span><button class="link" data-rename="${c.id}">Sửa</button>
      <button class="link" data-hide="${c.id}" data-to="${c.hidden ? 0 : 1}">${c.hidden ? 'Hiện' : 'Ẩn'}</button></span></div>`).join('') + '</div>';
  const when = lastBackup ? new Date(lastBackup).toLocaleString('vi-VN') : 'chưa bao giờ';
  return `
  <h2>Sao lưu dữ liệu</h2>
  <div class="panel">
    <p class="note" style="margin-top:0">Dữ liệu chỉ nằm trên điện thoại này. Xóa dữ liệu trình duyệt hoặc mất máy là mất hết, hãy sao lưu thường xuyên.</p>
    <p class="note">Sao lưu gần nhất: <b>${esc(when)}</b></p>
    <button class="primary" id="export" type="button">Xuất file sao lưu</button>
    <label class="ghost filebtn mt">Khôi phục từ file sao lưu
      <input id="importfile" class="sr" type="file" accept="application/json,.json"></label>
    <p class="note">Khôi phục sẽ thay thế toàn bộ dữ liệu hiện tại.</p>
    <p class="err" role="alert">${esc(state.error)}</p>
  </div>
  <h2>Thêm danh mục</h2>
  <form id="cf" autocomplete="off">
    <div class="group">
      <label class="field"><span>Loại</span><select id="ckind"><option value="chi">Chi</option><option value="thu">Thu</option></select></label>
      <label class="field"><span>Tên</span><input id="cname" maxlength="30" placeholder="Ví dụ: Thú cưng"></label>
    </div>
    <div class="row"><button class="primary" type="submit">Thêm danh mục</button></div>
  </form>
  ${section('chi', 'Danh mục chi')}${section('thu', 'Danh mục thu')}`;
}

interface Report { list: Transaction[]; shares: CategoryShare[]; days: number[]; trend: MonthTotal[]; prevChi: number }
let report: Report | null = null;

async function loadReport(): Promise<Report> {
  const list = await listByMonth(db, state.month);
  const trend = await totalsByMonth(db, state.month, 6);
  return { list, shares: byCategory(list), days: byDay(list, state.month), trend, prevChi: trend[trend.length - 2].chi };
}

function compareHtml(chi: number, prev: number): string {
  if (chi === 0 && prev === 0) return '';
  const c = compareChi(chi, prev);
  if (c.pct === null) return '<p class="cmp">Tháng trước không có khoản chi để so sánh.</p>';
  const dir = c.diff === 0 ? 'bằng' : c.diff > 0 ? 'tăng' : 'giảm';
  return `<p class="cmp">Chi so với tháng trước: <b class="${c.diff > 0 ? 'chi' : c.diff < 0 ? 'thu' : ''}">${dir} ${Math.abs(c.pct)}% (${c.diff > 0 ? '+' : ''}${formatVND(c.diff)})</b></p>`;
}

function reportHtml(r: Report): string {
  const s = summarize(r.list);
  const legend = r.shares.map((x) => `<li><i style="background:${catColor(x.categoryId)}"></i><span>${esc(catName(x.categoryId))}</span><b>${formatVND(x.amount)}</b><small>${x.pct}%</small></li>`).join('');
  return `${monthNavHtml()}${overviewHtml(r.list)}
  ${compareHtml(s.chi, r.prevChi)}
  ${r.shares.length ? `
  <h2>Chi theo danh mục</h2>
  <div class="panel">
    <div class="chart pie"><canvas id="c-pie" role="img" aria-label="Biểu đồ tròn chi theo danh mục"></canvas></div>
    <ul class="legend">${legend}</ul>
  </div>
  <h2>Chi theo ngày</h2>
  <div class="panel"><div class="chart"><canvas id="c-day" role="img" aria-label="Biểu đồ cột chi theo ngày trong tháng"></canvas></div><p class="note" style="margin-bottom:0">Bấm vào một cột để xem các khoản của ngày đó.</p></div>` : '<p class="empty">Chưa có khoản chi trong tháng này.</p>'}
  <h2>6 tháng gần nhất</h2>
  <div class="panel"><div class="chart"><canvas id="c-trend" role="img" aria-label="Biểu đồ cột thu và chi 6 tháng gần nhất"></canvas></div></div>`;
}

async function drawReport(r: Report) {
  const { drawCharts } = await import('./charts');
  const q = (id: string) => app.querySelector<HTMLCanvasElement>(id);
  drawCharts(
    { pie: q('#c-pie'), day: q('#c-day'), trend: q('#c-trend') },
    {
      pie: { labels: r.shares.map((x) => catName(x.categoryId)), values: r.shares.map((x) => x.amount), colors: r.shares.map((x) => catColor(x.categoryId)) },
      day: r.days,
      trend: { labels: r.trend.map((x) => `${x.ym.slice(5)}/${x.ym.slice(2, 4)}`), thu: r.trend.map((x) => x.thu), chi: r.trend.map((x) => x.chi) },
    },
    { onDay: (day) => { state.tab = 'lichsu'; state.logView = 'cal'; state.selDay = `${state.month}-${String(day).padStart(2, '0')}`; window.scrollTo(0, 0); render(); } },
  );
}

async function render() {
  const list = state.tab === 'lichsu' ? await listByMonth(db, state.month) : [];
  if (state.tab === 'lichsu' && state.logView === 'cal') totalBudgetLimit = (await db.budgets.get(0))?.limit;
  if (state.tab === 'nganSach') budgets = await budgetStatuses(db, state.month);
  report = state.tab === 'baoCao' ? await loadReport() : null;
  if (state.tab === 'caiDat') lastBackup = await lastBackupAt(db);
  const body = state.tab === 'nhap' ? formHtml() : state.tab === 'lichsu' ? listHtml(list)
    : state.tab === 'nganSach' ? budgetHtml() : state.tab === 'baoCao' ? reportHtml(report!) : settingsHtml();
  // Ký hiệu ₫ có gạch chân đậm: thu nhỏ để số tiền đọc rõ hơn.
  app.innerHTML = `
  <main class="shell">
    ${state.toast ? `<p class="toast" role="status">${esc(state.toast)}</p>` : ''}
    ${state.warn ? `<p class="toast warn" role="alert">${esc(state.warn)}</p>` : ''}
    ${body}
  </main>${barHtml()}`.replace(/ ₫/g, '<span class="vnd">₫</span>');
  state.toast = '';
  state.warn = '';
  bind();
  if (report) await drawReport(report);
}

function bind() {
  app.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) =>
    b.addEventListener('click', () => { state.tab = b.dataset.tab as Tab; state.editing = null; state.error = ''; state.draftDate = null; window.scrollTo(0, 0); render(); }));
  app.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach((b) =>
    b.addEventListener('click', () => { state.kind = b.dataset.kind as Kind; pickDefaultCategory(); keepDraft(); }));
  app.querySelectorAll<HTMLButtonElement>('[data-cat]').forEach((b) =>
    b.addEventListener('click', () => { state.categoryId = Number(b.dataset.cat); keepDraft(); }));
  app.querySelector('#prev')?.addEventListener('click', () => { state.month = shiftMonth(state.month, -1); state.selDay = null; render(); });
  app.querySelector('#next')?.addEventListener('click', () => { state.month = shiftMonth(state.month, 1); state.selDay = null; render(); });
  app.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
    b.addEventListener('click', () => { state.logView = b.dataset.view as 'list' | 'cal'; render(); }));
  app.querySelectorAll<HTMLButtonElement>('[data-day]').forEach((b) =>
    b.addEventListener('click', () => { state.selDay = b.dataset.day!; render(); }));
  app.querySelector<HTMLButtonElement>('[data-add]')?.addEventListener('click', (ev) => {
    state.draftDate = (ev.currentTarget as HTMLButtonElement).dataset.add!;
    state.editing = null; state.tab = 'nhap'; window.scrollTo(0, 0); render();
  });
  app.querySelectorAll<HTMLButtonElement>('[data-id]').forEach((b) =>
    b.addEventListener('click', async () => {
      const t = await db.transactions.get(Number(b.dataset.id));
      if (!t) return;
      state.editing = t; state.kind = t.kind; state.categoryId = t.categoryId; state.tab = 'nhap'; window.scrollTo(0, 0); render();
    }));
  app.querySelectorAll<HTMLInputElement>('#blimit').forEach((limit) =>
    limit.addEventListener('input', () => {
      const n = parseVND(limit.value);
      limit.value = n === null ? limit.value.replace(/[^\d]/g, '') : formatVND(n).replace(' ₫', '');
    }));
  const amountEl = app.querySelector<HTMLInputElement>('#amount');
  amountEl?.addEventListener('input', () => { amountEl.value = formatExpr(amountEl.value); updateCalc(); });
  app.querySelectorAll<HTMLButtonElement>('[data-op]').forEach((b) => {
    b.addEventListener('mousedown', (e) => e.preventDefault()); // giữ bàn phím đang mở
    b.addEventListener('click', () => {
      if (!amountEl) return;
      const op = b.dataset.op!;
      if (op === '=') {
        const r = evalAmount(amountEl.value);
        if (r !== null) amountEl.value = formatExpr(String(r));
      } else amountEl.value = formatExpr(amountEl.value + op);
      amountEl.focus();
      updateCalc();
    });
  });
  updateCalc();
  const bcat = app.querySelector<HTMLSelectElement>('#bcat');
  bcat?.addEventListener('change', () => {
    const cur = budgets.find((b) => b.categoryId === Number(bcat.value));
    set('#blimit', cur ? formatVND(cur.limit).replace(' ₫', '') : '');
  });
  app.querySelector<HTMLFormElement>('#bf')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const limit = parseVND(val('#blimit'));
    if (limit === null) { state.error = 'Nhập hạn mức lớn hơn 0'; return render(); }
    try { await setBudget(db, Number(val('#bcat')), limit); }
    catch (e) { state.error = (e as Error).message; return render(); }
    state.error = ''; state.toast = 'Đã lưu ngân sách'; render();
  });
  app.querySelectorAll<HTMLButtonElement>('[data-delbud]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (!confirm(`Xóa ngân sách "${budgetLabel(Number(b.dataset.delbud))}"?`)) return;
      await removeBudget(db, Number(b.dataset.delbud)); state.toast = 'Đã xóa ngân sách'; render();
    }));
  app.querySelector('#export')?.addEventListener('click', async () => {
    const blob = new Blob([JSON.stringify(await exportData(db), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `chitieu-${todayLocal()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    state.toast = 'Đã xuất file sao lưu'; render();
  });
  app.querySelector<HTMLInputElement>('#importfile')?.addEventListener('change', async (ev) => {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error('File quá lớn');
      const b = parseBackup(await file.text());
      const cur = await db.transactions.count();
      if (!confirm(`Thay thế toàn bộ dữ liệu hiện tại (${cur} giao dịch) bằng bản sao lưu (${b.transactions.length} giao dịch)? Không thể hoàn tác.`)) { input.value = ''; return; }
      await importData(db, b);
      await loadCats(); state.editing = null; state.error = ''; pickDefaultCategory();
      state.toast = `Đã khôi phục ${b.transactions.length} giao dịch`;
    } catch (e) { state.error = (e as Error).message; }
    render();
  });
  app.querySelector<HTMLFormElement>('#cf')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try { await addCategory(db, val('#cname'), val('#ckind') as Kind); }
    catch (e) { state.error = (e as Error).message; return render(); }
    await loadCats(); state.error = ''; state.toast = 'Đã thêm danh mục'; render();
  });
  app.querySelectorAll<HTMLButtonElement>('[data-rename]').forEach((b) =>
    b.addEventListener('click', async () => {
      const id = Number(b.dataset.rename);
      const name = prompt('Tên mới cho danh mục', catName(id));
      if (name === null) return;
      try { await renameCategory(db, id, name); } catch (e) { state.error = (e as Error).message; return render(); }
      await loadCats(); state.error = ''; render();
    }));
  app.querySelectorAll<HTMLButtonElement>('[data-hide]').forEach((b) =>
    b.addEventListener('click', async () => {
      await setHidden(db, Number(b.dataset.hide), b.dataset.to === '1');
      await loadCats();
      if (!state.cats.some((c) => c.id === state.categoryId)) pickDefaultCategory();
      render();
    }));
  app.querySelector('#cancel')?.addEventListener('click', () => { state.editing = null; state.tab = 'lichsu'; render(); });
  app.querySelector('#del')?.addEventListener('click', async () => {
    if (!state.editing || !confirm('Xóa giao dịch này?')) return;
    await deleteTransaction(db, state.editing.id!);
    state.editing = null; state.tab = 'lichsu'; state.toast = 'Đã xóa giao dịch'; render();
  });
  app.querySelector<HTMLFormElement>('#f')?.addEventListener('submit', onSubmit);
}

/** Đổi loại/danh mục mà không mất những gì đang gõ. */
function keepDraft() {
  const keep = { amount: val('#amount'), note: val('#note'), date: val('#date') };
  render().then(() => {
    set('#amount', keep.amount); set('#note', keep.note); if (keep.date) set('#date', keep.date);
    updateCalc();
  });
}

/** Hiện kết quả ngay khi ô số tiền đang chứa phép tính. */
function updateCalc() {
  const el = app.querySelector<HTMLInputElement>('#amount');
  const calc = app.querySelector<HTMLElement>('#calc');
  if (!el || !calc) return;
  const isExpr = hasOperator(el.value);
  // Phép tính dài thì thu nhỏ chữ cho vừa một dòng (cỡ 30, tối thiểu 14).
  el.style.fontSize = isExpr ? `${Math.max(14, Math.min(30, Math.floor(290 / (el.value.length * 0.66))))}px` : '';
  const r = isExpr ? evalAmount(el.value) : null;
  calc.textContent = r === null ? '' : `= ${formatVND(r)}`;
}
const val = (sel: string) => app.querySelector<HTMLInputElement>(sel)?.value ?? '';
const set = (sel: string, v: string) => { const el = app.querySelector<HTMLInputElement>(sel); if (el) el.value = v; };

async function onSubmit(ev: Event) {
  ev.preventDefault();
  const typed = val('#amount');
  const amount = evalAmount(typed);
  const draft = { amount: typed, note: val('#note'), date: val('#date') };
  const restore = () => { set('#amount', draft.amount); set('#note', draft.note); if (draft.date) set('#date', draft.date); updateCalc(); };
  if (amount === null) {
    state.error = hasOperator(typed) ? 'Phép tính chưa hoàn chỉnh hoặc kết quả không lớn hơn 0' : 'Nhập số tiền lớn hơn 0';
    return render().then(restore);
  }
  const input = { kind: state.kind, amount, categoryId: state.categoryId, note: draft.note, date: draft.date };
  const ym = input.date.slice(0, 7);
  let before: BudgetStatus[] = [];
  try {
    if (input.kind === 'chi') before = await budgetStatuses(db, ym);
    if (state.editing) await updateTransaction(db, state.editing.id!, input);
    else await addTransaction(db, input);
  } catch (e) {
    state.error = (e as Error).message; return render().then(restore);
  }
  if (input.kind === 'chi') state.warn = newAlerts(before, await budgetStatuses(db, ym), budgetLabel).join(' · ');
  const wasEdit = !!state.editing;
  state.error = ''; state.editing = null;
  state.toast = wasEdit ? 'Đã cập nhật' : `Đã lưu ${formatVND(amount)}`;
  if (wasEdit) { state.tab = 'lichsu'; state.month = input.date.slice(0, 7); }
  render();
}

(async () => {
  // Xin trình duyệt không tự xóa dữ liệu khi thiếu bộ nhớ; có thể bị từ chối, không sao.
  navigator.storage?.persist?.().catch(() => {});
  await seedCategories(db);
  await loadCats();
  pickDefaultCategory();
  await render();
})();
