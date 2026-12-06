import './style.css';
import { db, seedCategories } from './db';
import { formatDateVN, shiftMonth, todayLocal } from './dates';
import { formatVND, parseVND } from './money';
import { addTransaction, deleteTransaction, listByMonth, summarize, updateTransaction } from './repo';
import { budgetStatuses, newAlerts, removeBudget, setBudget, type BudgetStatus } from './budget';
import { byCategory, byDay, compareChi, totalsByMonth, type CategoryShare, type MonthTotal } from './report';
import { PALETTE } from './palette';
import type { Category, Kind, Transaction } from './types';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const state = {
  tab: 'nhap' as 'nhap' | 'lichsu' | 'nganSach' | 'baoCao',
  warn: '',
  kind: 'chi' as Kind,
  categoryId: 0,
  month: todayLocal().slice(0, 7),
  editing: null as Transaction | null,
  cats: [] as Category[],
  toast: '',
  error: '',
};
const app = document.querySelector<HTMLDivElement>('#app')!;
const catName = (id: number) => state.cats.find((c) => c.id === id)?.name ?? '(đã xóa)';

async function loadCats() {
  state.cats = (await db.categories.orderBy('order').toArray()).filter((c) => !c.hidden);
}
function pickDefaultCategory() {
  const first = state.cats.find((c) => c.kind === state.kind);
  state.categoryId = first?.id ?? 0;
}

function formHtml(): string {
  const e = state.editing;
  const cats = state.cats.filter((c) => c.kind === state.kind);
  return `
  <form id="f" class="card" autocomplete="off">
    <div class="seg">
      <button type="button" data-kind="chi" class="${state.kind === 'chi' ? 'on chi' : ''}">Chi</button>
      <button type="button" data-kind="thu" class="${state.kind === 'thu' ? 'on thu' : ''}">Thu</button>
    </div>
    <label>Số tiền (₫)
      <input id="amount" inputmode="numeric" placeholder="0" value="${e ? esc(formatVND(e.amount).replace(' ₫', '')) : ''}" ${e ? '' : 'autofocus'}>
    </label>
    <div class="chips" role="radiogroup" aria-label="Danh mục">
      ${cats.map((c) => `<button type="button" role="radio" aria-checked="${c.id === state.categoryId}" data-cat="${c.id}" class="${c.id === state.categoryId ? 'on' : ''}">${esc(c.name)}</button>`).join('')}
    </div>
    <label>Ghi chú <input id="note" maxlength="100" value="${e ? esc(e.note) : ''}"></label>
    <label>Ngày <input id="date" type="date" value="${e ? e.date : todayLocal()}" required></label>
    <p class="err" role="alert">${esc(state.error)}</p>
    <div class="row">
      <button class="primary" type="submit">${e ? 'Cập nhật' : 'Lưu'}</button>
      ${e ? '<button type="button" id="cancel">Hủy</button><button type="button" id="del" class="danger">Xóa</button>' : ''}
    </div>
  </form>`;
}

const monthNavHtml = () => `
  <div class="monthnav">
    <button id="prev" aria-label="Tháng trước">‹</button>
    <strong>Tháng ${state.month.slice(5)}/${state.month.slice(0, 4)}</strong>
    <button id="next" aria-label="Tháng sau">›</button>
  </div>`;

let budgets: BudgetStatus[] = [];
const budgetLabel = (id: number) => (id === 0 ? 'Tổng chi' : catName(id));

function budgetHtml(): string {
  const chiCats = state.cats.filter((c) => c.kind === 'chi');
  const rows = budgets.map((b) => {
    const pct = Math.min(100, Math.floor((b.spent * 100) / b.limit));
    const note = b.level === 'over' ? `Vượt ${formatVND(b.spent - b.limit)}` : `Còn ${formatVND(b.limit - b.spent)}`;
    return `<div class="card bud ${b.level}">
      <div class="row2"><b>${esc(budgetLabel(b.categoryId))}</b>
        <button class="link" data-delbud="${b.categoryId}" aria-label="Xóa ngân sách ${esc(budgetLabel(b.categoryId))}">Xóa</button></div>
      <div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
      <div class="row2"><small>${formatVND(b.spent)} / ${formatVND(b.limit)}</small><small class="lv">${note}</small></div>
    </div>`;
  }).join('');
  return `${monthNavHtml()}
  ${rows || '<p class="muted">Chưa đặt ngân sách nào. Hạn mức áp dụng cho mọi tháng.</p>'}
  <form id="bf" class="card" autocomplete="off">
    <label>Áp dụng cho
      <select id="bcat"><option value="0">Tổng chi tháng</option>
        ${chiCats.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
    </label>
    <label>Hạn mức mỗi tháng (₫) <input id="blimit" inputmode="numeric" placeholder="0"></label>
    <p class="err" role="alert">${esc(state.error)}</p>
    <div class="row"><button class="primary" type="submit">Lưu ngân sách</button></div>
  </form>`;
}

