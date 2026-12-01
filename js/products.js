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
            'YOLUCYKA는 개발자 Ciel_suis가 바이브 코딩을 활용해 개인적으로 개발한 인천상정고등학교 내신 대비 자료 공유 사이트입니다.',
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
let page2WasVisible = false;
function setupPage2AnimationReplay() {
  const page2 = document.getElementById('files');
  if (!page2 || !('IntersectionObserver' in window)) return;
  let hasEnteredOnce = false;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting && entry.intersectionRatio >= 0.25) {
        if (hasEnteredOnce && !page2WasVisible) animateProductCards();
        hasEnteredOnce = true;
        page2WasVisible = true;
      } else {
        page2WasVisible = false;
      }
    }
  }, { threshold: [0, 0.25] });
  observer.observe(page2);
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
  const helpCard = make('article', 'card reveal subject-card help-card');
  const helpInfo = make('div', 'ct');
  helpInfo.append(make('h3', '', '도움말'));
  helpInfo.append(make('p', '', '이용 방법과 안내 사항'));
  const helpButton = make('button', 'dl', '도움말 보기');
  helpButton.type = 'button';
  helpButton.addEventListener('click', openHelpDialog);
  helpInfo.append(helpButton);
  const helpIcon = make('div', 'help-icon', '?');
  helpCard.append(helpInfo, helpIcon);
  grid.append(helpCard);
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
    .help-tabs{display:flex;gap:7px;padding:12px 20px;border-bottom:1px solid #eee;background:#fafafa;flex:none}
    .help-tab{flex:1;min-width:0;border:1px solid transparent;border-radius:10px;padding:11px 8px;background:transparent;color:#666;font:700 14px "Noto Sans KR",sans-serif;cursor:pointer;white-space:nowrap}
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
      .help-tabs{gap:4px;padding:7px 8px}
      .help-tab{font-size:12px;padding:8px 3px}
      .help-dialog-content{padding:14px 16px 38px}
      .help-dialog .help-section{min-height:0!important;height:auto!important;padding:0;margin:0 0 4.5em;border:0!important}
      .help-dialog .help-section:last-child{margin-bottom:0}
      .help-dialog .help-section h3{font-size:15px;margin-bottom:10px;line-height:1.35}
      .help-dialog .help-section p{font-size:13px;line-height:1.55;margin-bottom:10px}
    }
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

  const [{ data, error }, { data: entitlements, error: entitlementError }] = await Promise.all([myOrders(), myEntitlements()]);
  // 여러 인증/상품 갱신이 겹쳐도 가장 마지막 요청만 화면에 반영합니다.
  if (renderVersion !== ordersRenderVersion || !currentUser || panel !== $('my-orders')) return;

  const heading = make('h3', '', '내 신청 내역');
  if (error || entitlementError) {
    console.error('[orders]', error || entitlementError);
    panel.replaceChildren(heading, make('p', '', '신청 내역을 불러오지 못했습니다.'));
    return;
  }

  const names = new Map(products.map(p => [p.id, p.name]));
  const entitlementByProduct = new Map((entitlements || []).map(item => [item.product_id, item]));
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
setupPage2AnimationReplay();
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
