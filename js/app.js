import {
  STATUS_DEFS,
  STUDY_MODES,
  detectDevice,
  loadState,
  saveState,
  getNextReviewAt,
  formatDuration,
  formatMinutes,
  uid
} from './store.js';
import {
  askTeacher,
  summarizeSessionEvents,
  gradeEssayWithAi,
  extractProblemFromPhoto,
  analyzeAudioWithAi,
  getAiConfig,
  saveAiConfig
} from './ai-adapter.js';

const TABS = [
  { id: 'home', label: '홈', icon: '🏠' },
  { id: 'study', label: '공부하기', icon: '🎧' },
  { id: 'review', label: '핵심복습', icon: '🔥' },
  { id: 'problems', label: '문제·유형', icon: '🧩' },
  { id: 'notes', label: '노트', icon: '📝' },
  { id: 'certs', label: '자격증', icon: '🎯' }
];

const device = detectDevice();
let state = loadState();
let currentTab = 'home';
let problemFilter = 'all';
let revealedIds = new Set();
let revealedKwIds = new Set();
let selectedChoices = {};   // { [problemId]: choiceText }
let essayDrafts = {};       // { [problemId]: userText }
let checkedResults = {};    // { [problemId]: { isCorrect?, matched?, missed? } }
let aiGrades = {};          // { [problemId]: text }
let mediaBlobs = {};        // { [eventId]: Blob | File } (메모리 내 AI 분석용)

// 실시간 공부하기 세션 상태 (다른 탭으로 이동해도 유지됨)
let activeSession = null;
let sessionTick = null;
let mediaRecorder = null;
let audioChunks = [];
let isRecording = false;
let wakeLock = null;
let showAddProblem = false;
let selectedProblemId = null;
let toastTimer = null;

function getCertProblemsIndexed(certId) {
  return state.problems
    .filter((p) => p.certId === certId)
    .map((p, idx) => ({ problem: p, num: idx + 1 }));
}

function findProblemById(problemId) {
  const cert = getActiveCert();
  return getCertProblemsIndexed(cert.id).find((x) => x.problem.id === problemId) || null;
}

function findProblemByNumberInText(text) {
  const m = String(text).match(/#?\s*(\d+)\s*(번|번\s*문제)?/);
  if (!m) return null;
  const num = Number(m[1]);
  if (!num) return null;
  const cert = getActiveCert();
  return getCertProblemsIndexed(cert.id).find((x) => x.num === num) || null;
}

function updateAiContextBar() {
  const bar = el('aiContextBar');
  const txt = el('aiContextText');
  if (!bar || !txt) return;
  const hit = selectedProblemId ? findProblemById(selectedProblemId) : null;
  if (!hit) {
    bar.classList.add('hidden');
    return;
  }
  const shortQ = hit.problem.question.length > 22
    ? `${hit.problem.question.slice(0, 22)}…`
    : hit.problem.question;
  txt.textContent = `#${hit.num} 연결됨 · ${shortQ}`;
  bar.classList.remove('hidden');
}

async function requestWakeLock() {
  if (!('wakeLock' in navigator)) return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { wakeLock = null; });
  } catch {
    wakeLock = null;
  }
}

async function releaseWakeLock() {
  if (!wakeLock) return;
  try { await wakeLock.release(); } catch {}
  wakeLock = null;
}

const el = (id) => document.getElementById(id);

function escapeHtml(str = '') {
  return String(str).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
}

function getActiveCert() {
  return state.certifications.find((c) => c.id === state.activeCertId) || state.certifications[0];
}

function persist() {
  saveState(state);
}

function showToast(msg) {
  const t = el('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 2200);
}

function renderNav() {
  const cert = getActiveCert();
  el('sidebarCertName').textContent = cert ? cert.name : '자격증 없음';
  el('mobileCertName').textContent = cert ? cert.name : '자격증 없음';
  el('deviceBadge').textContent = `현재 기기: ${device}`;

  el('sideNav').innerHTML = TABS.map((t) => `
    <button class="nav-item ${currentTab === t.id ? 'active' : ''}" data-tab="${t.id}" type="button">
      <span>${t.icon}</span><span>${t.label}</span>
    </button>
  `).join('');

  el('bottomNav').innerHTML = TABS.map((t) => `
    <button class="bnav-item ${currentTab === t.id ? 'active' : ''}" data-tab="${t.id}" type="button">
      <span class="bnav-ico">${t.icon}</span><span>${t.label}</span>
    </button>
  `).join('');

  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
}

function switchTab(tabId) {
  currentTab = tabId;
  renderAll();
}

function updateMiniBar() {
  const bar = el('studyMiniBar');
  if (!activeSession || currentTab === 'study') {
    bar.classList.add('hidden');
    return;
  }
  const mode = STUDY_MODES.find((m) => m.id === activeSession.mode);
  const elapsed = Math.floor((Date.now() - activeSession.startedAt) / 1000);
  el('miniBarMode').textContent = mode ? mode.title : '공부 중';
  el('miniBarTimer').textContent = formatDuration(elapsed);
  el('miniBarRec').classList.toggle('hidden', !isRecording);
  bar.classList.remove('hidden');
}

function startStudySession(modeId = 'book') {
  if (activeSession) return;
  const cert = getActiveCert();
  activeSession = {
    id: uid('sess'),
    certId: cert.id,
    mode: modeId,
    device,
    startedAt: Date.now(),
    endedAt: null,
    durationSec: 0,
    events: []
  };
  sessionTick = setInterval(() => {
    if (!activeSession) return;
    const elapsed = Math.floor((Date.now() - activeSession.startedAt) / 1000);
    const clock = el('sessionClock');
    if (clock) clock.textContent = formatDuration(elapsed);
    updateMiniBar();
  }, 1000);
  showToast('공부하기 세션 시작! 화면 꺼짐 방지 활성화');
  requestWakeLock();
  renderAll();
}

async function stopStudySession() {
  if (!activeSession) return;
  if (isRecording) stopRecording();

  activeSession.endedAt = Date.now();
  activeSession.durationSec = Math.max(1, Math.floor((activeSession.endedAt - activeSession.startedAt) / 1000));
  state.sessions.unshift(activeSession);

  const cert = getActiveCert();
  const digest = await summarizeSessionEvents(activeSession.events, cert.name);
  if (digest.summary) {
    state.notes.unshift({
      id: uid('n'),
      certId: cert.id,
      type: 'summary',
      title: digest.summary.title,
      body: digest.summary.body,
      answer: '',
      createdAt: Date.now()
    });
  }
  digest.whyNotes.forEach((w) => {
    state.notes.unshift({
      id: uid('n'),
      certId: cert.id,
      type: 'why',
      ...w,
      createdAt: Date.now()
    });
  });

  clearInterval(sessionTick);
  sessionTick = null;
  activeSession = null;
  await releaseWakeLock();
  persist();
  showToast('세션 저장 완료! 요약/궁금증이 노트에 담겼어요.');
  renderAll();
}

function addSessionEvent(type, text, meta = {}) {
  if (!activeSession) startStudySession('book');
  const id = uid('ev');
  activeSession.events.unshift({
    id,
    type,
    at: Date.now(),
    text,
    meta
  });
  renderAll();
  return id;
}

async function toggleRecording() {
  if (!activeSession) startStudySession('book');
  if (isRecording) {
    stopRecording();
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    addSessionEvent('audio', '마이크 권한/환경 미지원 — 녹음 메타 기록');
    showToast('이 브라우저에서는 녹음 권한이 필요합니다.');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioChunks = [];
    mediaRecorder = new MediaRecorder(stream);
    mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) audioChunks.push(e.data); };
    mediaRecorder.onstop = () => {
      const blob = new Blob(audioChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
      const sizeKb = Math.round(blob.size / 1024);
      const audioUrl = URL.createObjectURL(blob);
      const evId = addSessionEvent('audio', `셀프 녹음 저장 (${sizeKb} KB)`, { audioUrl });
      mediaBlobs[evId] = blob;
      stream.getTracks().forEach((tr) => tr.stop());
    };
    mediaRecorder.start();
    isRecording = true;
    showToast('녹음 시작!');
    renderAll();
  } catch {
    showToast('마이크 권한을 허용해 주세요.');
  }
}

