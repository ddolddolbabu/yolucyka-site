import { supabase, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase.js';
import { listProducts, myOrders, createOrder, requestDownload, adminManageOrders } from './api.js';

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
let currentSubject = (() => {
  const value = new URLSearchParams(location.search).get('subject');
  return SUBJECTS.includes(value) ? value : null;
})();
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
  const card = make('article', 'card product-card');
  card.append(make('h3', 'product-card-title', product.name));
  card.append(make('p', 'product-card-description', product.description || 'PDF 학습 자료'));
  const icon = subjectIcon(getSubject(product));
  icon.classList.add('product-card-icon');
  card.append(icon);
  card.append(make('p', 'product-price', won(product.price)));
  const button = make('button', 'dl product-order-button', currentUser ? '구매 신청' : '로그인 후 신청');
  button.type = 'button';
  button.addEventListener('click', () => openOrderDialog(product));
  card.append(button);
  return card;
}
function renderSubjectDetail() {
  document.body.classList.add('subject-page');
  const subject = currentSubject;
  const items = products.filter(product => getSubject(product) === subject);
  const top = make('div', 'subject-detail-head');
  const back = make('button', 'subject-back', '← 과목 목록');
  back.type = 'button';
  back.addEventListener('click', () => { location.href = 'index.html'; });
  top.append(back, make('p', 'subject-count', '자료 ' + items.length + '개'));

  const layout = make('div', 'subject-detail-layout');
  const book = make('div', 'subject-book-placeholder');
  const bookFrame = make('div', 'subject-book-frame');
  bookFrame.append(make('span', 'subject-book-label', '교과서 이미지'));
  book.append(bookFrame);

  const panel = make('div', 'subject-detail-panel');
  panel.append(make('h2', 'subject-title', subject));
  const label = make('label', 'subject-file-label', '자료 선택');
  const select = document.createElement('select');
  select.className = 'subject-file-select';
  select.setAttribute('aria-label', '구매할 자료 선택');
  const empty = document.createElement('option');
  empty.value = '';
  empty.textContent = items.length ? '파일을 선택해 주세요' : '등록된 자료가 없습니다';
  empty.selected = true;
  select.append(empty);
  for (const product of items) {
    const option = document.createElement('option');
    option.value = product.id;
    option.textContent = product.name;
    select.append(option);
  }
  label.append(select);
  panel.append(label);

  const description = make('div', 'subject-selected-description');
  description.textContent = '자료를 선택하면 해당 단원 범위가 표시됩니다.';
  const price = make('p', 'subject-selected-price', '가격: -');
  const purchase = make('button', 'subject-purchase-button', currentUser ? '구매 신청' : '로그인 후 신청');
  purchase.type = 'button';
  purchase.disabled = true;
  let selectedProduct = null;
  select.addEventListener('change', () => {
    selectedProduct = items.find(product => String(product.id) === select.value) || null;
    description.textContent = selectedProduct
      ? (selectedProduct.description || '단원 범위 정보가 준비되지 않았습니다.')
      : '자료를 선택하면 해당 단원 범위가 표시됩니다.';
    price.textContent = selectedProduct ? '가격: ' + won(selectedProduct.price) : '가격: -';
    purchase.disabled = !selectedProduct;
    purchase.textContent = currentUser ? '구매 신청' : '로그인 후 신청';
  });
  purchase.addEventListener('click', () => {
    if (selectedProduct) openOrderDialog(selectedProduct);
    else if (!currentUser) toast('먼저 Google 로그인을 해주세요.');
  });
  panel.append(description, price, purchase);
  if (!items.length) panel.append(make('p', 'subject-detail-empty', '아직 등록된 자료가 없습니다.'));
  layout.append(book, panel);
  grid.replaceChildren(top, layout);
}
function openHelpDialog() {
  let d = document.getElementById('help-dialog');
  if (!d) {
    d = make('dialog', 'help-dialog');
    d.id = 'help-dialog';

    const shell = make('div', 'help-dialog-inner');
    const head = make('div', 'help-dialog-head');
    head.append(make('h2', '', 'YOLUCYKA 이용 안내'));
    const close = make('button', 'help-close', '닫기');
    close.type = 'button';
    close.addEventListener('click', () => d.close());
    head.append(close);

    const tabs = make('div', 'help-tabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', '도움말 항목');

    const content = make('div', 'help-dialog-content');
    const helpData = [
      {
        id: 'overview', label: '개요',
        sections: [
          { title: 'YOLUCYKA는 어떤 사이트인가요?', paragraphs: [
            'YOLUCYKA는 개인이 바이브 코딩을 통해 제작한 내신 대비 자료 공유 사이트입니다.',
            '개인 제작 PDF 학습 자료를 과목별로 정리하여 제공하며, 원하는 자료를 신청하고 관리자의 입금 확인을 거쳐 다운로드할 수 있습니다. 자료 검색부터 신청, 다운로드까지의 과정을 한곳에서 편리하게 이용할 수 있도록 구성했습니다.'
          ]}
        ]
      },
      {
        id: 'download', label: '다운로드 가이드',
        sections: [
          { title: '1. 구글 로그인하기', paragraphs: [
            '오른쪽 위의 Google 로그인 버튼을 눌러 로그인합니다. 구글 로그인을 해야 관리자가 신청자의 계정을 확인하고 해당 계정에 다운로드 권한을 부여할 수 있습니다.'
          ]},
          { title: '2. 파일 선택하기', paragraphs: [
            'How to Download 페이지에서 원하는 과목의 다운로드 버튼을 클릭합니다. 해당 과목의 상세 페이지로 이동하면 제공되는 자료와 단원별 범위를 확인할 수 있습니다. 필요한 자료를 선택해 주세요.'
          ]},
          { title: '3. 신청 및 입금하기', paragraphs: [
            '원하는 자료를 선택하면 입금자명을 입력하는 창이 나타납니다. 안내된 토스 계좌로 해당 금액을 송금한 뒤, 실제 송금자명을 입력하고 신청하기 버튼을 누릅니다.'
          ]},
          { title: '4. 권한 부여 후 다운로드하기', paragraphs: [
            '관리자가 자료 신청 내역과 실제 입금 내역을 대조합니다. 입금이 정상적으로 확인되면 신청한 자료에 대한 다운로드 권한이 부여되며, 이후 해당 자료를 다운로드할 수 있습니다.'
          ]}
        ]
      },
      {
        id: 'payment', label: '입금 방식',
        sections: [
          { title: '입금자명을 왜 입력하나요?', paragraphs: [
            '입금자명은 자동 결제를 위한 정보가 아닙니다. 신청 기록에 실제 송금자명을 남겨 관리자가 토스 등의 입금 내역과 대조할 수 있도록 하기 위한 정보입니다.',
            '따라서 신청할 때 입력하는 이름은 실제 송금자명과 일치해야 하며, 정확하게 입력할수록 입금 확인이 원활하게 진행됩니다.'
          ]}
        ]
      },
      {
        id: 'caution', label: '유의사항',
        sections: [
          { title: '자료 범위를 반드시 확인하세요', paragraphs: [
            '입금하기 전에 과목뿐 아니라 학기, 학년, 시험 종류, 교과서·교재, 단원명 및 세부 범위를 반드시 확인하세요.',
            '같은 과목이라도 학교나 시험에 따라 학습 진도와 시험 범위가 다를 수 있습니다. 자료 설명만으로 범위가 명확하지 않다면 입금 전에 관리자에게 문의해 주세요.'
          ]},
          { title: '무단 배포를 금지합니다', paragraphs: [
            'YOLUCYKA에서 제공하는 PDF 자료는 저작권의 보호를 받습니다.',
            '자료를 제작자의 허가 없이 복제하거나 다른 사람에게 배포하는 행위를 금지합니다. 자료의 전부 또는 일부를 인터넷, SNS, 메신저, 커뮤니티 등에 무단으로 게시하거나 공유할 수 없습니다.',
            '자료를 무단으로 판매하거나 상업적으로 이용할 수 없으며, 개인적인 학습 목적 이외의 용도로 사용하려면 사전에 제작자의 허가를 받아야 합니다.',
            '자료를 다운로드한 경우에도 저작권 및 이용 조건은 동일하게 적용됩니다. 무단 복제 및 배포로 발생하는 저작권 침해에 대해서는 관련 법령에 따라 책임이 발생할 수 있습니다.'
          ]}
        ]
      },
      {
        id: 'principles', label: '원리',
        sections: [
          { title: '구글 계정 연동', paragraphs: [
            'YOLUCYKA의 로그인은 Google OAuth와 Supabase Auth를 연결하는 방식으로 작동합니다. 사용자가 사이트에서 Google 로그인을 누르면 브라우저는 Supabase Auth에 인증을 요청하고, Supabase가 Google 로그인 화면으로 사용자를 이동시킵니다. 비밀번호를 YOLUCYKA 사이트가 직접 수집하거나 저장하는 구조가 아닙니다.',
            'Google 인증이 완료되면 사용자는 Supabase에 등록된 리디렉션 주소를 통해 원래 사이트로 돌아옵니다. 이 과정에서는 PKCE 인증 흐름이 사용되며, Supabase JavaScript SDK가 인증 응답을 처리해 세션을 구성합니다. 세션에는 사용자를 식별하는 정보와 API 요청에 사용할 액세스 토큰이 포함됩니다.',
            'js/supabase.js는 Supabase 프로젝트 주소와 공개용 Publishable Key를 사용해 클라이언트를 생성합니다. persistSession 설정은 로그인 상태를 유지하고, autoRefreshToken은 만료가 가까워진 토큰을 갱신하며, detectSessionInUrl은 OAuth 인증 후 돌아온 주소에서 세션 정보를 처리합니다. js/auth.js는 세션 변화 이벤트를 감지해 로그인 버튼, 사용자 이름, 이메일, 프로필 사진을 화면에 반영합니다.'
          ]},
          { title: '주문 신청 및 승인 시스템', paragraphs: [
            '주문은 자동 결제가 아닌 수동 입금 확인 방식입니다. 사용자가 상품과 입금자명을 입력하면 브라우저는 create-order Edge Function에 상품 ID와 입금자명을 전달합니다. 함수는 전달된 로그인 토큰을 Supabase Auth에 조회해 사용자를 확인하고, 데이터베이스에서 상품의 실제 가격과 판매 활성화 여부를 다시 확인합니다.',
            '서버는 브라우저가 보낸 금액을 그대로 신뢰하지 않습니다. 상품 테이블에 저장된 가격을 주문 금액으로 사용하고, 동일한 사용자가 같은 상품에 대해 처리 중인 대기 주문을 이미 가지고 있는지도 검사합니다. 검증을 통과하면 orders 테이블에 사용자 ID, 상품 ID, 입금자명, 금액, pending 상태를 저장합니다.',
            '관리자는 admin-manage-orders 기능을 통해 대기 주문을 조회합니다. 이 기능은 먼저 로그인 토큰을 검증한 뒤 admin_users 테이블에 해당 사용자 ID가 등록되어 있는지 확인합니다. 등록된 관리자만 주문 승인이나 거절, 상품 관리 작업을 수행할 수 있습니다.',
            '입금이 확인되어 주문을 승인하면 서버는 orders의 상태를 approved로 변경하고 download_entitlements에 해당 주문·사용자·상품을 연결한 권한 기록을 생성합니다. 따라서 단순히 화면에서 승인 버튼이 보이는 것만으로 권한이 생기는 것이 아니라, 서버의 관리자 확인과 데이터베이스 기록이 함께 완료되어야 합니다.'
          ]},
          { title: '상품별 다운로드 권한', paragraphs: [
            '다운로드 권한은 사이트 전체에 부여되는 포괄적인 권한이 아니라 사용자와 개별 상품을 연결하는 권한입니다. download_entitlements에는 user_id, product_id, order_id가 저장됩니다. 이 세 정보와 연결된 주문의 상태를 함께 확인하므로 A 상품을 승인받았다고 해서 B 상품까지 다운로드할 수 있는 것은 아닙니다.',
            '사용자가 주문 내역에서 다운로드를 누르면 js/api.js가 현재 세션의 액세스 토큰과 상품 ID를 download-pdf Edge Function에 전달합니다. 함수는 토큰을 다시 검증하고, 데이터베이스의 권한 확인 함수를 호출합니다. 권한 확인 함수는 요청한 사용자 ID와 상품 ID가 권한 기록 및 승인된 주문과 모두 일치하는지 검사합니다.',
            '현재 다운로드 방식은 최초 다운로드 후 권한을 소진하지 않습니다. 승인된 주문과 상품별 권한 기록이 유지되는 동안 같은 파일을 다시 요청할 수 있습니다. 실수로 파일을 삭제하거나 다른 기기에서 다시 받아야 하는 경우에도 해당 상품을 재결제할 필요가 없으며, 승인되지 않은 다른 상품의 접근은 계속 차단됩니다.'
          ]},
          { title: 'PDF 저장소와 서버 구조', paragraphs: [
            'PDF 원본은 Supabase Storage의 비공개 버킷인 pdf-files에 저장됩니다. 비공개 버킷은 파일 경로를 알고 있더라도 공개 주소만으로 파일을 내려받을 수 없도록 구성됩니다. products 테이블에는 PDF 자체가 아니라 상품명, 설명, 가격, 과목, 활성화 여부와 Storage 내부 경로(storage_path)가 기록됩니다.',
            '관리자가 PDF를 등록하면 admin-upload-pdfs Edge Function이 관리자 계정을 확인하고 파일 형식과 크기를 검사합니다. PDF 파일의 실제 서명도 확인한 뒤 비공개 버킷에 업로드하고, 업로드된 경로와 상품 정보를 products 테이블에 저장합니다. 현재 함수는 한 번에 최대 20개 파일을 처리하며 파일당 크기 제한을 적용합니다.',
            '다운로드 요청이 승인되면 download-pdf 함수가 비공개 Storage에서 해당 경로의 파일을 가져와 PDF 응답으로 전달합니다. 브라우저는 응답을 Blob으로 받아 다운로드를 시작합니다. 사용자는 파일의 실제 Storage 경로를 직접 다루지 않으며, 서버가 인증과 권한 검사를 통과시킨 요청에 대해서만 파일 데이터를 반환합니다.',
            'YOLUCYKA에는 별도의 개인 서버 컴퓨터나 상시 실행 중인 Node.js 웹 서버가 없습니다. 정적 화면은 GitHub Pages가 제공하고, 데이터베이스·인증·파일 저장은 Supabase가 담당합니다. 서버에서 실행해야 하는 주문 생성, 관리자 작업, 업로드, 다운로드 검사는 Supabase Edge Functions에서 처리합니다.',
            '데이터베이스에는 Row Level Security(RLS) 정책도 적용되어 있습니다. 일반 사용자는 활성화된 상품 정보만 조회할 수 있고, orders와 download_entitlements에서는 user_id가 현재 로그인 사용자의 ID와 일치하는 행만 조회할 수 있습니다. 관리자 기능은 브라우저에 관리자 비밀 키를 두지 않고, Edge Function 안에서 서버 전용 키를 사용하되 요청자의 로그인 여부와 admin_users 등록 여부를 먼저 확인한 뒤 처리합니다.'
          ]},
          { title: '사이트 디자인과 프론트엔드 구성', paragraphs: [
            '화면의 기본 구조와 시각 디자인은 index.html에 작성된 HTML과 CSS를 중심으로 구성되어 있습니다. 별도의 React 기반 프레임워크로 전체 화면을 다시 만든 것이 아니라, 기존 정적 사이트 구조를 유지하면서 JavaScript 모듈을 연결하는 방식을 선택했습니다.',
            'js/products.js는 데이터베이스에서 활성화된 상품 목록을 불러와 과목별 카드와 상품 상세 화면을 동적으로 만듭니다. 도움말, 주문 신청, 내 주문 내역, 관리자 패널도 필요한 시점에 JavaScript로 생성합니다. 과목별 아이콘은 SVG로 구성하고, 카드 등장 애니메이션과 모달 창, 모바일 화면용 CSS 규칙을 적용해 PC와 태블릿·휴대전화에서 사용할 수 있도록 설계했습니다.',
            'js/api.js는 화면 코드와 Supabase 호출 사이의 연결 계층입니다. 상품 조회, 주문 생성, 내 주문 조회, 관리자 기능 호출, PDF 다운로드 요청을 함수로 분리해 화면 코드가 데이터베이스 요청의 세부 구현에 직접 의존하지 않도록 했습니다. js/auth.js는 로그인 화면과 세션 표시를 담당하고, js/supabase.js는 공통 연결 설정을 담당합니다.'
          ]},
          { title: 'AI 협업과 개발 과정', paragraphs: [
            '개발 과정에서는 Claude와 ChatGPT를 코드 작성 및 검토 보조 도구로 활용했습니다. Claude는 기존 HTML 사이트의 구조와 디자인을 유지하면서 Google 로그인 연동 및 JavaScript 모듈 분리와 같은 구현 작업을 진행하는 데 활용했습니다. 작업을 요청할 때는 먼저 기존 코드를 분석하고 수정 계획을 제시한 다음 변경하도록 지시해, 기존 화면을 불필요하게 다시 만들지 않도록 했습니다.',
            'ChatGPT는 전체 서비스 구조를 정리하고 GitHub와 Supabase의 연결 방식, 주문·승인·다운로드 권한의 흐름을 설계하고 점검하는 데 활용했습니다. 또한 저장소의 실제 파일을 확인해 코드 오류와 권한 검사 문제를 분석하고, 필요한 HTML·CSS·JavaScript 파일을 GitHub에 반영하거나 Supabase 데이터베이스 함수와 Edge Function을 수정하는 작업을 수행했습니다.',
            'AI는 코드를 제안하고 수정 작업을 보조하는 도구이며, 서비스의 운영 주체나 결제 기관은 아닙니다. 어떤 기능을 넣을지, 기존 디자인을 어떻게 유지할지, 권한을 어떤 기준으로 부여할지는 개발자가 결정합니다. 생성된 코드는 실제 프로젝트의 파일과 데이터베이스 구조에 맞는지 확인하고, 변경 후에는 배포 및 기능 테스트를 통해 검증해야 합니다.'
          ]},
          { title: 'GitHub 저장소와 배포 과정', paragraphs: [
            'GitHub 저장소는 사이트의 원본 코드와 변경 이력을 보관하는 공간입니다. index.html과 js 폴더의 JavaScript 파일, 스타일 및 기타 정적 리소스를 저장하며, 파일을 수정할 때마다 커밋 기록이 남아 이전 변경 사항을 확인할 수 있습니다.',
            'GitHub Pages는 저장소의 정적 파일을 웹사이트로 공개하는 호스팅 서비스입니다. 사용자가 사이트 주소에 접속하면 GitHub Pages가 HTML, CSS, JavaScript 파일을 전달하고, 브라우저가 이 파일들을 실행해 화면을 구성합니다. 코드가 저장소에 반영된 뒤 Pages 배포가 완료되면 변경 사항이 공개 사이트에 적용됩니다.',
            '전체 연결을 요약하면 GitHub는 코드 저장과 버전 관리, GitHub Pages는 정적 웹사이트 제공, Supabase Auth는 Google 로그인과 사용자 세션 관리, Supabase Database는 상품·주문·권한 데이터 관리, Supabase Storage는 비공개 PDF 보관, Supabase Edge Functions는 서버 측 검증과 업무 처리를 담당합니다. 각 서비스가 역할을 나누어 하나의 사이트처럼 작동하는 구조입니다.'
          ]}
        ]
      }
    ];

    const renderTab = (selectedId) => {
      for (const tab of helpData) {
        const button = tabs.querySelector('[data-help-tab="' + tab.id + '"]');
        const selected = tab.id === selectedId;
        button.setAttribute('aria-selected', selected ? 'true' : 'false');
        button.tabIndex = selected ? 0 : -1;
        button.classList.toggle('active', selected);
      }
      content.setAttribute('aria-labelledby', 'help-tab-' + selectedId);
      content.replaceChildren();
      const selectedTab = helpData.find(tab => tab.id === selectedId);
      for (const section of selectedTab.sections) {
        const block = make('section', 'help-section');
        block.append(make('h3', '', section.title));
        for (const paragraph of section.paragraphs) {
          block.append(make('p', '', paragraph));
        }
        content.append(block);
      }
      content.scrollTop = 0;
    };

    for (const tab of helpData) {
      const button = make('button', 'help-tab', tab.label);
      button.type = 'button';
      button.id = 'help-tab-' + tab.id;
      button.dataset.helpTab = tab.id;
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-controls', 'help-panel');
      button.setAttribute('aria-selected', 'false');
      button.addEventListener('click', () => renderTab(tab.id));
      button.addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const current = helpData.findIndex(item => item.id === tab.id);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? helpData.length - 1 :
          (current + (event.key === 'ArrowRight' ? 1 : -1) + helpData.length) % helpData.length;
        const nextButton = tabs.querySelector('[data-help-tab="' + helpData[next].id + '"]');
        nextButton.focus();
        renderTab(helpData[next].id);
      });
      tabs.append(button);
    }

    content.id = 'help-panel';
    content.setAttribute('role', 'tabpanel');
    content.setAttribute('aria-labelledby', 'help-tab-overview');
    shell.append(head, tabs, content);
    d.append(shell);
    d.addEventListener('click', event => { if (event.target === d) d.close(); });
    document.body.append(d);
    renderTab('overview');
  }
  if (!d.open) d.showModal();
}
function openMobileSubjectSheet(subject) {
  const items = products.filter(product => getSubject(product) === subject);
  document.getElementById('mobile-subject-backdrop')?.remove();
  document.body.classList.add('mobile-sheet-open');

  const backdrop = make('div', 'mobile-sheet-backdrop');
  backdrop.id = 'mobile-subject-backdrop';
  const sheet = make('section', 'mobile-subject-sheet');
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', subject + ' 자료 선택');

  const handle = make('div', 'mobile-sheet-handle');
  const head = make('div', 'mobile-sheet-head');
  const titleWrap = make('div', 'mobile-sheet-title-wrap');
  titleWrap.append(make('h2', '', subject));
  titleWrap.append(make('p', '', '자료 ' + items.length + '개'));
  const close = make('button', 'mobile-sheet-close', '닫기');
  close.type = 'button';

  const body = make('div', 'mobile-sheet-body');
  const label = make('label', 'mobile-sheet-label', '자료 선택');
  const select = document.createElement('select');
  select.className = 'mobile-sheet-select';
  select.setAttribute('aria-label', '구매할 자료 선택');
  const first = document.createElement('option');
  first.value = '';
  first.textContent = items.length ? '파일을 선택해 주세요' : '등록된 자료가 없습니다';
  first.selected = true;
  select.append(first);
  items.forEach(product => {
    const option = document.createElement('option');
    option.value = String(product.id);
    option.textContent = product.name;
    select.append(option);
  });
  label.append(select);

  const hint = make('p', 'mobile-sheet-hint', items.length
    ? '자료를 선택하면 단원 범위와 가격을 확인할 수 있습니다.'
    : '아직 등록된 자료가 없습니다.');
  const description = make('div', 'mobile-sheet-description');
  const price = make('p', 'mobile-sheet-price', '가격: -');
  body.append(label, hint, description, price);

  const footer = make('div', 'mobile-sheet-footer');
  const purchase = make('button', 'mobile-sheet-purchase', currentUser ? '구매 신청' : '로그인 후 신청');
  purchase.type = 'button';
  purchase.disabled = true;
  footer.append(purchase);

  let selectedProduct = null;
  select.addEventListener('change', () => {
    selectedProduct = items.find(product => String(product.id) === select.value) || null;
    hint.textContent = selectedProduct ? '선택한 자료의 안내입니다.' : '자료를 선택하면 단원 범위와 가격을 확인할 수 있습니다.';
    description.textContent = selectedProduct
      ? (selectedProduct.description || '단원 범위 정보가 준비되지 않았습니다.')
      : '';
    price.textContent = selectedProduct ? '가격: ' + won(selectedProduct.price) : '가격: -';
    purchase.disabled = !selectedProduct;
    purchase.textContent = currentUser ? '구매 신청' : '로그인 후 신청';
  });
  purchase.addEventListener('click', () => {
    if (selectedProduct) openOrderDialog(selectedProduct);
  });

  let closed = false;
  const closeSheet = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKeyDown);
    document.body.classList.remove('mobile-sheet-open');
    sheet.classList.remove('is-open');
    backdrop.classList.remove('is-open');
    setTimeout(() => backdrop.remove(), 240);
  };
  const onKeyDown = event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeSheet();
    }
  };
  close.addEventListener('click', closeSheet);
  backdrop.addEventListener('click', event => {
    if (event.target === backdrop) closeSheet();
  });

  let startY = 0;
  handle.addEventListener('pointerdown', event => { startY = event.clientY; });
  handle.addEventListener('pointerup', event => {
    if (event.clientY - startY > 75) closeSheet();
  });

  head.append(titleWrap, close);
  sheet.append(handle, head, body, footer);
  backdrop.append(sheet);
  document.body.append(backdrop);
  document.addEventListener('keydown', onKeyDown);
  requestAnimationFrame(() => {
    backdrop.classList.add('is-open');
    sheet.classList.add('is-open');
    close.focus();
  });
}

