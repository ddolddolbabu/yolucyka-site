import { supabase, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase.js';
import { listProducts, myOrders, myEntitlements, createOrder, requestDownload, adminManageOrders } from './api.js';

const $ = (id) => document.getElementById(id);
const grid = document.querySelector('#files .grid');
const toastEl = $('toast');
let toastTimer;
let products = [];
let currentUser = null;

function toast(message, ms = 5000) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('on'), ms);
}
function won(value) {
  return new Intl.NumberFormat('ko-KR').format(Number(value) || 0) + '원';
}
function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function iconFor(name) {
  const wrap = make('div', 'ic');
  const circle = document.createElement('i');
  circle.style.background = '#6D5BFF';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 200 200');
  svg.style.stroke = '#6D5BFF';
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M42 24H158V176H42Z M65 62H135 M65 92H135 M65 122H115 M65 150H125');
  svg.append(path);
  wrap.append(circle, svg);
  return wrap;
}
function renderProducts() {
  if (!grid) return;
  grid.replaceChildren();
  if (!products.length) {
    const empty = make('p', 'product-empty', '현재 판매 중인 자료가 없습니다.');
    empty.style.gridColumn = '1 / -1';
    grid.append(empty);
    return;
  }
  for (const product of products) {
    const card = make('article', 'card reveal');
    const info = make('div', 'ct');
    info.append(
      make('h3', '', product.name),
      make('p', '', product.description || 'PDF 학습 자료'),
      make('p', 'product-price', won(product.price))
    );
    const button = make('button', 'dl', currentUser ? '구매 신청' : '로그인 후 신청');
    button.type = 'button';
    button.addEventListener('click', () => openOrderDialog(product));
    info.append(button);
    card.append(info, iconFor(product.name));
    grid.append(card);
    requestAnimationFrame(() => card.classList.add('show'));
  }
}
function ensureStyles() {
  if ($('product-ui-styles')) return;
  const style = make('style');
  style.id = 'product-ui-styles';
  style.textContent = `
    .product-price{font-weight:800;color:#171717!important;margin-top:-12px!important}\n    .card.reveal.show{opacity:1;transform:none}
    .product-empty{padding:30px;text-align:center;color:#666}
    .order-dialog{border:0;border-radius:22px;padding:0;width:min(92vw,460px);box-shadow:0 24px 80px #0004}
    .order-dialog::backdrop{background:#10101899;backdrop-filter:blur(4px)}
    .order-inner{padding:28px;font-family:"Noto Sans KR",sans-serif}
    .order-inner h3{margin:0 0 8px;font-size:22px}
    .order-inner p{color:#666;line-height:1.6}
    .order-inner label{display:block;font-size:14px;font-weight:700;margin:18px 0 7px}
    .order-inner input{box-sizing:border-box;width:100%;padding:13px 14px;border:1px solid #ddd;border-radius:10px;font:inherit}
    .order-actions{display:flex;gap:10px;margin-top:22px}
    .order-actions button{flex:1;border:0;border-radius:10px;padding:13px;font:600 15px "Noto Sans KR",sans-serif;cursor:pointer}
    .order-cancel{background:#eee}.order-submit{background:#111;color:white}
    .order-submit:disabled{opacity:.5;cursor:wait}
    .my-orders{width:min(100%,900px);margin:34px auto 0;padding:22px;background:#ffffffd9;border:1px solid #eee;border-radius:20px;box-sizing:border-box}
    .my-orders h3{margin:0 0 14px;font-size:20px}
    .order-row{display:flex;justify-content:space-between;gap:12px;padding:12px 0;border-top:1px solid #eee;font-size:14px}
    .order-state{font-weight:700;white-space:nowrap}
    .order-download{border:0;background:#111;color:#fff;border-radius:8px;padding:7px 12px;cursor:pointer;margin-left:8px}
    .admin-orders{margin-top:22px;border-top:1px solid #ddd;padding-top:18px}
    .admin-row{padding:12px 0;border-bottom:1px solid #eee;font-size:14px}
    .admin-row button{margin:8px 8px 0 0;border:0;border-radius:8px;padding:8px 12px;cursor:pointer}
    .admin-upload{margin:14px 0 20px;padding:16px;border:1px dashed #bbb;border-radius:12px;display:grid;gap:10px}
    .admin-upload p{margin:0}.admin-upload-note{font-size:13px;color:#666}
    .admin-upload input{max-width:100%;font:inherit}
    .admin-upload button{justify-self:start;border:0;border-radius:9px;padding:10px 14px;background:#171717;color:white;cursor:pointer}
    .admin-upload button:disabled{opacity:.5;cursor:wait}
    .admin-upload-result{font-size:13px;overflow-wrap:anywhere;color:#444}
    .admin-upload-result p{margin:4px 0}
    @media(max-width:600px){.order-row{align-items:flex-start;flex-direction:column}.my-orders{padding:16px}}
  `;
  document.head.append(style);
}
let dialog;
function ensureDialog() {
  if (dialog) return dialog;
  dialog = make('dialog', 'order-dialog');
  document.body.append(dialog);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  return dialog;
}
function openOrderDialog(product) {
  if (!currentUser) {
    toast('먼저 Google 로그인을 해주세요.');
    return;
  }
  const d = ensureDialog();
  d.replaceChildren();
  const inner = make('div', 'order-inner');
  inner.append(make('h3', '', '구매 신청'));
  inner.append(make('p', '', product.name + ' · ' + won(product.price)));
  inner.append(make('p', '', '실제 입금자명을 입력해 주세요. 신청 후 안내된 계좌로 입금하고, 입금 확인이 끝나면 다운로드할 수 있습니다. 계좌 안내가 없다면 입금 전에 관리자에게 문의해 주세요.'));
  const form = document.createElement('form');
  const label = make('label', '', '입금자명');
  const input = document.createElement('input');
  input.name = 'payer_name';
  input.autocomplete = 'name';
  input.maxLength = 40;
  input.required = true;
  input.placeholder = '실제 입금자명';
  label.append(input);
  const actions = make('div', 'order-actions');
  const cancel = make('button', 'order-cancel', '취소');
  cancel.type = 'button';
  cancel.addEventListener('click', () => d.close());
  const submit = make('button', 'order-submit', '신청하기');
  submit.type = 'submit';
  actions.append(cancel, submit);
  form.append(label, actions);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const payerName = input.value.trim();
    if (payerName.length < 2) return toast('입금자명을 두 글자 이상 입력해 주세요.');
    submit.disabled = true;
    submit.textContent = '신청 중…';
    const { error } = await createOrder(product.id, payerName);
    submit.disabled = false;
    submit.textContent = '신청하기';
    if (error) {
      console.error('[order]', error);
      toast(error.message?.includes('pending') ? '이미 처리 중인 신청이 있습니다.' : '주문 신청에 실패했습니다. 잠시 후 다시 시도해 주세요.');
      return;
    }
    d.close();
    toast('신청이 접수되었습니다. 입금 확인 후 다운로드할 수 있습니다.');
    await renderOrders();
  });
  inner.append(form);
  d.append(inner);
  d.showModal();
}
const statusText = { pending: '입금 확인 대기', approved: '승인 완료', rejected: '반려됨' };
async function renderOrders() {
  let panel = $('my-orders');
  if (!panel) {
    panel = make('section', 'my-orders');
    panel.id = 'my-orders';
    grid?.parentElement?.append(panel);
  }
  panel.replaceChildren();
  if (!currentUser) return;
  panel.append(make('h3', '', '내 신청 내역'));
  const [{ data, error }, { data: entitlements, error: entitlementError }] = await Promise.all([myOrders(), myEntitlements()]);
  if (error || entitlementError) {
    console.error('[orders]', error);
    panel.append(make('p', '', '신청 내역을 불러오지 못했습니다.'));
    return;
  }
  const names = new Map(products.map(p => [p.id, p.name]));
  const entitlementByProduct = new Map((entitlements || []).map(item => [item.product_id, item]));
  if (!data?.length) {
    panel.append(make('p', '', '아직 신청한 자료가 없습니다.'));
  } else {
    for (const order of data) {
      const row = make('div', 'order-row');
      const left = make('div');
      left.append(make('strong', '', names.get(order.product_id) || '학습 자료'));
      left.append(make('div', '', won(order.amount) + ' · ' + new Date(order.created_at).toLocaleDateString('ko-KR')));
      const right = make('div');
      right.append(make('span', 'order-state', statusText[order.status] || order.status));
      if (order.status === 'approved' && entitlementByProduct.get(order.product_id)?.is_used) {
        right.append(make('span', 'order-state', '다운로드 완료'));
      } else if (order.status === 'approved') {
        const download = make('button', 'order-download', '다운로드');
        download.type = 'button';
        download.addEventListener('click', async () => {
          download.disabled = true;
          try { await requestDownload(order.product_id); toast('다운로드를 시작했습니다.'); }
          catch (err) { toast(err.message || '다운로드에 실패했습니다.'); }
          finally { download.disabled = false; }
          await renderOrders();
        });
        right.append(download);
      }
      row.append(left, right);
      panel.append(row);
    }
  }
  await renderAdminOrders(panel);
}