function stopRecording() {
  if (mediaRecorder && isRecording) {
    mediaRecorder.stop();
  }
  isRecording = false;
  renderAll();
}

function setProblemStatus(problemId, code) {
  const p = state.problems.find((x) => x.id === problemId);
  if (!p) return;
  const prev = p.status;
  p.status = code;
  p.history.push({ status: code, at: Date.now() });
  p.nextReviewAt = getNextReviewAt(code);
  if (activeSession) {
    activeSession.events.unshift({
      id: uid('ev'),
      type: 'problem',
      at: Date.now(),
      text: `문제 표시 ${prev} → ${code}`,
      meta: { problemId }
    });
  }
  persist();
  if (prev === 'V' && code === '□') {
    showToast('좋아요! V → □ (이해함) 전환 🎉');
  } else {
    showToast(`${code} 표시 완료`);
  }
  renderAll();
}

// ---------- Views ----------

function renderHome() {
  const cert = getActiveCert();
  const problems = state.problems.filter((p) => p.certId === cert.id);
  const due = problems.filter((p) => p.nextReviewAt <= Date.now());
  const vCount = problems.filter((p) => p.status === 'V').length;
  const needReviewCount = problems.filter((p) => ['V', '/', '△'].includes(p.status)).length;
  const understoodCount = problems.filter((p) => ['□', 'O'].includes(p.status)).length;
  const masteryPct = problems.length ? Math.round((understoodCount / problems.length) * 100) : 0;
  const dday = cert.examDate
    ? Math.ceil((new Date(cert.examDate).getTime() - Date.now()) / 86400000)
    : null;
  const dailyPace = dday && dday > 0 ? Math.max(1, Math.ceil(needReviewCount / dday)) : needReviewCount;

  const certSessions = state.sessions.filter((s) => s.certId === cert.id);
  const byDevice = {};
  const byMode = {};
  let totalSec = 0;
  certSessions.forEach((s) => {
    totalSec += s.durationSec;
    byDevice[s.device] = (byDevice[s.device] || 0) + s.durationSec;
    byMode[s.mode] = (byMode[s.mode] || 0) + s.durationSec;
  });

  const deviceBars = Object.entries(byDevice).map(([dev, sec]) => {
    const pct = totalSec ? Math.round((sec / totalSec) * 100) : 0;
    return `
      <div class="bar-row">
        <div class="bar-label"><span>${escapeHtml(dev)}</span><span>${formatMinutes(sec)} (${pct}%)</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
      </div>`;
  }).join('') || '<div class="card-muted">아직 기록된 공부 세션이 없습니다.</div>';

  const modeBars = Object.entries(byMode).map(([modeId, sec]) => {
    const m = STUDY_MODES.find((x) => x.id === modeId);
    const pct = totalSec ? Math.round((sec / totalSec) * 100) : 0;
    return `
      <div class="bar-row">
        <div class="bar-label"><span>${m ? m.title : modeId}</span><span>${formatMinutes(sec)} (${pct}%)</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
      </div>`;
  }).join('') || '<div class="card-muted">공부하기 탭에서 첫 세션을 시작해 보세요.</div>';

  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">${escapeHtml(cert.name)}</h1>
        <p class="page-sub">오늘도 옆에 AI 선생님과 함께 기억에 남는 복습을 해볼까요?</p>
      </div>
      ${dday !== null ? `<span class="tag accent">D-${dday >= 0 ? dday : `+${Math.abs(dday)}`}</span>` : ''}
    </div>

    <section class="card hero">
      <div class="kpi-row">
        <div>
          <div class="card-muted">오늘의 복습 미션</div>
          <div class="stat-big">${due.length}개 <span style="font-size:15px;font-weight:600;color:var(--muted)">(약 ${Math.max(2, due.length * 2)}분)</span></div>
        </div>
        <div class="action-bar">
          <button class="btn primary" id="goStudyBtn" type="button">${activeSession ? '공부 화면으로 돌아가기' : '공부하기 시작'}</button>
          <button class="btn" id="goReviewBtn" type="button">복습 풀기</button>
        </div>
      </div>
    </section>

    <div class="grid-3">
      <div class="card">
        <div class="card-muted">이해도 (□ + O)</div>
        <div class="stat-big" style="color:var(--ok)">${masteryPct}%</div>
        <div class="bar-track" style="margin-top:8px;"><div class="bar-fill" style="width:${masteryPct}%"></div></div>
      </div>
      <div class="card">
        <div class="card-muted">아예 모름 (V) / D-day 페이싱</div>
        <div class="stat-big" style="color:var(--danger)">${vCount} <span style="font-size:13px;font-weight:600;color:var(--muted)">하루 ${dailyPace}개 권장</span></div>
      </div>
      <div class="card">
        <div class="card-muted">총 실공부시간</div>
        <div class="stat-big" style="color:var(--accent)">${formatMinutes(totalSec)}</div>
      </div>
    </div>

    <div class="grid-2">
      <section class="card">
        <h2 class="card-title">기기별 실공부시간</h2>
        ${deviceBars}
      </section>
      <section class="card">
        <h2 class="card-title">상황(모드)별 실공부시간</h2>
        ${modeBars}
      </section>
    </div>
  `;
}

function renderStudy() {
  const modeId = activeSession ? activeSession.mode : 'book';
  const elapsed = activeSession ? Math.floor((Date.now() - activeSession.startedAt) / 1000) : 0;

  const modesHtml = STUDY_MODES.map((m) => `
    <button class="mode-card ${modeId === m.id ? 'active' : ''}" data-select-mode="${m.id}" type="button">
      <strong>${m.title}</strong>
      <span>${m.desc}</span>
    </button>
  `).join('');

  const eventsHtml = activeSession && activeSession.events.length
    ? activeSession.events.map((ev) => {
        const icon = ev.type === 'audio' ? '🎙' : ev.type === 'photo' ? '📷' : ev.type === 'problem' ? '🧩' : '✎';
        const d = new Date(ev.at);
        const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        return `
          <div class="tl-item" style="flex-direction:column;gap:6px;">
            <div style="display:flex;gap:10px;justify-content:space-between;align-items:center;flex-wrap:wrap;">
              <div style="display:flex;gap:10px;align-items:center;">
                <span class="tl-time">${hm}</span>
                <span>${icon} ${escapeHtml(ev.text)}</span>
              </div>
              ${ev.type === 'audio' && mediaBlobs[ev.id]
                ? `<button class="chip-btn accent" data-analyze-audio="${ev.id}" type="button">✦ AI 요약·질문 포착</button>`
                : ''}
              ${ev.type === 'photo' && mediaBlobs[ev.id]
                ? `<button class="chip-btn accent" data-extract-photo="${ev.id}" type="button">✦ AI 문제 추출</button>`
                : ''}
            </div>
            ${ev.meta?.audioUrl ? `<audio controls src="${ev.meta.audioUrl}" style="width:100%;height:34px;"></audio>` : ''}
          </div>`;
      }).join('')
    : '<div class="card-muted">세션을 시작하고 녹음 · 사진 · 메모를 남기면 시간순으로 여기에 쌓입니다.</div>';

  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">공부하기</h1>
        <p class="page-sub">활성화하면 다른 탭으로 넘어가도 미니 바로 계속 유지됩니다 · 기기: ${device}</p>
      </div>
    </div>

    <div class="grid-3">${modesHtml}</div>

    <section class="card hero">
      <div class="card-muted">${activeSession ? '실시간 세션 진행 중' : '대기 중 — 모드를 선택하고 시작하세요'}</div>
      <div class="session-clock" id="sessionClock">${formatDuration(elapsed)}</div>
      <div class="action-bar">
        ${activeSession
          ? `<button class="btn danger" id="stopSessionBtn" type="button">공부 끝 & 정리하기</button>`
          : `<button class="btn primary" id="startSessionBtn" type="button">공부하기 시작</button>`}
        <button class="btn ${isRecording ? 'recording' : ''}" id="toggleRecBtn" type="button">${isRecording ? '● 녹음 중지' : '🎙 녹음 시작'}</button>
        <label class="btn" style="display:inline-flex;align-items:center;gap:6px;">
          📷 사진 촬영/추가
          <input type="file" accept="image/*" capture="environment" id="photoInput" class="hidden" />
        </label>
        <button class="btn" id="studyAiBtn" type="button">✦ AI 선생님</button>
      </div>

      <form class="memo-row" id="memoForm">
        <input type="text" id="memoInput" placeholder="생각나는 것 / '왜 그러지?' 질문을 바로 적어두세요" />
        <button class="btn primary" type="submit">메모</button>
      </form>
    </section>

    <section class="card">
      <h2 class="card-title">이번 세션 타임라인</h2>
      <div class="timeline">${eventsHtml}</div>
    </section>
  `;
}

