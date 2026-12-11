/**
 * 추억의 문방구 종이 뽑기판 (450칸) - Vanilla JS
 */

// 1. 게임 기본 설정 상수
const STORAGE_KEY = 'retro_paper_lottery_v1';
const TOTAL_TICKETS = 450;

const RANK_CONFIG = [
  { rank: 1, label: '1등', total: 1 },
  { rank: 2, label: '2등', total: 3 },
  { rank: 3, label: '3등', total: 16 },
  { rank: 4, label: '4등', total: 100 },
  { rank: 5, label: '5등', total: 330 }
];

// 2. 애플리케이션 상태 객체
let tickets = [];
let isModalOpen = false;
let unfoldTimer = null;

// 3. 주요 DOM 요소 캐싱
const statusBoardEl = document.getElementById('statusBoard');
const totalCounterEl = document.getElementById('totalCounter');
const ticketGridEl = document.getElementById('ticketGrid');
const resetBtnEl = document.getElementById('resetBtn');

// 모달 관련 DOM 요소
const modalOverlayEl = document.getElementById('modalOverlay');
const modalTicketNumberEl = document.getElementById('modalTicketNumber');
const paperWrapperEl = document.getElementById('paperWrapper');
const paperInsideEl = document.getElementById('paperInside');
const modalRankBadgeEl = document.getElementById('modalRankBadge');
const closeModalBtnEl = document.getElementById('closeModalBtn');
const confettiContainerEl = document.getElementById('confettiContainer');

/**
 * 피셔-예이츠(Fisher-Yates) 무작위 셔플 알고리즘
 */
function fisherYatesShuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * 450개의 새 뽑기판 데이터 생성 및 셔플
 */
function createNewBoardData() {
  const rankPool = [];

  RANK_CONFIG.forEach(({ rank, total }) => {
    for (let i = 0; i < total; i++) {
      rankPool.push(rank);
    }
  });

  const shuffledRanks = fisherYatesShuffle(rankPool);

  return shuffledRanks.map((rank, index) => ({
    id: index + 1,
    rank: rank,
    opened: false
  }));
}

/**
 * localStorage에 현재 뽑기판 상태 저장
 */
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));
  } catch (error) {
    console.error('로컬 스토리지 저장 실패:', error);
  }
}

/**
 * localStorage에서 기존 상태 불러오기
 */
function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length === TOTAL_TICKETS) {
        tickets = parsed;
        return;
      }
    }
  } catch (error) {
    console.warn('저장된 데이터를 불러올 수 없어 새로 초기화합니다.', error);
  }

  tickets = createNewBoardData();
  saveState();
}

/**
 * 상단 현황판 (남은 개수 / 전체 개수) 렌더링
 */
function renderStatusBoard() {
  const remainingByRank = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let totalRemaining = 0;

  for (const ticket of tickets) {
    if (!ticket.opened) {
      remainingByRank[ticket.rank]++;
      totalRemaining++;
    }
  }

  totalCounterEl.textContent = `남은 뽑기: ${totalRemaining} / ${TOTAL_TICKETS}`;

  const fragment = document.createDocumentFragment();
  RANK_CONFIG.forEach(({ rank, label, total }) => {
    const remaining = remainingByRank[rank];
    const card = document.createElement('div');
    card.className = `rank-card${remaining === 0 ? ' sold-out' : ''}`;
    card.dataset.rank = rank;

    card.innerHTML = `
      <span class="rank-name">${label}</span>
      <span class="rank-count">${remaining} / ${total}</span>
    `;
    fragment.appendChild(card);
  });

  statusBoardEl.innerHTML = '';
  statusBoardEl.appendChild(fragment);
}

/**
 * 450칸 메인 뽑기판 렌더링
 */
function renderGrid() {
  const fragment = document.createDocumentFragment();

  tickets.forEach((ticket) => {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.dataset.id = ticket.id;

    if (ticket.opened) {
      cell.className = 'ticket-cell opened';
      cell.dataset.rank = ticket.rank;
      cell.disabled = true;
      cell.setAttribute('aria-label', `${ticket.id}번 뽑힘 - ${ticket.rank}등`);
      cell.innerHTML = `
        <span class="cell-num">${ticket.id}</span>
        <span class="cell-rank">${ticket.rank}등</span>
      `;
    } else {
      cell.className = 'ticket-cell';
      cell.setAttribute('aria-label', `${ticket.id}번 뽑기`);
      cell.textContent = ticket.id;
    }

    fragment.appendChild(cell);
  });

  ticketGridEl.innerHTML = '';
  ticketGridEl.appendChild(fragment);
}