function listHtml(list: Transaction[]): string {
  const s = summarize(list);
  let html = `${monthNavHtml()}
  <div class="sum card">
    <div><span>Thu</span><b class="thu">${formatVND(s.thu)}</b></div>
    <div><span>Chi</span><b class="chi">${formatVND(s.chi)}</b></div>
    <div><span>Còn lại</span><b>${formatVND(s.conLai)}</b></div>
  </div>`;
  if (!list.length) return html + '<p class="muted">Chưa có giao dịch trong tháng này.</p>';
  let day = '';
  for (const t of list) {
    if (t.date !== day) { day = t.date; html += `<h3>${formatDateVN(day)}</h3>`; }
    html += `<button class="tx" data-id="${t.id}">
      <span><b>${esc(catName(t.categoryId))}</b>${t.note ? `<small>${esc(t.note)}</small>` : ''}</span>
      <span class="${t.kind}">${t.kind === 'thu' ? '+' : '-'}${formatVND(t.amount)}</span></button>`;
  }
  return html;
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
  if (c.pct === null) return '<p class="muted cmp">Tháng trước không có khoản chi để so sánh.</p>';
  const dir = c.diff === 0 ? 'bằng' : c.diff > 0 ? 'tăng' : 'giảm';
  return `<p class="muted cmp">Chi so với tháng trước: <b class="${c.diff > 0 ? 'chi' : c.diff < 0 ? 'thu' : ''}">${dir} ${Math.abs(c.pct)}% (${c.diff > 0 ? '+' : ''}${formatVND(c.diff)})</b></p>`;
}

function reportHtml(r: Report): string {
  const s = summarize(r.list);
  const legend = r.shares.map((x, i) => `<li><i style="background:${PALETTE[i % PALETTE.length]}"></i><span>${esc(catName(x.categoryId))}</span><b>${formatVND(x.amount)}</b><small>${x.pct}%</small></li>`).join('');
  return `${monthNavHtml()}
  <div class="sum card">
    <div><span>Thu</span><b class="thu">${formatVND(s.thu)}</b></div>
    <div><span>Chi</span><b class="chi">${formatVND(s.chi)}</b></div>
    <div><span>Còn lại</span><b>${formatVND(s.conLai)}</b></div>
  </div>
  ${compareHtml(s.chi, r.prevChi)}
  ${r.shares.length ? `
  <h3>Chi theo danh mục</h3>
  <div class="chart pie"><canvas id="c-pie" role="img" aria-label="Biểu đồ tròn chi theo danh mục"></canvas></div>
  <ul class="legend">${legend}</ul>
  <h3>Chi theo ngày</h3>
  <div class="chart"><canvas id="c-day" role="img" aria-label="Biểu đồ cột chi theo ngày trong tháng"></canvas></div>` : '<p class="muted">Chưa có khoản chi trong tháng này.</p>'}
  <h3>6 tháng gần nhất</h3>
  <div class="chart"><canvas id="c-trend" role="img" aria-label="Biểu đồ cột thu và chi 6 tháng gần nhất"></canvas></div>`;
}

async function drawReport(r: Report) {
  const { drawCharts } = await import('./charts');
  const q = (id: string) => app.querySelector<HTMLCanvasElement>(id);
  drawCharts(
    { pie: q('#c-pie'), day: q('#c-day'), trend: q('#c-trend') },
    {
      pie: { labels: r.shares.map((x) => catName(x.categoryId)), values: r.shares.map((x) => x.amount) },
      day: r.days,
      trend: { labels: r.trend.map((x) => `${x.ym.slice(5)}/${x.ym.slice(2, 4)}`), thu: r.trend.map((x) => x.thu), chi: r.trend.map((x) => x.chi) },
    },
  );
}