function renderCoreReview() {
  const cert = getActiveCert();
  const indexed = getCertProblemsIndexed(cert.id);
  const targets = indexed.filter((x) => ['V', '/', '△'].includes(x.problem.status));
  const vCount = targets.filter((x) => x.problem.status === 'V').length;
  const slashCount = targets.filter((x) => x.problem.status === '/').length;
  const triCount = targets.filter((x) => x.problem.status === '△').length;

  const certClusters = state.clusters.filter((c) => c.certId === cert.id);
  const grouped = certClusters.map((c) => ({
    cluster: c,
    items: targets.filter((x) => x.problem.clusterId === c.id)
  })).filter((g) => g.items.length > 0);

  const unclustered = targets.filter((x) => !x.problem.clusterId || !certClusters.some((c) => c.id === x.problem.clusterId));
  if (unclustered.length) {
    grouped.push({
      cluster: { id: 'cl_none', title: '미분류 핵심 문제', summary: '유형 묶음 없이 등록된 V / / / △ 문제' },
      items: unclustered
    });
  }

  const groupsHtml = grouped.map(({ cluster, items }) => `
    <section class="card review-cluster">
      <div class="kpi-row">
        <div>
          <h2 class="card-title" style="margin:0;">${escapeHtml(cluster.title)}</h2>
          <div class="card-muted" style="margin-top:4px;">${escapeHtml(cluster.summary || '비슷한 개념끼리 묶어 이해하기')}</div>
        </div>
        <span class="tag v">${items.length}개 남음</span>
      </div>
      ${items.map(({ problem: p, num }) => {
        const kwShown = revealedKwIds.has(p.id);
        const strip = STATUS_DEFS.map((s) => `
          <button class="sym-btn ${s.css} ${p.status === s.code ? 'active' : ''}"
            data-pid="${p.id}" data-code="${s.code}" title="${s.label}" type="button">${s.code}</button>
        `).join('');
        return `
          <div class="review-item">
            <div class="kpi-row">
              <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                <span class="prob-num">#${num}</span>
                <span class="tag">${p.type === 'essay' ? '서술형' : '객관식'}</span>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button class="chip-btn" data-toggle-kw="${p.id}" type="button">${kwShown ? '키워드 가리기' : '키워드 확인'}</button>
                <button class="chip-btn accent" data-ask-pid="${p.id}" type="button">✦ AI 질문</button>
              </div>
            </div>
            <div style="font-size:14px;font-weight:600;line-height:1.45;">${escapeHtml(p.question)}</div>
            ${(p.keywords || []).length ? `
              <div style="display:flex;flex-wrap:wrap;gap:6px;" class="${kwShown ? '' : 'kw-hidden'}" data-toggle-kw="${p.id}">
                ${p.keywords.map((k) => `<span class="tag accent">${escapeHtml(k)}</span>`).join('')}
              </div>
            ` : ''}
            ${kwShown ? `
              <div class="card-muted" style="line-height:1.45;">
                <strong style="color:var(--text);">정답:</strong> ${escapeHtml(p.answer)}<br/>
                ${escapeHtml(p.explanation)}
              </div>
            ` : ''}
            <div class="symbol-strip" style="margin-top:2px;">${strip}</div>
          </div>
        `;
      }).join('')}
    </section>
  `).join('') || `
    <section class="card hero" style="text-align:center;padding:28px 16px;">
      <div style="font-size:24px;">🎉</div>
      <div style="font-weight:700;margin-top:6px;">핵심복습 대상(V · / · △)을 모두 끝냈습니다!</div>
      <div class="card-muted" style="margin-top:4px;">이제 □(이해함) / O(아는 것) 장기 복습만 가볍게 확인하세요.</div>
    </section>
  `;

  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">핵심복습</h1>
        <p class="page-sub">V(모름) · /(틀림) · △(다시 볼 것)만 유형별로 묶어 V → □ 이해함까지 끌어올립니다</p>
      </div>
    </div>

    <div class="grid-3">
      <div class="card"><div class="card-muted">V (아예 모름)</div><div class="stat-big" style="color:var(--danger)">${vCount}</div></div>
      <div class="card"><div class="card-muted">/ (틀림)</div><div class="stat-big" style="color:#fb923c">${slashCount}</div></div>
      <div class="card"><div class="card-muted">△ (다시 볼 것)</div><div class="stat-big" style="color:var(--warn)">${triCount}</div></div>
    </div>

    <div class="stack">${groupsHtml}</div>
  `;
}

function renderProblems() {
  const cert = getActiveCert();
  const indexed = getCertProblemsIndexed(cert.id);
  const filtered = problemFilter === 'all' ? indexed : indexed.filter((x) => x.problem.status === problemFilter);

  const filterHtml = [
    { id: 'all', label: '전체' },
    ...STATUS_DEFS.map((s) => ({ id: s.code, label: s.code }))
  ].map((f) => `
    <button class="chip-btn ${problemFilter === f.id ? 'accent' : ''}" data-filter="${f.id}" type="button">${f.label}</button>
  `).join('');

  const listHtml = filtered.map(({ problem: p, num }) => {
    const cluster = state.clusters.find((c) => c.id === p.clusterId);
    const revealed = revealedIds.has(p.id);
    const chosen = selectedChoices[p.id] || '';
    const result = checkedResults[p.id] || null;
    const strip = STATUS_DEFS.map((s) => `
      <button class="sym-btn ${s.css} ${p.status === s.code ? 'active' : ''}"
        data-pid="${p.id}" data-code="${s.code}" title="${s.label}" type="button">${s.code}</button>
    `).join('');

    const choicesHtml = p.choices.length ? `
      <div class="choices-list">
        ${p.choices.map((c, i) => {
          let cls = 'choice-btn';
          if (result) {
            if (c === p.answer) cls += ' correct';
            else if (c === chosen && !result.isCorrect) cls += ' wrong';
          } else if (c === chosen) {
            cls += ' selected';
          }
          return `
            <button class="${cls}" data-pick-pid="${p.id}" data-pick-val="${escapeHtml(c)}" type="button" ${result ? 'disabled' : ''}>
              <span class="choice-num">${i + 1}</span>
              <span>${escapeHtml(c)}</span>
            </button>
          `;
        }).join('')}
      </div>
    ` : '';

    const essayHtml = p.type === 'essay' ? `
      <textarea class="essay-input" rows="2" data-essay-pid="${p.id}" placeholder="떠오르는 키워드나 내 답안을 먼저 적어보고 [답 확인]을 눌러보세요">${escapeHtml(essayDrafts[p.id] || '')}</textarea>
    ` : '';

    let resultBadgeHtml = '';
    if (result) {
      if (p.type === 'mcq' && p.choices.length) {
        resultBadgeHtml = result.isCorrect
          ? `<span class="result-badge ok">정답!</span>`
          : `<span class="result-badge bad">오답 · 정답 확인</span>`;
      } else if (typeof result.total === 'number' && result.total > 0) {
        resultBadgeHtml = `<span class="result-badge ${result.matched.length === result.total ? 'ok' : 'bad'}">키워드 ${result.matched.length}/${result.total} 포함</span>`;
      }
    }

    const kwHtml = (p.keywords || []).map((k) => {
      if (result && Array.isArray(result.matched)) {
        const hit = result.matched.includes(k);
        return `<span class="tag ${hit ? 'hit' : 'miss'}">${hit ? '✓ ' : ''}${escapeHtml(k)}</span>`;
      }
      return `<span class="tag">${escapeHtml(k)}</span>`;
    }).join('');

    return `
      <article class="card">
        <div class="kpi-row">
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <span class="prob-num">#${num}</span>
            <span class="tag">${p.type === 'essay' ? '서술형' : '객관식'}</span>
            ${cluster ? `<span class="tag accent">${escapeHtml(cluster.title)}</span>` : ''}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="chip-btn accent" data-ask-pid="${p.id}" type="button">✦ AI 질문</button>
          </div>
        </div>
        <p style="margin:10px 0 6px;line-height:1.5;font-weight:600;">${escapeHtml(p.question)}</p>
        ${choicesHtml}
        ${essayHtml}
        <div class="check-row">
          ${result
            ? `<button class="btn" data-reset-pid="${p.id}" type="button">다시 풀기</button>`
            : `<button class="btn primary" data-check-pid="${p.id}" type="button">답 확인</button>`}
          ${p.type === 'essay'
            ? `<button class="chip-btn accent" data-ai-grade="${p.id}" type="button">✦ AI 정밀 채점</button>`
            : ''}
          <button class="chip-btn" data-toggle-ans="${p.id}" type="button">${revealed ? '해설 접기' : '해설 보기'}</button>
          ${resultBadgeHtml}
        </div>
        ${aiGrades[p.id] ? `<div class="problem-answer" style="white-space:pre-wrap;line-height:1.5;border-color:rgba(56,189,248,0.45);">${escapeHtml(aiGrades[p.id])}</div>` : ''}
        <div class="kw-list">${kwHtml}</div>
        <div class="symbol-strip" aria-label="원클릭 상태 표시">${strip}</div>
        ${revealed ? `
          <div class="problem-answer">
            <div><strong>정답/키워드:</strong> ${escapeHtml(p.answer)}</div>
            <div style="margin-top:6px;color:var(--muted);">${escapeHtml(p.explanation)}</div>
          </div>
        ` : ''}
      </article>
    `;
  }).join('') || '<div class="card card-muted">해당 상태의 문제가 없습니다.</div>';

  const certClusters = state.clusters.filter((c) => c.certId === cert.id);
  const addFormHtml = showAddProblem ? `
    <section class="card">
      <h2 class="card-title">새 문제 추가</h2>
      <form id="addProblemForm" class="stack">
        <div class="grid-2">
          <div class="field">
            <select id="newProbType">
              <option value="mcq">객관식</option>
              <option value="essay">서술형 / 실기</option>
            </select>
          </div>
          <div class="field">
            <select id="newProbStatus">
              ${STATUS_DEFS.map((s) => `<option value="${s.code}">${s.code} (${s.label})</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field"><textarea id="newProbQuestion" rows="2" placeholder="문제 내용을 입력하세요" required></textarea></div>
        <div class="field"><input id="newProbAnswer" placeholder="정답 또는 핵심 모범답안" /></div>
        <div class="field"><input id="newProbKeywords" placeholder="핵심 키워드 (쉼표로 구분, 예: 상호배제, 비선점)" /></div>
        <div class="field"><input id="newProbCluster" list="clusterOptions" placeholder="유사 유형 묶음 이름 (선택, 없으면 새로 생성)" />
          <datalist id="clusterOptions">
            ${certClusters.map((c) => `<option value="${escapeHtml(c.title)}"></option>`).join('')}
          </datalist>
        </div>
        <div class="field"><textarea id="newProbExplanation" rows="2" placeholder="쉽게 이해되는 해설 / 암기 팁"></textarea></div>
        <div class="action-bar">
          <button class="btn primary" type="submit">문제 저장</button>
          <button class="btn" id="cancelAddProblem" type="button">취소</button>
        </div>
      </form>
    </section>
  ` : '';

  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">문제·유형</h1>
        <p class="page-sub">기호를 한 번만 눌러 상태를 전환하세요 (V → □ 이해함 → O)</p>
      </div>
      <div class="filter-row">
        <button class="chip-btn accent" id="toggleAddProblemBtn" type="button">${showAddProblem ? '닫기' : '+ 문제 추가'}</button>
        ${filterHtml}
      </div>
    </div>
    ${addFormHtml}
    <div class="stack">${listHtml}</div>
  `;
}

function renderNotes() {
  const cert = getActiveCert();
  const notes = state.notes.filter((n) => n.certId === cert.id);
  const whys = notes.filter((n) => n.type === 'why');
  const summaries = notes.filter((n) => n.type === 'summary');

  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">노트</h1>
        <p class="page-sub">녹음·메모 요약본과 "왜 그러지?" 질문·해설 모음</p>
      </div>
    </div>

    <section class="card">
      <h2 class="card-title">"왜 그러지?" 질문 & AI 해설 (${whys.length})</h2>
      <div class="stack">
        ${whys.map((w) => `
          <div class="problem-answer" style="margin-top:0;">
            <div style="font-weight:700;">? ${escapeHtml(w.title)}</div>
            <div class="card-muted" style="margin-top:4px;">${escapeHtml(w.body)}</div>
            <div style="margin-top:8px;line-height:1.5;">${escapeHtml(w.answer)}</div>
          </div>
        `).join('') || '<div class="card-muted">아직 포착된 궁금증이 없습니다. 공부하기 메모에 "왜 그러지?"를 남겨보세요.</div>'}
      </div>
    </section>

    <section class="card">
      <h2 class="card-title">요약본 (${summaries.length})</h2>
      <div class="stack">
        ${summaries.map((s) => `
          <div class="problem-answer" style="margin-top:0;">
            <div style="font-weight:700;">${escapeHtml(s.title)}</div>
            <div style="margin-top:6px;white-space:pre-wrap;line-height:1.5;">${escapeHtml(s.body)}</div>
          </div>
        `).join('') || '<div class="card-muted">아직 요약본이 없습니다.</div>'}
      </div>
    </section>
  `;
}

function renderCerts() {
  const aiCfg = getAiConfig();
  const list = state.certifications.map((c) => `
    <div class="card kpi-row">
      <div>
        <div style="font-weight:700;">${escapeHtml(c.name)}</div>
        <div class="card-muted">${c.examDate ? `시험일: ${c.examDate}` : '시험일 미정'} · ${c.hasEssay ? '서술형/실기 포함' : '객관식 위주'}</div>
      </div>
      <button class="chip-btn ${c.id === state.activeCertId ? 'accent' : ''}" data-use-cert="${c.id}" type="button">
        ${c.id === state.activeCertId ? '선택됨' : '전환'}
      </button>
    </div>
  `).join('');

  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">자격증 · 설정</h1>
        <p class="page-sub">각 자격증 공간을 분리해서 관리합니다 (추후 지인 계정 분리 확장)</p>
      </div>
    </div>

    <div class="stack">${list}</div>

    <section class="card">
      <h2 class="card-title">새 자격증 등록</h2>
      <form id="addCertForm" class="stack">
        <div class="field"><input id="newCertName" placeholder="예: 빅데이터분석기사" required /></div>
        <div class="field"><input id="newCertDate" type="date" /></div>
        <div><button class="btn primary" type="submit">자격증 추가</button></div>
      </form>
    </section>

    <section class="card">
      <h2 class="card-title">✦ AI 선생님 연결 (Gemini API)</h2>
      <p class="card-muted" style="margin:0 0 10px;">키는 내 기기 브라우저에만 저장되며 GitHub에는 절대 올라가지 않습니다.</p>
      <form id="aiConfigForm" class="stack">
        <div class="field"><input id="aiApiKeyInput" type="password" value="${escapeHtml(aiCfg.apiKey)}" placeholder="Gemini API Key (비워두면 데모 모드)" /></div>
        <div class="field"><input id="aiModelInput" value="${escapeHtml(aiCfg.model)}" placeholder="gemini-2.5-flash" /></div>
        <div class="action-bar">
          <button class="btn primary" type="submit">AI 설정 저장</button>
          <span class="tag ${aiCfg.apiKey ? 'box' : ''}">${aiCfg.apiKey ? '실제 AI 연결됨' : '데모 모드'}</span>
        </div>
      </form>
    </section>

    <section class="card">
      <h2 class="card-title">데이터 백업 · 복원 (기기 이동용)</h2>
      <p class="card-muted" style="margin:0 0 10px;">Supabase 동기화 전까지 JSON 파일로 폰 · 아이패드 · PC 간에 옮길 수 있어요.</p>
      <div class="action-bar">
        <button class="btn" id="exportDataBtn" type="button">백업 다운로드 (JSON)</button>
        <label class="btn" style="display:inline-flex;align-items:center;">
          백업 불러오기
          <input type="file" accept="application/json" id="importDataInput" class="hidden" />
        </label>
      </div>
    </section>
  `;
}

function renderContent() {
  const views = {
    home: renderHome,
    study: renderStudy,
    review: renderCoreReview,
    problems: renderProblems,
    notes: renderNotes,
    certs: renderCerts
  };
  el('appContent').innerHTML = (views[currentTab] || renderHome)();
  bindViewEvents();
}

function bindViewEvents() {
  el('goStudyBtn')?.addEventListener('click', () => {
    if (!activeSession) startStudySession('book');
    switchTab('study');
  });
  el('goReviewBtn')?.addEventListener('click', () => {
    switchTab('review');
  });

  document.querySelectorAll('[data-select-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (activeSession) {
        activeSession.mode = btn.dataset.selectMode;
        showToast('공부 모드를 변경했습니다.');
        renderAll();
      } else {
        startStudySession(btn.dataset.selectMode);
      }
    });
  });

  el('startSessionBtn')?.addEventListener('click', () => startStudySession('book'));
  el('stopSessionBtn')?.addEventListener('click', stopStudySession);
  el('toggleRecBtn')?.addEventListener('click', toggleRecording);
  el('studyAiBtn')?.addEventListener('click', openAiDrawer);

  el('photoInput')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const evId = addSessionEvent('photo', `문제/교재 사진 등록: ${file.name}`);
    mediaBlobs[evId] = file;
    showToast('사진 기록 완료! [✦ AI 문제 추출]로 자동 등록하세요.');
    e.target.value = '';
  });

  document.querySelectorAll('[data-extract-photo]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const evId = btn.dataset.extractPhoto;
      const file = mediaBlobs[evId];
      if (!file) return;
      btn.disabled = true;
      btn.textContent = '추출 중…';
      try {
        const cert = getActiveCert();
        const certClusters = state.clusters.filter((c) => c.certId === cert.id);
        const extracted = await extractProblemFromPhoto(file, cert.name, certClusters.map((c) => c.title));
        let clusterId = '';
        if (extracted.clusterTitle) {
          let existing = certClusters.find((c) => c.title === extracted.clusterTitle);
          if (!existing) {
            existing = { id: uid('cl'), certId: cert.id, title: extracted.clusterTitle, summary: '' };
            state.clusters.push(existing);
          }
          clusterId = existing.id;
        }
        state.problems.unshift({
          id: uid('p'),
          certId: cert.id,
          type: extracted.type === 'mcq' ? 'mcq' : 'essay',
          clusterId,
          question: extracted.question,
          choices: Array.isArray(extracted.choices) ? extracted.choices : [],
          answer: extracted.answer || '',
          keywords: Array.isArray(extracted.keywords) ? extracted.keywords : [],
          explanation: extracted.explanation || '',
          status: 'V',
          history: [{ status: 'V', at: Date.now() }],
          nextReviewAt: getNextReviewAt('V')
        });
        persist();
        showToast('사진에서 문제를 자동 등록했어요! (문제·유형 탭 확인)');
        renderAll();
      } catch (err) {
        btn.disabled = false;
        btn.textContent = '✦ AI 문제 추출';
        if (err.message === 'NO_API_KEY') {
          showToast('[자격증 · 설정] 탭에 Gemini API 키를 먼저 입력하세요.');
        } else {
          showToast(`추출 실패: ${err.message}`);
        }
      }
    });
  });

  document.querySelectorAll('[data-analyze-audio]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const evId = btn.dataset.analyzeAudio;
      const blob = mediaBlobs[evId];
      if (!blob) return;
      btn.disabled = true;
      btn.textContent = '분석 중…';
      try {
        const cert = getActiveCert();
        const result = await analyzeAudioWithAi(blob, cert.name);
        if (result.summaryTitle || result.summaryBody) {
          state.notes.unshift({
            id: uid('n'),
            certId: cert.id,
            type: 'summary',
            title: result.summaryTitle || `${cert.name} 녹음 요약`,
            body: result.summaryBody || '',
            answer: '',
            createdAt: Date.now()
          });
        }
        (result.whyNotes || []).forEach((w) => {
          state.notes.unshift({
            id: uid('n'),
            certId: cert.id,
            type: 'why',
            title: w.title,
            body: '셀프 녹음 AI 자동 포착됨',
            answer: w.answer || '',
            createdAt: Date.now()
          });
        });
        persist();
        showToast(`녹음 분석 완료! 요약 & 궁금증 ${(result.whyNotes || []).length}건 저장`);
        renderAll();
      } catch (err) {
        btn.disabled = false;
        btn.textContent = '✦ AI 요약·질문 포착';
        if (err.message === 'NO_API_KEY') {
          showToast('[자격증 · 설정] 탭에 Gemini API 키를 먼저 입력하세요.');
        } else {
          showToast(`분석 실패: ${err.message}`);
        }
      }
    });
  });

  el('memoForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = el('memoInput');
    const txt = input.value.trim();
    if (!txt) return;
    addSessionEvent('memo', txt);
    input.value = '';
  });

  document.querySelectorAll('[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      problemFilter = btn.dataset.filter;
      renderContent();
    });
  });

  el('toggleAddProblemBtn')?.addEventListener('click', () => {
    showAddProblem = !showAddProblem;
    renderContent();
  });
  el('cancelAddProblem')?.addEventListener('click', () => {
    showAddProblem = false;
    renderContent();
  });
  el('addProblemForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const cert = getActiveCert();
    const question = el('newProbQuestion').value.trim();
    if (!question) return;
    const type = el('newProbType').value;
    const status = el('newProbStatus').value;
    const answer = el('newProbAnswer').value.trim();
    const explanation = el('newProbExplanation').value.trim();
    const keywords = el('newProbKeywords').value.split(',').map((k) => k.trim()).filter(Boolean);
    const clusterTitle = el('newProbCluster').value.trim();
    let clusterId = '';
    if (clusterTitle) {
      let existing = state.clusters.find((c) => c.certId === cert.id && c.title === clusterTitle);
      if (!existing) {
        existing = { id: uid('cl'), certId: cert.id, title: clusterTitle, summary: '' };
        state.clusters.push(existing);
      }
      clusterId = existing.id;
    }
    state.problems.unshift({
      id: uid('p'),
      certId: cert.id,
      type,
      clusterId,
      question,
      choices: [],
      answer,
      keywords,
      explanation,
      status,
      history: [{ status, at: Date.now() }],
      nextReviewAt: getNextReviewAt(status)
    });
    showAddProblem = false;
    persist();
    showToast('새 문제가 추가됐어요!');
    renderAll();
  });

  document.querySelectorAll('[data-pid][data-code]').forEach((btn) => {
    btn.addEventListener('click', () => setProblemStatus(btn.dataset.pid, btn.dataset.code));
  });

  document.querySelectorAll('[data-pick-pid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pid = btn.dataset.pickPid;
      selectedChoices[pid] = btn.dataset.pickVal;
      renderContent();
    });
  });

  document.querySelectorAll('[data-essay-pid]').forEach((ta) => {
    ta.addEventListener('input', () => {
      essayDrafts[ta.dataset.essayPid] = ta.value;
    });
  });

  document.querySelectorAll('[data-check-pid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pid = btn.dataset.checkPid;
      const hit = findProblemById(pid);
      if (!hit) return;
      const p = hit.problem;
      if (p.type === 'mcq' && p.choices.length) {
        const chosen = selectedChoices[pid];
        if (!chosen) {
          showToast('먼저 보기를 하나 선택해 주세요!');
          return;
        }
        const isCorrect = chosen === p.answer;
        checkedResults[pid] = { isCorrect };
        revealedIds.add(pid);
        if (activeSession) {
          activeSession.events.unshift({
            id: uid('ev'),
            type: 'problem',
            at: Date.now(),
            text: `#${hit.num} 풀이 결과: ${isCorrect ? '정답' : '오답'}`
          });
        }
        showToast(isCorrect ? `#${hit.num} 정답! 아는 것이면 O/□로 체크하세요` : `#${hit.num} 오답! 해설 보고 V// 표시해두세요`);
      } else {
        const draft = (essayDrafts[pid] || '').replace(/\s+/g, '').toLowerCase();
        const kws = p.keywords || [];
        const matched = kws.filter((k) => {
          const clean = k.replace(/\(.*?\)/g, '').replace(/\s+/g, '').toLowerCase();
          return clean && draft.includes(clean);
        });
        checkedResults[pid] = { matched, total: kws.length };
        revealedIds.add(pid);
        if (activeSession) {
          activeSession.events.unshift({
            id: uid('ev'),
            type: 'problem',
            at: Date.now(),
            text: `#${hit.num} 서술형 답 확인 (키워드 ${matched.length}/${kws.length})`
          });
        }
        showToast(kws.length ? `키워드 ${matched.length}/${kws.length} 포함!` : '정답·해설을 확인하세요');
      }
      renderContent();
    });
  });

  document.querySelectorAll('[data-reset-pid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pid = btn.dataset.resetPid;
      delete checkedResults[pid];
      delete selectedChoices[pid];
      delete aiGrades[pid];
      revealedIds.delete(pid);
      renderContent();
    });
  });

  document.querySelectorAll('[data-ai-grade]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const pid = btn.dataset.aiGrade;
      const hit = findProblemById(pid);
      if (!hit) return;
      const draft = essayDrafts[pid] || '';
      btn.disabled = true;
      btn.textContent = '채점 중…';
      aiGrades[pid] = await gradeEssayWithAi(hit.problem, draft, getActiveCert().name);
      revealedIds.add(pid);
      renderContent();
    });
  });

  document.querySelectorAll('[data-toggle-ans]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.toggleAns;
      if (revealedIds.has(id)) revealedIds.delete(id);
      else revealedIds.add(id);
      renderContent();
    });
  });

  document.querySelectorAll('[data-toggle-kw]').forEach((node) => {
    node.addEventListener('click', () => {
      const id = node.dataset.toggleKw;
      if (revealedKwIds.has(id)) revealedKwIds.delete(id);
      else revealedKwIds.add(id);
      renderContent();
    });
  });

  document.querySelectorAll('[data-ask-pid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedProblemId = btn.dataset.askPid;
      openAiDrawer();
      el('aiInput')?.focus();
    });
  });

  document.querySelectorAll('[data-use-cert]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeCertId = btn.dataset.useCert;
      persist();
      renderAll();
    });
  });

  el('addCertForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = el('newCertName').value.trim();
    const examDate = el('newCertDate').value;
    if (!name) return;
    const cert = { id: uid('cert'), name, examDate, hasEssay: true };
    state.certifications.push(cert);
    state.activeCertId = cert.id;
    persist();
    showToast(`${name} 등록 완료!`);
    renderAll();
  });

  el('aiConfigForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    saveAiConfig({
      apiKey: el('aiApiKeyInput').value,
      model: el('aiModelInput').value
    });
    showToast('AI 선생님 설정을 저장했습니다.');
    renderContent();
  });

  el('exportDataBtn')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `certstudy-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    showToast('백업 JSON 다운로드 완료!');
  });

  el('importDataInput')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !Array.isArray(parsed.certifications)) throw new Error('Invalid');
        state = parsed;
        persist();
        showToast('백업 데이터를 복원했습니다!');
        renderAll();
      } catch {
        showToast('올바른 CertStudy 백업 JSON 파일이 아닙니다.');
      }
    };
    reader.readAsText(file);
  });
}

// ---------- AI Drawer ----------
function openAiDrawer() {
  el('aiBackdrop').classList.remove('hidden');
  el('aiDrawer').classList.remove('hidden');
  updateAiContextBar();
  const box = el('aiMessages');
  if (!box.children.length) {
    appendAiMsg('ai', '안녕하세요! 옆에 대기 중인 AI 선생님입니다.\n문제 카드의 [✦ AI 질문]을 누르거나 "1번 왜 그래?"처럼 번호를 적으면 바로 해당 문제에 맞춰 답해드려요!');
  }
}

async function sendAiQuestion(rawText) {
  const q = rawText.trim();
  if (!q) return;
  const hitByText = findProblemByNumberInText(q);
  if (hitByText) {
    selectedProblemId = hitByText.problem.id;
    updateAiContextBar();
  }
  const hit = selectedProblemId ? findProblemById(selectedProblemId) : null;
  appendAiMsg('user', hit ? `[#${hit.num}] ${q}` : q);
  const reply = await askTeacher(q, {
    certName: getActiveCert().name,
    problem: hit ? hit.problem : null,
    problemNumber: hit ? hit.num : null
  });
  appendAiMsg('ai', reply);
}