/**
 * 특정 칸 1개만 즉시 DOM 업데이트
 */
function updateSingleCellDOM(ticket) {
  const cell = ticketGridEl.querySelector(`.ticket-cell[data-id="${ticket.id}"]`);
  if (!cell) return;

  cell.className = 'ticket-cell opened';
  cell.dataset.rank = ticket.rank;
  cell.disabled = true;
  cell.setAttribute('aria-label', `${ticket.id}번 뽑힘 - ${ticket.rank}등`);
  cell.innerHTML = `
    <span class="cell-num">${ticket.id}</span>
    <span class="cell-rank">${ticket.rank}등</span>
  `;
}

/**
 * 1~3등 당첨 시 컨페티 파티클 생성
 */
function launchConfetti(rank) {
  confettiContainerEl.innerHTML = '';
  const colors =
    rank === 1
      ? ['#ffd700', '#ffec8b', '#ff6b6b', '#ffffff', '#f39c12']
      : rank === 2
      ? ['#dfe6e9', '#74b9ff', '#a29bfe', '#ffffff']
      : ['#e17055', '#fab1a0', '#ffeaa7', '#fdcb6e'];

  const particleCount = rank === 1 ? 80 : rank === 2 ? 55 : 35;

  for (let i = 0; i < particleCount; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDuration = `${1.5 + Math.random() * 1.8}s`;
    piece.style.animationDelay = `${Math.random() * 0.35}s`;
    piece.style.transform = `rotate(${Math.random() * 360}deg)`;
    confettiContainerEl.appendChild(piece);
  }
}

/**
 * 종이 뽑기 모달 열기 및 3D 펼치기 연출 실행
 */
function openTicketModal(ticket) {
  isModalOpen = true;
  const rankInfo = RANK_CONFIG.find((r) => r.rank === ticket.rank);

  modalTicketNumberEl.textContent = `No. ${ticket.id}`;
  modalRankBadgeEl.textContent = rankInfo.label;

  paperInsideEl.className = `paper-inside tier-${ticket.rank}`;
  paperWrapperEl.classList.remove('unfold');
  confettiContainerEl.innerHTML = '';

  modalOverlayEl.classList.add('active');
  modalOverlayEl.setAttribute('aria-hidden', 'false');

  clearTimeout(unfoldTimer);
  unfoldTimer = setTimeout(() => {
    paperWrapperEl.classList.add('unfold');

    if (ticket.rank <= 3) {
      setTimeout(() => launchConfetti(ticket.rank), 250);
    }
  }, 180);
}

/**
 * 모달 닫기
 */
function closeModal() {
  if (!isModalOpen) return;
  isModalOpen = false;
  clearTimeout(unfoldTimer);
  modalOverlayEl.classList.remove('active');
  modalOverlayEl.setAttribute('aria-hidden', 'true');
  confettiContainerEl.innerHTML = '';
}

/**
 * 뽑기판 클릭 처리 (이벤트 위임)
 */
function handleGridClick(event) {
  const cell = event.target.closest('.ticket-cell');
  if (!cell || cell.classList.contains('opened') || isModalOpen) return;

  const ticketId = Number(cell.dataset.id);
  const ticket = tickets[ticketId - 1];
  if (!ticket || ticket.opened) return;

  ticket.opened = true;
  saveState();

  updateSingleCellDOM(ticket);
  renderStatusBoard();

  openTicketModal(ticket);
}

/**
 * 뽑기판 전체 초기화
 */
function handleResetBoard() {
  const confirmed = window.confirm(
    '정말 뽑기판을 초기화하시겠습니까?\n현재까지의 모든 뽑기 기록이 사라지고 450칸이 새로 섞입니다.'
  );
  if (!confirmed) return;

  closeModal();
  tickets = createNewBoardData();
  saveState();
  renderStatusBoard();
  renderGrid();
}

/**
 * 이벤트 리스너 등록 및 초기화
 */
function init() {
  loadState();
  renderStatusBoard();
  renderGrid();

  ticketGridEl.addEventListener('click', handleGridClick);
  resetBtnEl.addEventListener('click', handleResetBoard);

  closeModalBtnEl.addEventListener('click', closeModal);
  modalOverlayEl.addEventListener('click', (event) => {
    if (event.target === modalOverlayEl) {
      closeModal();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isModalOpen) {
      closeModal();
    }
  });
}

document.addEventListener('DOMContentLoaded', init);