async function render() {
  const list = state.tab === 'lichsu' ? await listByMonth(db, state.month) : [];
  if (state.tab === 'nganSach') budgets = await budgetStatuses(db, state.month);
  report = state.tab === 'baoCao' ? await loadReport() : null;
  const body = state.tab === 'nhap' ? formHtml() : state.tab === 'lichsu' ? listHtml(list)
    : state.tab === 'nganSach' ? budgetHtml() : reportHtml(report!);
  app.innerHTML = `
  <main class="shell">
    <nav class="tabs">
      <button data-tab="nhap" class="${state.tab === 'nhap' ? 'on' : ''}">${state.editing ? 'Sửa' : 'Nhập'}</button>
      <button data-tab="lichsu" class="${state.tab === 'lichsu' ? 'on' : ''}">Lịch sử</button>
      <button data-tab="nganSach" class="${state.tab === 'nganSach' ? 'on' : ''}">Ngân sách</button>
      <button data-tab="baoCao" class="${state.tab === 'baoCao' ? 'on' : ''}">Báo cáo</button>
    </nav>
    ${state.toast ? `<p class="toast" role="status">${esc(state.toast)}</p>` : ''}
    ${state.warn ? `<p class="toast warn" role="alert">${esc(state.warn)}</p>` : ''}
    ${body}
  </main>`;
  state.toast = '';
  state.warn = '';
  bind();
  if (report) await drawReport(report);
}

function bind() {
  app.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) =>
    b.addEventListener('click', () => { state.tab = b.dataset.tab as typeof state.tab; state.editing = null; state.error = ''; render(); }));
  app.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach((b) =>
    b.addEventListener('click', () => { state.kind = b.dataset.kind as Kind; pickDefaultCategory(); keepDraft(); }));
  app.querySelectorAll<HTMLButtonElement>('[data-cat]').forEach((b) =>
    b.addEventListener('click', () => { state.categoryId = Number(b.dataset.cat); keepDraft(); }));
  app.querySelector('#prev')?.addEventListener('click', () => { state.month = shiftMonth(state.month, -1); render(); });
  app.querySelector('#next')?.addEventListener('click', () => { state.month = shiftMonth(state.month, 1); render(); });
  app.querySelectorAll<HTMLButtonElement>('[data-id]').forEach((b) =>
    b.addEventListener('click', async () => {
      const t = await db.transactions.get(Number(b.dataset.id));
      if (!t) return;
      state.editing = t; state.kind = t.kind; state.categoryId = t.categoryId; state.tab = 'nhap'; render();
    }));
  app.querySelectorAll<HTMLInputElement>('#amount, #blimit').forEach((amount) =>
    amount.addEventListener('input', () => {
      const n = parseVND(amount.value);
      amount.value = n === null ? amount.value.replace(/[^\d]/g, '') : formatVND(n).replace(' ₫', '');
    }));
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
  app.querySelector('#cancel')?.addEventListener('click', () => { state.editing = null; state.tab = 'lichsu'; render(); });
  app.querySelector('#del')?.addEventListener('click', async () => {
    if (!state.editing || !confirm('Xóa giao dịch này?')) return;
    await deleteTransaction(db, state.editing.id!);
    state.editing = null; state.tab = 'lichsu'; state.toast = 'Đã xóa'; render();
  });
  app.querySelector<HTMLFormElement>('#f')?.addEventListener('submit', onSubmit);
}

/** Đổi loại/danh mục mà không mất những gì đang gõ. */
function keepDraft() {
  const keep = { amount: val('#amount'), note: val('#note'), date: val('#date') };
  render().then(() => {
    set('#amount', keep.amount); set('#note', keep.note); if (keep.date) set('#date', keep.date);
  });
}
const val = (sel: string) => app.querySelector<HTMLInputElement>(sel)?.value ?? '';
const set = (sel: string, v: string) => { const el = app.querySelector<HTMLInputElement>(sel); if (el) el.value = v; };

async function onSubmit(ev: Event) {
  ev.preventDefault();
  const amount = parseVND(val('#amount'));
  const draft = { note: val('#note'), date: val('#date') };
  const restore = () => { set('#note', draft.note); if (draft.date) set('#date', draft.date); };
  if (amount === null) { state.error = 'Nhập số tiền lớn hơn 0'; return render().then(restore); }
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
  await seedCategories(db);
  await loadCats();
  pickDefaultCategory();
  await render();
})();