function closeAiDrawer() {
  el('aiBackdrop').classList.add('hidden');
  el('aiDrawer').classList.add('hidden');
}

function appendAiMsg(role, text) {
  const div = document.createElement('div');
  div.className = `msg ${role}`;
  div.textContent = text;
  el('aiMessages').appendChild(div);
  el('aiMessages').scrollTop = el('aiMessages').scrollHeight;
}

el('openAiBtnSide').addEventListener('click', openAiDrawer);
el('openAiBtnMobile').addEventListener('click', openAiDrawer);
el('closeAiBtn').addEventListener('click', closeAiDrawer);
el('aiBackdrop').addEventListener('click', closeAiDrawer);

el('aiContextClear').addEventListener('click', () => {
  selectedProblemId = null;
  updateAiContextBar();
});

document.querySelectorAll('[data-quick-ask]').forEach((btn) => {
  btn.addEventListener('click', () => sendAiQuestion(btn.dataset.quickAsk));
});

el('aiForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = el('aiInput');
  const q = input.value.trim();
  if (!q) return;
  input.value = '';
  await sendAiQuestion(q);
});

el('miniBarReturn').addEventListener('click', () => switchTab('study'));
el('miniBarStop').addEventListener('click', stopStudySession);
el('miniBarMemo').addEventListener('click', () => {
  const txt = prompt('빠른 메모 / "왜 그러지?" 질문을 남겨보세요:');
  if (txt && txt.trim()) {
    addSessionEvent('memo', txt.trim());
    showToast('세션 타임라인에 메모 저장됨');
  }
});

function renderAll() {
  renderNav();
  updateMiniBar();
  renderContent();
}

// Register PWA Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

renderAll();