function renderProducts() {
  if (!grid) return;
  if (!currentSubject) document.body.classList.remove('subject-page');
  else document.body.classList.add('subject-page');
  grid.replaceChildren();
  if (currentSubject) {
    renderSubjectDetail();
    return;
  }
  for (const subject of SUBJECTS) {
    const count = products.filter(product => (getSubject(product)) === subject).length;
    const card = make('article', 'card subject-card');
    card.dataset.subject = subject;
    card.append(make('h3', '', subject));
    card.append(make('p', '', '자료 ' + count + '개'));
    card.append(subjectIcon(subject));
    card.append(make('p', 'subject-price', '3,000원'));
    const button = make('button', 'dl', '선택하기');
    button.type = 'button';
    button.addEventListener('click', () => {
      if (document.body.classList.contains('mobile-page')) openMobileSubjectSheet(subject);
      else location.href = 'subject.html?subject=' + encodeURIComponent(subject);
    });
    card.append(button);
    grid.append(card);
  }
  const helpButton = make('button', 'help-launch');
  const helpMark = make('span', 'help-mark', '?');
  const helpLabel = make('span', 'help-label', '도움말');
  helpButton.append(helpMark, helpLabel);
  helpButton.type = 'button';
  helpButton.setAttribute('aria-label', '도움말 열기');
  helpButton.title = '도움말';
  helpButton.addEventListener('click', openHelpDialog);
  grid.append(helpButton);
  const unclassified = products.filter(product => (getSubject(product)) === '미분류');
  if (unclassified.length) {
    const note = make('p', 'product-empty', '과목이 지정되지 않은 자료가 ' + unclassified.length + '개 있습니다. 관리자에게 문의해 주세요.');
    note.style.gridColumn = '1 / -1';
    grid.append(note);
  }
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
    .order-dialog{position:fixed;inset:50% auto auto 50%;transform:translate(-50%,-50%);margin:0;border:0;border-radius:22px;padding:0;width:min(94vw,520px);max-width:calc(100vw - 24px);max-height:90vh;overflow-y:auto;box-shadow:0 24px 80px #0004}
    .order-dialog::backdrop{background:#10101899;backdrop-filter:blur(4px)}
    .order-inner{padding:32px;font-family:"Noto Sans KR",sans-serif}
    .order-inner h3{margin:0 0 8px;font-size:23px}
    .order-inner p{color:#666;line-height:1.6}
    .order-payment-info{display:flex;flex-direction:column;gap:8px;margin:20px 0 22px;padding:18px 20px;border:1px solid #b9d6ff;border-radius:14px;background:#eff6ff}
    .order-payment-info span{font-size:13px;font-weight:800;color:#2563eb}
    .order-payment-info strong{font-size:25px;letter-spacing:.04em;color:#1769e0}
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

    .admin-open-btn{border:1px solid #353846!important;background:#222532!important;color:#f4f5fa!important;border-radius:999px!important;height:34px!important;padding:0 14px!important;font:700 13px "Noto Sans KR",sans-serif!important;cursor:pointer}
    .admin-dialog{position:fixed;inset:50% auto auto 50%;transform:translate(-50%,-50%);margin:0;border:1px solid #343846;border-radius:22px;padding:0;width:min(94vw,800px);max-width:800px;max-height:88vh;background:#11131a;color:#f1f2f7;box-shadow:0 28px 100px #000b}
    .admin-dialog::backdrop{background:#05060bd9;backdrop-filter:blur(8px)}
    .admin-dialog-shell{display:flex;flex-direction:column;max-height:88vh;background:#11131a;color:#f1f2f7;border-radius:22px;overflow:hidden}
    .admin-dialog-head{display:flex;align-items:center;justify-content:space-between;padding:20px 24px;border-bottom:1px solid #2b2f3b;flex:none;background:#171a23}
    .admin-dialog-head h2{font-size:22px;margin:0;color:#fff}
    .admin-dialog-close{border:1px solid #3a4050;border-radius:9px;padding:9px 13px;background:#282d3a;color:#f4f5fa;cursor:pointer}
    .admin-dialog-body{padding:20px 24px 26px;overflow:auto;background:#11131a}
    .admin-dialog-body p{color:#aeb4c2}
    .admin-panel-section{margin-bottom:22px;padding:18px;background:#191d27;border:1px solid #2b3040;border-radius:15px}
    .admin-panel-section>h3{font-size:18px;margin:0 0 12px;color:#fff}
    .admin-clear-catalog{border:1px solid #71383e;background:#3a2027;color:#ffb6bc;border-radius:9px;padding:9px 12px;cursor:pointer;margin:0 0 10px}
    .admin-clear-catalog:disabled{opacity:.5;cursor:wait}
    .admin-error{color:#ff8b95!important;padding:12px 0}
    .admin-upload{margin:8px 0 14px;border:1px dashed #495064;background:#202532}
    .admin-upload-note{color:#aeb4c2!important}
    .admin-upload input,.admin-upload select,.admin-upload-product input{background:#11151e;color:#f1f2f7;border:1px solid #3a4050;border-radius:8px;padding:9px}
    .admin-upload-product{padding:12px;border:1px solid #343a4a;border-radius:10px;background:#171b25}
    .admin-upload-product label{color:#dce0e9}
    .admin-upload-result{color:#dce0e9}
    .admin-upload button{background:#e7e9f1;color:#171923}
    .admin-upload button:disabled{opacity:.5;cursor:wait}
    .admin-dialog-body button{font-family:"Noto Sans KR",sans-serif}
    .admin-product-manager{margin:0;padding:0;border:0}
    .admin-product-manager h3{margin:0 0 10px;font-size:18px;color:#fff}
    .admin-product-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:13px 0;border-top:1px solid #303544}
    .admin-product-row strong{color:#f4f5fa}
    .admin-product-row small{display:block;color:#aeb4c2;margin-top:4px}
    .admin-product-actions{display:flex;gap:6px;flex-wrap:wrap}
    .admin-product-actions button,.admin-row button{border:1px solid #41485b;border-radius:8px;padding:8px 11px;cursor:pointer;background:#2b3040;color:#f4f5fa}
    .admin-delete-product{background:#49252c!important;border-color:#793e49!important;color:#ffc2c8!important}
    .admin-product-actions button:disabled{opacity:.5;cursor:wait}
    .admin-row{border-color:#303544;color:#e8eaf0}
    .admin-row button{margin-right:7px}
    .admin-row button:first-of-type{background:#203e34;border-color:#32634f}
    .admin-row button:last-of-type{background:#49252c;border-color:#793e49}
    .admin-dialog-body::-webkit-scrollbar{width:9px}
    .admin-dialog-body::-webkit-scrollbar-thumb{background:#41485b;border-radius:99px}
    @media(max-width:600px){.admin-dialog{width:96vw;max-height:92vh}.admin-dialog-body{padding:14px}.admin-dialog-head{padding:14px}.admin-panel-section{padding:14px}.admin-product-row{align-items:flex-start;flex-direction:column}}
    .help-icon{width:clamp(100px,min(11vw,22vh),210px);aspect-ratio:1;flex:none;align-self:center;border-radius:50%;display:grid;place-items:center;background:#17171712;color:#171717;font-size:clamp(70px,8vw,130px);font-weight:800}
    .help-dialog{position:fixed;inset:50% auto auto 50%;transform:translate(-50%,-50%);margin:0;border:0;border-radius:22px;padding:0;width:min(92vw,780px);max-width:780px;max-height:86vh;box-shadow:0 28px 100px #0007;overflow:hidden}
    .help-dialog::backdrop{background:#101018b8;backdrop-filter:blur(7px)}
    .help-dialog-inner{background:#fff;border-radius:22px;overflow:hidden;max-height:86vh;display:flex;flex-direction:column}
    .help-dialog-head{display:flex;justify-content:space-between;align-items:center;padding:20px 24px;border-bottom:1px solid #eee;flex:none}
    .help-dialog-head h2{font-size:23px;margin:0;text-align:left}
    .help-close{border:0;border-radius:9px;padding:9px 14px;background:#eee;cursor:pointer}
    .help-tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,112px),1fr));gap:7px;padding:12px 20px;border-bottom:1px solid #eee;background:#fafafa;flex:none;min-width:0}
    .help-tab{width:100%;min-width:0;min-height:42px;border:1px solid transparent;border-radius:10px;padding:9px 7px;background:transparent;color:#666;font:700 14px/1.35 "Noto Sans KR",sans-serif;cursor:pointer;white-space:normal;overflow-wrap:anywhere;word-break:keep-all}
    .help-tab:hover{background:#f0eff5}
    .help-tab.active{background:#171717;color:#fff;border-color:#171717}
    .help-tab:focus-visible,.help-close:focus-visible{outline:3px solid #8a2bff;outline-offset:2px}
    .help-dialog-content{flex:1;min-height:0;padding:16px 24px 42px;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
    /* 전역 section 높이 규칙은 차단하고, 챕터 간격과 내부 여백은 별도로 확보 */
    .help-dialog .help-section{min-height:0!important;height:auto!important;padding:0;margin:0 0 5em;border:0!important}
    .help-dialog .help-section:last-child{margin-bottom:0}
    .help-dialog .help-section h3{margin:0 0 12px;font-size:16px;line-height:1.4;font-weight:800;color:#171717}
    .help-dialog .help-section p{margin:0 0 12px;color:#50505a;line-height:1.6;font-size:14px;word-break:keep-all}
    .help-dialog .help-section p:last-child{margin-bottom:0}
    @media(max-width:600px){
      .help-dialog{width:94vw;max-height:88vh}
      .help-dialog-inner{max-height:88vh}
      .help-dialog-head{padding:12px 16px}
      .help-tabs{grid-template-columns:repeat(auto-fit,minmax(min(100%,96px),1fr));gap:5px;padding:8px 10px}
      .help-tab{font-size:12px;min-height:38px;padding:8px 5px}
      .help-dialog-content{padding:14px 16px 38px}
      .help-dialog .help-section{min-height:0!important;height:auto!important;padding:0;margin:0 0 4.5em;border:0!important}
      .help-dialog .help-section:last-child{margin-bottom:0}
      .help-dialog .help-section h3{font-size:15px;margin-bottom:10px;line-height:1.35}
      .help-dialog .help-section p{font-size:13px;line-height:1.55;margin-bottom:10px}
    }
    @media(max-width:600px){.order-row{align-items:flex-start;flex-direction:column}.my-orders{padding:16px}}

    /* 과목 선택 카드: 균일한 높이와 절제된 미니멀 스타일 */
    #files .grid .subject-card{
      box-sizing:border-box;min-height:220px;height:100%;padding:26px 28px;
      display:grid;grid-template-columns:minmax(0,1fr) 64px;align-items:stretch;gap:18px;
      border:1px solid #e8e9ed;border-radius:20px;background:#fff;
      box-shadow:0 5px 18px rgba(20,24,35,.045);
      transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease;
    }
    #files .grid .subject-card:hover{
      border-color:#cfd2d9;box-shadow:0 12px 28px rgba(20,24,35,.075);transform:translateY(-3px);
    }
    .subject-card .ct{min-width:0;display:flex;flex-direction:column;align-items:flex-start}
    .subject-card .ct h3{margin:0 0 8px;font-size:23px;line-height:1.35;font-weight:750;letter-spacing:-.045em;color:#20232a}
    .subject-card .ct p{margin:0 0 20px;font-size:13px;line-height:1.5;color:#858a94}
    .subject-card .dl{
      box-sizing:border-box;width:132px;height:42px;min-height:42px;margin-top:auto;padding:0 14px;
      display:inline-flex;align-items:center;justify-content:center;
      border:1px solid #252932;border-radius:10px;background:#252932;color:#fff;
      font:600 13px "Noto Sans KR",sans-serif;letter-spacing:-.01em;
      transition:background .2s ease,border-color .2s ease,transform .2s ease;
    }
    .subject-card .dl:hover{background:#414650;border-color:#414650;transform:translateY(-1px);box-shadow:none}
    .subject-card .dl:focus-visible{outline:3px solid #aab2c0;outline-offset:3px}
    .subject-card .ic{width:64px;height:64px;align-self:start}
    .subject-card .ic i{display:none}
    .subject-card .ic svg{stroke:#7b818c;stroke-width:6}
    .subject-card .help-icon{
      box-sizing:border-box;width:64px;height:64px;aspect-ratio:1;align-self:start;
      display:grid;place-items:center;border:1px solid #e5e7eb;border-radius:16px;
      background:#f7f8fa;color:#737985;font-size:34px;font-weight:500;line-height:1;
    }
    .subject-card.help-card .ct p{max-width:190px}
    @media(max-width:700px){
      #files .grid .subject-card{min-height:190px;padding:20px;grid-template-columns:minmax(0,1fr) 48px;gap:12px;border-radius:17px}
      .subject-card .ct h3{font-size:19px;margin-bottom:6px}
      .subject-card .ct p{font-size:12px;margin-bottom:16px}
      .subject-card .dl{width:116px;height:40px;min-height:40px;font-size:12px}
      .subject-card .ic,.subject-card .help-icon{width:48px;height:48px}
      .subject-card .help-icon{font-size:27px;border-radius:13px}
    }

    /* 과목 카드: 왼쪽 정보, 오른쪽 대형 아이콘, 하단 고정 버튼 */
    #files .grid .subject-card{
      position:relative;min-height:260px;height:100%;padding:24px;
      display:grid;grid-template-columns:minmax(0,1fr) minmax(112px,46%);
      grid-template-rows:auto auto 1fr 46px;column-gap:12px;row-gap:0;
      align-items:start;overflow:hidden;
    }
    #files .grid .subject-card>h3{grid-column:1;grid-row:1;margin:0 0 5px;font-size:clamp(20px,2vw,25px)}
    #files .grid .subject-card>p:not(.subject-price){grid-column:1;grid-row:2;margin:0;color:#85838d;font-size:12px}
    #files .grid .subject-card>.ic,
    #files .grid .subject-card>.help-icon{
      grid-column:2;grid-row:1/4;align-self:center;justify-self:stretch;
      width:100%;height:auto;max-height:190px;aspect-ratio:1;
      min-width:0;border-radius:22px;
    }
    #files .grid .subject-card>.ic svg{inset:0;width:100%;height:100%;stroke-width:6}
    #files .grid .subject-card>.ic i{display:none}
    #files .grid .subject-card>.help-icon{font-size:clamp(52px,6vw,86px)}
    #files .grid .subject-card>.subject-price{
      grid-column:1;grid-row:3;align-self:end;margin:0 0 10px!important;
      color:#171717!important;font-size:15px;font-weight:800;letter-spacing:-.02em;
    }
    #files .grid .subject-card>.dl{
      grid-column:1/-1;grid-row:4;justify-self:end;align-self:end;
      width:132px;height:42px;min-height:42px;margin:0;
      border-radius:999px;background:#17191f;color:#fff;border:1px solid #17191f;
    }
    #files .grid .subject-card>.dl:hover{background:#30343d;border-color:#30343d}

    #files .grid .subject-card>.dl{
      background:#fff!important;color:#171717!important;border:1px solid #171717!important;
      font-weight:400!important;letter-spacing:.06em;
    }
    #files .grid .subject-card>.dl:hover{background:#353535!important;color:#fff!important;border-color:#353535!important}
    body.dark #files .grid .subject-card>.dl{background:#fff!important;color:#171717!important;border-color:#fff!important}
    body.dark #files .grid .subject-card>.dl:hover{background:#e5e5e5!important;color:#171717!important;border-color:#e5e5e5!important}

    body.dark #files .grid .subject-card>.subject-price{color:#fff!important}
    body.dark #files .grid .subject-card>.dl{background:#51456f;border-color:#66568c;color:#fff}
    body.dark #files .grid .subject-card>.dl:hover{background:#625381;border-color:#79689e}
    body.dark #files .grid .subject-card>.help-icon{background:#211b35;color:#c9b8ff;border-color:#3d3455}
    /* 상세 페이지의 자료 카드도 과목 카드와 같은 어두운 표면으로 */
    body.dark #files .subject-product-list .product-card{
      background:#11121b!important;border-color:#30303e!important;
      box-shadow:0 12px 34px #0008!important;color:#f4f3fa!important;
    }
    body.dark #files .subject-product-list .product-card h3,
    body.dark #files .subject-product-list .product-card p,
    body.dark #files .subject-product-list .product-card .product-price{
      color:#f4f3fa!important;
    }
    body.dark #files .subject-product-list .product-card .ic svg{stroke:#c9b8ff}
    body.dark .subject-back{color:#f4f3fa}
    .subject-back{font-size:16px!important;padding:12px 0!important;margin-top:8px}
    .subject-detail-head{padding-top:8px}
    @media(max-width:700px){
      #files .grid .subject-card{min-height:220px;padding:18px;grid-template-columns:minmax(0,1fr) minmax(90px,42%);grid-template-rows:auto auto 1fr 42px;column-gap:8px}
      #files .grid .subject-card>.ic,#files .grid .subject-card>.help-icon{max-height:150px;border-radius:17px}
      #files .grid .subject-card>h3{font-size:19px}
      #files .grid .subject-card>.subject-price{font-size:14px;margin-bottom:8px!important}
      #files .grid .subject-card>.dl{width:116px;height:40px;min-height:40px;font-size:12px}
      .subject-back{font-size:16px!important;padding:13px 0!important}
    }
    @media(max-width:380px){
      #files .grid .subject-card{grid-template-columns:minmax(0,1fr) 38%;padding:15px}
      #files .grid .subject-card>.ic,#files .grid .subject-card>.help-icon{max-height:126px}
    }

    @media(prefers-reduced-motion:reduce){
      #files .grid .subject-card,.subject-card .dl{transition:none}
    }

    /* 상세 자료 카드: 3:4 비율과 고정된 정보 배치 */
    #files .subject-product-list{gap:34px 36px;align-items:start}
    #files .subject-product-list .product-card{
      position:relative;box-sizing:border-box;display:block;min-height:0;
      width:100%;aspect-ratio:3/4;padding:28px 30px;
      border-radius:22px;overflow:hidden;
      box-shadow:0 8px 24px rgba(20,24,35,.07);
    }
    .product-card-title{position:relative;z-index:2;margin:0 0 9px;font-size:clamp(18px,1.8vw,24px);line-height:1.4;font-weight:800;color:#20232a}
    .product-card-description{position:relative;z-index:2;margin:0;color:#858a94;font-size:14px;line-height:1.55;font-weight:400}
    .product-card-icon{position:absolute!important;left:50%;top:50%;width:min(42%,190px)!important;height:auto!important;aspect-ratio:1;transform:translate(-50%,-50%);align-self:auto!important}
    .product-card-icon svg{inset:0;width:100%;height:100%;stroke-width:5}
    .product-price{position:absolute;left:30px;bottom:92px;margin:0!important;font-size:16px;font-weight:800;color:#171717!important}
    .product-order-button{position:absolute;right:30px;bottom:28px;width:auto!important;min-width:132px;height:44px!important;margin:0!important;padding:0 20px!important;border-radius:11px!important;background:#fff!important;color:#171717!important;border:1px solid #171717!important;font:400 14px "Noto Sans KR",sans-serif!important;letter-spacing:.04em;transition:background .18s ease,color .18s ease,border-color .18s ease!important}
    .product-order-button:hover{background:#ededed!important;color:#171717!important;border-color:#171717!important;transform:none!important;box-shadow:none!important}
    body.dark #files .subject-product-list .product-card{background:#11121b!important;border-color:#30303e!important;color:#f4f3fa!important}
    body.dark .product-card-title{color:#f4f3fa!important}
    body.dark .product-card-description{color:#a4a3b2!important}
    body.dark .product-price{color:#f4f3fa!important}
    body.dark .product-card-icon svg path{stroke:#c9b8ff!important}
    body.dark .product-order-button{background:#eeeaff!important;color:#171322!important;border-color:#eeeaff!important}
    body.dark .product-order-button:hover{background:#d9d3e8!important;color:#171322!important;border-color:#d9d3e8!important}
    @media(max-width:700px){
      #files .subject-product-list{grid-template-columns:1fr;gap:26px}
      #files .subject-product-list .product-card{padding:22px 22px}
      .product-price{left:22px;bottom:82px}
      .product-order-button{right:22px;bottom:22px}
    }
    /* 과목 상세는 별도 페이지 형태로 표시 */
    .subject-detail-head{display:flex;align-items:center;justify-content:space-between;margin:0 0 28px}
    .subject-back{border:0;background:transparent;color:#222;font:500 16px "Noto Sans KR",sans-serif;cursor:pointer;padding:12px 0}
    .subject-count{margin:0;color:#888;font-size:14px}
    .subject-detail-layout{display:grid;grid-template-columns:minmax(260px,.9fr) minmax(360px,1.1fr);gap:clamp(32px,6vw,84px);align-items:stretch}
    .subject-book-placeholder{display:grid;place-items:center;min-height:560px}
    .subject-book-frame{width:min(100%,390px);aspect-ratio:3/4;border:1px dashed #c8cbd2;border-radius:8px;background:linear-gradient(145deg,#f5f6f8,#e9ebef);display:grid;place-items:center;box-shadow:0 14px 35px #00000012}
    .subject-book-label{font-size:15px;color:#9297a1}
    .subject-detail-panel{min-height:520px;display:flex;flex-direction:column;padding:clamp(24px,3.5vw,48px);border:1px solid #e7e8ed;border-radius:22px;background:#fff;box-shadow:0 12px 36px #1719230d}
    .subject-detail-panel .subject-title{margin:0 0 34px;font-size:clamp(28px,3vw,42px);font-weight:800}
    .subject-file-label{display:block;margin:0 0 10px;font-size:14px;font-weight:700;color:#50545d}
    .subject-file-select{box-sizing:border-box;width:100%;height:54px;padding:0 16px;border:1px solid #d9dce2;border-radius:10px;background:#fff;color:#20232a;font:400 15px "Noto Sans KR",sans-serif}
    .subject-selected-description{min-height:110px;margin-top:24px;padding:20px 0;border-top:1px solid #eceef1;color:#777e89;font-size:15px;line-height:1.8;white-space:pre-wrap}
    .subject-selected-price{margin:auto 0 20px!important;padding-top:18px;color:#222;font-size:20px;font-weight:800}
    .subject-purchase-button{width:100%;height:54px;border:1px solid #171717;border-radius:11px;background:#171717;color:#fff;font:500 15px "Noto Sans KR",sans-serif;letter-spacing:.04em;cursor:pointer;transition:background .18s ease,border-color .18s ease}
    .subject-purchase-button:hover:not(:disabled){background:#353535;border-color:#353535}
    .subject-purchase-button:disabled{opacity:.42;cursor:not-allowed}
    .subject-detail-empty{color:#888;font-size:13px}
    body.dark .subject-back{color:#f4f3fa}
    body.dark .subject-count{color:#a4a3b2}
    body.dark .subject-book-frame{background:linear-gradient(145deg,#1a1b25,#101117);border-color:#414452;box-shadow:0 14px 35px #0008}
    body.dark .subject-detail-panel{background:#11121b;border-color:#30303e;box-shadow:0 12px 36px #0008}
    body.dark .subject-detail-panel .subject-title{color:#f4f3fa}
    body.dark .subject-file-label{color:#d8d8e0}
    body.dark .subject-file-select{background:#1d1e29;border-color:#414452;color:#f4f3fa}
    body.dark .subject-selected-description{border-color:#30303e;color:#a4a3b2}
    body.dark .subject-selected-price{color:#f4f3fa}
    body.dark .subject-purchase-button{background:#f4f3fa;color:#171717;border-color:#f4f3fa}
    body.dark .subject-purchase-button:hover:not(:disabled){background:#d9d9df;border-color:#d9d9df}
    @media(max-width:760px){
      body.subject-page #files{padding:90px 20px 50px}
      body.subject-page #files .grid{width:100%}
      .subject-detail-layout{grid-template-columns:1fr;gap:24px}
      .subject-book-placeholder{min-height:0}
      .subject-book-frame{width:min(64vw,270px)}
      .subject-detail-panel{min-height:420px;padding:24px}
    }
    /* 도움말: 물음표 원형 아이콘과 세로형 외곽 테두리 */
    #files .grid .help-launch{
      grid-column:3;grid-row:2;justify-self:center;align-self:center;
      box-sizing:border-box;width:clamp(112px,12vw,140px);height:clamp(150px,16vw,184px);
      border:1px solid #171717;border-radius:18px;background:transparent;color:#171717;
      display:flex;flex-direction:column;align-items:center;justify-content:center;gap:13px;padding:12px;
      cursor:pointer;box-shadow:0 3px 10px rgba(20,24,35,.09);
      transition:box-shadow .18s ease,border-color .18s ease;
    }
    #files .grid .help-launch:hover{box-shadow:0 5px 14px rgba(20,24,35,.13)}
    #files .grid .help-mark{
      width:62px;height:62px;flex:none;display:grid;place-items:center;
      border:1px solid currentColor;border-radius:50%;font:500 36px/1 "Noto Sans KR",sans-serif;
    }
    #files .grid .help-label{font:600 18px/1.2 "Noto Sans KR",sans-serif;letter-spacing:-.03em}
    body.dark #files .grid .help-launch{border-color:#fff;color:#fff;background:transparent;box-shadow:0 3px 10px rgba(0,0,0,.22)}
    body.dark #files .grid .help-launch:hover{box-shadow:0 5px 14px rgba(0,0,0,.3)}
    body.dark #files .grid .help-mark{border-color:#fff}
    @media(max-width:600px){
      #files .grid .help-launch{width:116px;height:148px;gap:11px}
      #files .grid .help-mark{width:54px;height:54px;font-size:32px}
      #files .grid .help-label{font-size:16px}
    }
    body.dark #files .grid .subject-card[data-subject="정보"]>.ic svg path{stroke:#d4d6dc!important}
    @media(max-width:900px){#files .grid .help-launch{grid-column:2;grid-row:3}}
     @media(max-width:600px){#files .grid .help-launch{grid-column:1;grid-row:auto;justify-self:end;width:116px;height:148px;font-size:17px}}


    /* Final button and help placement overrides */
    #files .grid .subject-card>.dl{background:#171717!important;color:#fff!important;border-color:#171717!important}
    #files .grid .subject-card>.dl:hover{background:#353535!important;color:#fff!important;border-color:#353535!important}
    body.dark #files .grid .subject-card>.dl{background:#fff!important;color:#171717!important;border-color:#fff!important}
    body.dark #files .grid .subject-card>.dl:hover{background:#d9d9d9!important;color:#171717!important;border-color:#d9d9d9!important}
    #files .grid .help-launch{grid-column:3!important;grid-row:2!important;position:relative;margin-bottom:0!important}
    @media(max-width:900px){#files .grid .help-launch{grid-column:2!important;grid-row:3!important}}
    @media(max-width:600px){#files .grid .help-launch{grid-column:1!important;grid-row:auto!important;justify-self:end!important}}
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
  inner.append(make('p', '', '실제 입금자명을 입력해 주세요. 신청 후 아래 토스 계좌로 돈을 보내 주세요. 관리자가 입금 내역을 확인하고 승인하면 다운로드할 수 있습니다.'));
  const paymentInfo = make('div', 'order-payment-info');
  paymentInfo.append(make('span', '', '토스 입금 계좌'));
  const account = make('strong', '', '1908-3018-8949');
  account.setAttribute('aria-label', '토스 계좌번호 1908-3018-8949');
  paymentInfo.append(account);
  inner.append(paymentInfo);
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
let ordersRenderVersion = 0;
async function renderOrders() {
  let panel = $('my-orders');
  if (!panel) {
    panel = make('section', 'my-orders');
    panel.id = 'my-orders';
    grid?.parentElement?.append(panel);
  }

  const renderVersion = ++ordersRenderVersion;
  if (!currentUser) {
    panel.replaceChildren();
    return;
  }

  const { data, error } = await myOrders();
  // 여러 인증/상품 갱신이 겹쳐도 가장 마지막 요청만 화면에 반영합니다.
  if (renderVersion !== ordersRenderVersion || !currentUser || panel !== $('my-orders')) return;

  const heading = make('h3', '', '내 신청 내역');
  if (error) {
    console.error('[orders]', error);
    panel.replaceChildren(heading, make('p', '', '신청 내역을 불러오지 못했습니다.'));
    return;
  }

  const names = new Map(products.map(p => [p.id, p.name]));
  const uniqueOrders = [...new Map((data || []).map(order => [order.id, order])).values()];
  const rows = document.createDocumentFragment();

  if (!uniqueOrders.length) {
    rows.append(make('p', '', '아직 신청한 자료가 없습니다.'));
  } else {
    for (const order of uniqueOrders) {
      const row = make('div', 'order-row');
      const left = make('div');
      left.append(make('strong', '', names.get(order.product_id) || '학습 자료'));
      left.append(make('div', '', won(order.amount) + ' · ' + new Date(order.created_at).toLocaleDateString('ko-KR')));
      const right = make('div');
      right.append(make('span', 'order-state', statusText[order.status] || order.status));
      if (order.status === 'approved') {
        const download = make('button', 'order-download', '다운로드');
        download.type = 'button';
        download.addEventListener('click', async () => {
          download.disabled = true;
          try { await requestDownload(order.product_id); toast('다운로드를 시작했습니다.'); }
          catch (err) { toast(err.message || '다운로드에 실패했습니다.'); }
          finally { download.disabled = false; }
        });
        right.append(download);
      }
      row.append(left, right);
      rows.append(row);
    }
  }

  panel.replaceChildren(heading, rows);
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
      if (result.data?.warning) {
        toast('상품 정보는 정리됐지만 일부 PDF 파일 삭제를 확인해야 합니다.');
        console.warn('[clear catalog warning]', result.data.warning);
      } else {
        toast('기존 상품 ' + (result.data?.deleted_count ?? items.length) + '개와 PDF 파일을 삭제했습니다.');
      }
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
    const del = make('button', 'admin-delete-product', '완전 삭제');
    del.type = 'button';
    del.addEventListener('click', async () => {
      if (!confirm('이 상품 정보와 실제 PDF 파일을 영구 삭제할까요? 주문 또는 다운로드 기록이 있으면 삭제되지 않습니다.')) return;
      del.disabled = true;
      del.textContent = '삭제 중…';
      const result = await adminManageOrders({ action: 'delete_product', product_id: product.id });
      if (result.error) {
        console.error('[delete product]', result.error);
        toast('삭제하지 못했습니다. 주문·다운로드 기록 또는 저장소 오류를 확인해 주세요.');
        del.disabled = false;
        del.textContent = '완전 삭제';
        return;
      }
      toast(result.data?.warning || result.data?.storage_warning ? '상품은 정리됐지만 저장소 파일 확인이 필요합니다.' : '상품과 PDF 파일을 삭제했습니다.');
      await loadProducts();
      await renderAdminDialog();
    });
    actions.append(del);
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
// Subject cards are intentionally static; no reveal/replay animation.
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
