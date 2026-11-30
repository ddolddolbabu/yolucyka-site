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
const SUBJECTS = ['국어', '사회', '과학', '한국사', '정보'];
const SUBJECT_COLORS = { 국어: '#FF8A00', 사회: '#1FA24A', 과학: '#1747FF', 한국사: '#8B5A2B', 정보: '#111111' };
let currentSubject = null;
function getSubject(product) { return product.subject && product.subject !== '미분류' ? product.subject : inferSubject(product.name); }

function inferSubject(value) {
  const text = String(value || '').replace(/\s+/g, '').toLowerCase();
  if (/(한국사|근현대사|조선사|고려사|삼국사|koreanhistory|history)/.test(text)) return '한국사';
  if (/(통합사회|사회|정치|경제|윤리|지리|법과정치|society|socialstudies)/.test(text)) return '사회';
  if (/(통합과학|과학|물리|화학|생명과학|생명|지구과학|science|physics|chemistry|biology|earthscience)/.test(text)) return '과학';
  if (/(국어|문학|독서|언어와매체|화법과작문|문법|현대시|고전문학|korean|language)/.test(text)) return '국어';
  if (/(정보|프로그래밍|코딩|파이썬|컴퓨터|computer|informatics|programming)/.test(text)) return '정보';
  return '미분류';
}
function subjectIcon(subject) {
  const color = SUBJECT_COLORS[subject] || '#6D5BFF';
  const wrap = make('div', 'ic');
  const circle = document.createElement('i');
  circle.style.background = color;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 200 200');
  svg.style.stroke = color;
  const paths = {
    국어: 'M20 50Q70 30 100 55Q130 30 180 50V160Q130 140 100 165Q70 140 20 160Z M100 55V165M40 80Q65 72 85 85M40 105Q65 97 85 110M115 85Q135 72 160 80M115 110Q135 97 160 105',
    사회: 'M100 28A72 72 0 1 0 100 172A72 72 0 1 0 100 28M100 28C60 65 60 135 100 172M100 28C140 65 140 135 100 172M28 100H172',
    과학: 'M78 22H122M90 22V80L40 158Q34 176 54 176H146Q166 176 160 158L110 80V22M60 130H140',
    한국사: 'M15 88Q70 84 100 36Q130 84 185 88M30 100H170M48 100V162M152 100V162M48 162H152M18 174H182M88 162V122H112V162',
    정보: 'M18 30H182V142H18Z M100 142V172M64 174H136M72 70L46 86L72 102M128 70L154 86L128 102M108 64L92 108'
  };
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', paths[subject] || paths.정보);
  svg.append(path);
  wrap.append(circle, svg);
  return wrap;
}
function productCard(product) {
  const card = make('article', 'card reveal product-card');
  const info = make('div', 'ct');
  info.append(make('h3', '', product.name));
  info.append(make('p', '', product.description || 'PDF 학습 자료'));
  info.append(make('p', 'product-price', won(product.price)));
  const button = make('button', 'dl', currentUser ? '구매 신청' : '로그인 후 신청');
  button.type = 'button';
  button.addEventListener('click', () => openOrderDialog(product));
  info.append(button);
  card.append(info, subjectIcon(getSubject(product)));
  return card;
}
function renderSubjectDetail() {
  const subject = currentSubject;
  const items = products.filter(product => (getSubject(product)) === subject);
  const top = make('div', 'subject-detail-head');
  const back = make('button', 'subject-back', '← 과목 목록');
  back.type = 'button';
  back.addEventListener('click', () => { currentSubject = null; renderProducts(); });
  top.append(back, make('p', 'subject-count', '자료 ' + items.length + '개'));
  grid.append(top);
  const title = make('h2', 'subject-title', subject);
  grid.append(title);
  const list = make('div', 'subject-product-list');
  if (!items.length) {
    list.append(make('p', 'product-empty', '아직 등록된 자료가 없습니다.'));
  } else {
    for (const product of items) list.append(productCard(product));
  }
  grid.append(list);
}
function animateProductCards() {
  const cards = [...grid.querySelectorAll('.card.reveal')];
  cards.forEach((card, index) => {
    card.style.transitionDelay = Math.min(index * 0.12, 0.6) + 's';
    card.style.opacity = '0';
    card.style.transform = 'translateY(34px)';
  });
  requestAnimationFrame(() => requestAnimationFrame(() => {
    cards.forEach(card => {
      card.style.opacity = '';
      card.style.transform = '';
    });
  }));
}
function renderProducts() {
  if (!grid) return;
  grid.replaceChildren();
  if (currentSubject) {
    renderSubjectDetail();
    animateProductCards();
    return;
  }
  for (const subject of SUBJECTS) {
    const count = products.filter(product => (getSubject(product)) === subject).length;
    const card = make('article', 'card reveal subject-card');
    const info = make('div', 'ct');
    info.append(make('h3', '', subject));
    info.append(make('p', '', '자료 ' + count + '개'));
    const button = make('button', 'dl', 'Download');
    button.type = 'button';
    button.addEventListener('click', () => { currentSubject = subject; renderProducts(); });
    info.append(button);
    card.append(info, subjectIcon(subject));
    grid.append(card);
  }
  const unclassified = products.filter(product => (getSubject(product)) === '미분류');
  if (unclassified.length) {
    const note = make('p', 'product-empty', '과목이 지정되지 않은 자료가 ' + unclassified.length + '개 있습니다. 관리자에게 문의해 주세요.');
    note.style.gridColumn = '1 / -1';
    grid.append(note);
  }
  animateProductCards();
}
function ensureStyles() {
  if ($('product-ui-styles')) return;
  const style = make('style');
  style.id = 'product-ui-styles';
  style.textContent = `
    .product-price{font-weight:800;color:#171717!important;margin-top:-12px!important}
    .subject-detail-head{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between}
    .subject-back{border:0;background:transparent;font:700 15px "Noto Sans KR",sans-serif;cursor:pointer;padding:8px 0}
    .subject-count{font-size:14px;color:#666;margin:0}
    .subject-title{grid-column:1/-1;margin:0;font-size:30px;font-weight:800}
    .subject-product-list{grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}
    .subject-product-list .product-card{min-height:190px}
    @media(max-width:700px){.subject-product-list{grid-template-columns:1fr}}
    
    .card.reveal.show{opacity:1;transform:none}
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

    .admin-open-btn{border:0!important;background:#f0eff5!important;color:#171717!important;border-radius:999px!important;height:32px!important;padding:0 13px!important;font:700 13px "Noto Sans KR",sans-serif!important;cursor:pointer}
    .admin-dialog{border:0;border-radius:22px;padding:0;width:min(94vw,760px);max-width:760px;max-height:88vh;box-shadow:0 24px 90px #0005}
    .admin-dialog::backdrop{background:#1119;backdrop-filter:blur(5px)}
    .admin-dialog-shell{display:flex;flex-direction:column;max-height:88vh;background:#fff;border-radius:22px;overflow:hidden}
    .admin-dialog-head{display:flex;align-items:center;justify-content:space-between;padding:18px 22px;border-bottom:1px solid #eee;flex:none}
    .admin-dialog-head h2{font-size:22px;margin:0}
    .admin-dialog-close{border:0;border-radius:9px;padding:9px 13px;background:#eee;cursor:pointer}
    .admin-dialog-body{padding:18px 22px 24px;overflow:auto}
    .admin-panel-section{margin-bottom:24px}
    .admin-panel-section>h3{font-size:18px;margin:0 0 12px}
    .admin-clear-catalog{border:0;background:#fff0f0;color:#a00;border-radius:9px;padding:9px 12px;cursor:pointer;margin:0 0 10px}
    .admin-clear-catalog:disabled{opacity:.5;cursor:wait}
    .admin-error{color:#a00;padding:12px 0}
    .admin-upload{margin:8px 0 14px}
    @media(max-width:600px){.admin-dialog{width:96vw;max-height:92vh}.admin-dialog-body{padding:14px}.admin-dialog-head{padding:14px}}

    .admin-product-manager{margin:18px 0;padding-top:14px;border-top:1px solid #ddd}
    .admin-product-manager h3{margin:0 0 10px;font-size:18px}
    .admin-product-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0;border-top:1px solid #eee}
    .admin-product-row small{display:block;color:#666;margin-top:4px}
    .admin-product-actions{display:flex;gap:6px;flex-wrap:wrap}
    .admin-product-actions button{border:0;border-radius:8px;padding:8px 10px;cursor:pointer}
    .admin-delete-product{background:#fee;color:#900}
    .admin-product-actions button:disabled{opacity:.5;cursor:wait}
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
      nameInput.value = file.name.replace(/\.pdf$/i, '');
      nameLabel.append(nameInput);
      const subjectLabel = make('label', '', '과목 (파일명으로 자동 분류)');
      const subjectSelect = document.createElement('select');
      subjectSelect.dataset.productSubject = String(index);
      for (const subject of [...SUBJECTS, '미분류']) {
        const option = document.createElement('option');
        option.value = subject;
        option.textContent = subject;
        subjectSelect.append(option);
      }
      subjectSelect.value = inferSubject(file.name.replace(/\.pdf$/i, ''));
      subjectLabel.append(subjectSelect);
      nameInput.addEventListener('input', () => {
        if (!subjectSelect.dataset.manual) {
          const guessed = inferSubject(nameInput.value || file.name);
          subjectSelect.value = guessed;
        }
      });
      subjectSelect.addEventListener('change', () => { subjectSelect.dataset.manual = '1'; });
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
      item.append(heading, nameLabel, subjectLabel, priceLabel, descLabel);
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
      const subject = details.querySelector('[data-product-subject=\"' + index + '\"]')?.value || inferSubject(name);
      return { name, subject, price: rawPrice === '' ? NaN : Number(rawPrice), description };
    });
    if (metadata.some(item => !item.name || !SUBJECTS.includes(item.subject) && item.subject !== '미분류' || !Number.isSafeInteger(item.price) || item.price < 0 || item.price > 10000000)) {
      return toast('각 PDF의 상품명, 과목, 0원 이상의 정수 가격을 확인해 주세요.');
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
      await renderAdminDialog();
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
let adminDialog = null;
let adminDialogBody = null;
let adminButton = null;
let adminCheckPromise = null;
let adminPanelBusy = false;
let adminEnabled = false;

function ensureAdminButton() {
  const profile = $('me');
  if (!profile) return null;
  if (adminButton?.isConnected) return adminButton;
  adminButton = make('button', 'admin-open-btn', '관리자');
  adminButton.id = 'admin-open-btn';
  adminButton.type = 'button';
  adminButton.hidden = true;
  adminButton.addEventListener('click', async () => {
    if (!adminEnabled) return;
    const dialog = ensureAdminDialog();
    if (!dialog.open) dialog.showModal();
    await renderAdminDialog();
  });
  const logout = $('logout');
  profile.insertBefore(adminButton, logout || null);
  return adminButton;
}

function ensureAdminDialog() {
  if (adminDialog) return adminDialog;
  adminDialog = make('dialog', 'admin-dialog');
  const shell = make('div', 'admin-dialog-shell');
  const head = make('div', 'admin-dialog-head');
  head.append(make('h2', '', '관리자 패널'));
  const close = make('button', 'admin-dialog-close', '닫기');
  close.type = 'button';
  close.addEventListener('click', () => adminDialog.close());
  head.append(close);
  adminDialogBody = make('div', 'admin-dialog-body');
  shell.append(head, adminDialogBody);
  adminDialog.append(shell);
  adminDialog.addEventListener('click', event => {
    if (event.target === adminDialog) adminDialog.close();
  });
  document.body.append(adminDialog);
  return adminDialog;
}

async function syncAdminAccess() {
  const button = ensureAdminButton();
  if (!button) return;
  if (!currentUser) {
    adminEnabled = false;
    button.hidden = true;
    if (adminDialog?.open) adminDialog.close();
    return;
  }
  if (adminCheckPromise) return adminCheckPromise;
  adminCheckPromise = (async () => {
    try {
      const { error } = await adminManageOrders({ action: 'list' });
      adminEnabled = !error;
      button.hidden = !adminEnabled;
    } catch (error) {
      console.error('[admin access]', error);
      adminEnabled = false;
      button.hidden = true;
    } finally {
      adminCheckPromise = null;
    }
  })();
  return adminCheckPromise;
}

async function renderAdminProducts(section) {
  const wrap = make('div', 'admin-product-manager');
  const heading = make('h3', '', '등록 상품 관리');
  wrap.append(heading);
  const { data, error } = await adminManageOrders({ action: 'list_products' });
  if (error) {
    console.error('[admin products]', error);
    wrap.append(make('p', 'admin-error', '상품 관리 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'));
    section.append(wrap);
    return;
  }
  const items = data?.products || [];
  if (items.length) {
    const clear = make('button', 'admin-clear-catalog', '기존 등록 자료 전체 비우기');
    clear.type = 'button';
    clear.addEventListener('click', async () => {
      if (!confirm('등록된 모든 상품과 비공개 PDF 파일을 삭제할까요? 주문 또는 다운로드 기록이 있는 상품이 하나라도 있으면 삭제되지 않습니다. 이 작업은 되돌릴 수 없습니다.')) return;
      clear.disabled = true;
      clear.textContent = '삭제 중…';
      const result = await adminManageOrders({ action: 'clear_catalog' });
      if (result.error) {
        console.error('[clear catalog]', result.error);
        toast('전체 삭제에 실패했습니다. 주문 또는 다운로드 기록이 있는지 확인해 주세요.');
        clear.disabled = false;
        clear.textContent = '기존 등록 자료 전체 비우기';
        return;
      }
      toast('기존 상품 ' + (result.data?.deleted_count ?? items.length) + '개를 정리했습니다.');
      await loadProducts();
      await renderAdminDialog();
    });
    wrap.append(clear);
  }
  if (!items.length) wrap.append(make('p', '', '등록된 상품이 없습니다.'));
  for (const product of items) {
    const row = make('div', 'admin-product-row');
    const label = make('div');
    label.append(make('strong', '', product.name));
    label.append(make('small', '', getSubject(product) + ' · ' + won(product.price) + ' · ' + (product.is_active ? '판매 중' : '판매 중지')));
    const actions = make('div', 'admin-product-actions');
    const toggle = make('button', '', product.is_active ? '판매 중지' : '판매 재개');
    toggle.type = 'button';
    toggle.addEventListener('click', async () => {
      toggle.disabled = true;
      const result = await adminManageOrders({ action: 'set_product_status', product_id: product.id, is_active: !product.is_active });
      if (result.error) { toast('판매 상태를 변경하지 못했습니다.'); toggle.disabled = false; return; }
      toast(product.is_active ? '판매를 중지했습니다.' : '판매를 재개했습니다.');
      await loadProducts();
      await renderAdminDialog();
    });
    actions.append(toggle);
    if (!product.is_active) {
      const del = make('button', 'admin-delete-product', '완전 삭제');
      del.type = 'button';
      del.addEventListener('click', async () => {
        if (!confirm('이 상품과 PDF 파일을 완전히 삭제할까요? 주문 또는 다운로드 기록이 있으면 삭제되지 않습니다.')) return;
        del.disabled = true;
        const result = await adminManageOrders({ action: 'delete_product', product_id: product.id });
        if (result.error) {
          toast('주문 또는 다운로드 기록이 있거나 삭제할 수 없는 상태입니다. 판매 중지 상태로 보관해 주세요.');
          del.disabled = false;
          return;
        }
        toast('상품과 PDF 파일을 삭제했습니다.');
        await loadProducts();
        await renderAdminDialog();
      });
      actions.append(del);
    }
    row.append(label, actions);
    wrap.append(row);
  }
  section.append(wrap);
}

async function renderAdminDialog() {
  if (!adminDialogBody || adminPanelBusy) return;
  adminPanelBusy = true;
  adminDialogBody.replaceChildren(make('p', '', '관리자 정보를 불러오는 중입니다.'));
  try {
    const { data, error } = await adminManageOrders({ action: 'list' });
    if (error) {
      console.error('[admin orders]', error);
      adminPanelBodyError('관리자 정보를 불러오지 못했습니다. 다시 열어 주세요.');
      return;
    }
    const content = make('div', 'admin-dialog-content');
    const uploadSection = make('section', 'admin-panel-section');
    uploadSection.append(make('h3', '', 'PDF 파일 등록'));
    renderAdminUpload(uploadSection);
    content.append(uploadSection);

    const productsSection = make('section', 'admin-panel-section');
    await renderAdminProducts(productsSection);
    content.append(productsSection);

    const ordersSection = make('section', 'admin-panel-section');
    ordersSection.append(make('h3', '', '입금 확인'));
    const orders = data?.orders || [];
    if (!orders.length) ordersSection.append(make('p', '', '대기 중인 주문이 없습니다.'));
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
          await renderAdminDialog();
        });
        row.append(button);
      }
      ordersSection.append(row);
    }
    content.append(ordersSection);
    adminDialogBody.replaceChildren(content);
  } catch (error) {
    console.error('[admin dialog]', error);
    adminPanelBodyError('관리자 패널을 불러오지 못했습니다. 다시 시도해 주세요.');
  } finally {
    adminPanelBusy = false;
  }
}
function adminPanelBodyError(message) {
  if (adminDialogBody) adminDialogBody.replaceChildren(make('p', 'admin-error', message));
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
  await syncAdminAccess();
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