function renderAdminUpload(section) {
  const wrap = make('div', 'admin-upload');
  wrap.append(make('p', '', 'PDF 파일 및 상품 등록'));
  const note = make('p', 'admin-upload-note', 'PDF를 선택한 뒤 각 자료의 상품명과 가격을 입력하세요. 업로드하면 비공개 저장소에 저장되고 판매 상품으로 함께 등록됩니다. 파일당 최대 50MB입니다.');
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/pdf,.pdf';
  input.multiple = true;
  input.setAttribute('aria-label', '등록할 PDF 파일 선택');
  const details = make('div', 'admin-upload-products');
  const button = make('button', '', 'PDF 업로드 및 상품 등록');
  button.type = 'button';
  const result = make('div', 'admin-upload-result', '');
  input.addEventListener('change', () => {
    details.replaceChildren();
    const files = [...(input.files || [])];
    files.forEach((file, index) => {
      const item = make('div', 'admin-upload-product');
      const heading = make('strong', '', file.name);
      const nameLabel = make('label', '', '상품명');
      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.maxLength = 120;
      nameInput.required = true;
      nameInput.dataset.productName = String(index);
      nameInput.value = file.name.replace(/\\.pdf$/i, '');
      nameLabel.append(nameInput);
      const priceLabel = make('label', '', '가격 (원)');
      const priceInput = document.createElement('input');
      priceInput.type = 'number';
      priceInput.min = '0';
      priceInput.max = '10000000';
      priceInput.step = '1';
      priceInput.required = true;
      priceInput.placeholder = '예: 5000';
      priceInput.dataset.productPrice = String(index);
      priceLabel.append(priceInput);
      const descLabel = make('label', '', '설명 (선택)');
      const descInput = document.createElement('input');
      descInput.type = 'text';
      descInput.maxLength = 500;
      descInput.placeholder = 'PDF 학습 자료';
      descInput.dataset.productDescription = String(index);
      descLabel.append(descInput);
      item.append(heading, nameLabel, priceLabel, descLabel);
      details.append(item);
    });
  });
  button.addEventListener('click', async () => {
    const files = [...(input.files || [])];
    if (!files.length) return toast('먼저 PDF 파일을 선택해 주세요.');
    if (files.length > 20) return toast('한 번에 최대 20개까지 등록할 수 있습니다.');
    if (files.some(file => file.size > 50 * 1024 * 1024 || file.size <= 0)) return toast('파일 하나당 50MB 이하인 PDF만 등록할 수 있습니다.');
    const metadata = files.map((file, index) => {
      const name = details.querySelector('[data-product-name="' + index + '"]')?.value.trim() || '';
      const rawPrice = details.querySelector('[data-product-price="' + index + '"]')?.value ?? '';
      const description = details.querySelector('[data-product-description="' + index + '"]')?.value.trim() || '';
      return { name, price: rawPrice === '' ? NaN : Number(rawPrice), description };
    });
    if (metadata.some(item => !item.name || !Number.isSafeInteger(item.price) || item.price < 0 || item.price > 10000000)) {
      return toast('각 PDF의 상품명과 0원 이상의 정수 가격을 입력해 주세요.');
    }
    button.disabled = true;
    button.textContent = '업로드 및 등록 중…';
    result.replaceChildren(make('p', '', files.length + '개 파일을 업로드하고 상품으로 등록하고 있습니다.'));
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (sessionError || !token) throw new Error('로그인 세션을 확인할 수 없습니다. 다시 로그인해 주세요.');
      const form = new FormData();
      files.forEach(file => form.append('files', file, file.name));
      form.append('products', JSON.stringify(metadata));
      const response = await fetch(SUPABASE_URL + '/functions/v1/admin-upload-pdfs', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, apikey: SUPABASE_PUBLISHABLE_KEY },
        body: form
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || '업로드 및 상품 등록에 실패했습니다.');
      result.replaceChildren(make('p', '', '등록 완료: ' + (payload.products || []).length + '개 상품'));
      for (const product of payload.products || []) {
        result.append(make('p', '', product.name + ' · ' + won(product.price)));
      }
      input.value = '';
      details.replaceChildren();
      toast('PDF 업로드와 상품 등록을 완료했습니다.');
      await loadProducts();
    } catch (error) {
      console.error('[admin upload]', error);
      result.replaceChildren(make('p', '', error.message || '업로드 및 상품 등록에 실패했습니다.'));
      toast(error.message || '업로드 및 상품 등록에 실패했습니다.');
    } finally {
      button.disabled = false;
      button.textContent = 'PDF 업로드 및 상품 등록';
    }
  });
  wrap.append(note, input, details, button, result);
  section.append(wrap);
}
async function renderAdminOrders(panel) {
  const section = make('div', 'admin-orders');
  const heading = make('h3', '', '관리자 주문 관리');
  section.append(heading);
  renderAdminUpload(section);
  const { data, error } = await adminManageOrders({ action: 'list' });
  if (error) {
    // 일반 사용자는 관리자 목록을 볼 수 없음
    return;
  }
  const orders = data?.orders || [];
  if (!orders.length) section.append(make('p', '', '대기 중인 주문이 없습니다.'));
  for (const order of orders) {
    const row = make('div', 'admin-row');
    row.append(make('div', '', order.product_name + ' · ' + won(order.amount)));
    row.append(make('div', '', '입금자: ' + order.payer_name));
    row.append(make('div', '', order.user_email || '이메일 정보 없음'));
    for (const [action, label] of [['approve','승인'],['reject','반려']]) {
      const button = make('button', '', label);
      button.type = 'button';
      button.addEventListener('click', async () => {
        button.disabled = true;
        const result = await adminManageOrders({ action, order_id: order.id });
        if (result.error) {
          toast('처리하지 못했습니다. 새로고침 후 다시 시도해 주세요.');
          button.disabled = false;
          return;
        }
        toast(action === 'approve' ? '주문을 승인했습니다.' : '주문을 반려했습니다.');
        await renderOrders();
      });
      row.append(button);
    }
    section.append(row);
  }
  panel.append(section);
}
async function loadProducts() {
  if (!supabase || !grid) return;
  grid.replaceChildren(make('p', 'product-empty', '상품을 불러오는 중입니다.'));
  const { data, error } = await listProducts();
  if (error) {
    console.error('[products]', error);
    grid.replaceChildren(make('p', 'product-empty', '상품 목록을 불러오지 못했습니다. 잠시 후 새로고침해 주세요.'));
    return;
  }
  products = data || [];
  renderProducts();
  if (currentUser) await renderOrders();
}
async function refreshSession(session) {
  currentUser = session?.user || null;
  renderProducts();
  if (currentUser) await renderOrders();
  else $('my-orders')?.remove();
}
ensureStyles();
if (supabase) {
  loadProducts();
  supabase.auth.getSession().then(({ data }) => refreshSession(data.session));
  supabase.auth.onAuthStateChange((_event, session) => {
    // auth 콜백에서 직접 Supabase 요청을 await하지 않도록 다음 작업으로 넘김
    setTimeout(() => refreshSession(session), 0);
  });
} else if (grid) {
  grid.replaceChildren(make('p', 'product-empty', 'Supabase 설정을 확인해 주세요.'));
}
