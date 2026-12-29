// AI 선생님 어댑터 (텍스트 · 비전 사진 추출 · 오디오 녹음 분석 · 실기 정밀 채점)
// 1) [자격증 · 설정] 탭에 Gemini API 키를 넣으면 브라우저에서 직접 Gemini REST API를 호출합니다.
//    (키는 내 기기 localStorage에만 저장되며 GitHub 저장소에는 절대 포함되지 않습니다.)
// 2) 키가 없으면 로컬 데모 모드로 안전하게 동작합니다.

const AI_KEY_STORAGE = 'certstudy_hq_gemini_key';
const AI_MODEL_STORAGE = 'certstudy_hq_gemini_model';
const DEFAULT_MODEL = 'gemini-2.5-flash';

export function getAiConfig() {
  return {
    apiKey: localStorage.getItem(AI_KEY_STORAGE) || '',
    model: localStorage.getItem(AI_MODEL_STORAGE) || DEFAULT_MODEL
  };
}

export function saveAiConfig({ apiKey, model }) {
  const cleanKey = (apiKey || '').trim();
  const cleanModel = (model || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
  if (cleanKey) localStorage.setItem(AI_KEY_STORAGE, cleanKey);
  else localStorage.removeItem(AI_KEY_STORAGE);
  localStorage.setItem(AI_MODEL_STORAGE, cleanModel);
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const s = String(reader.result || '');
      const idx = s.indexOf(',');
      resolve(idx >= 0 ? s.slice(idx + 1) : s);
    };
    reader.onerror = () => reject(new Error('파일 변환에 실패했습니다.'));
    reader.readAsDataURL(blob);
  });
}

async function callGeminiParts(parts, systemInstruction, generationConfig = null) {
  const { apiKey, model } = getAiConfig();
  if (!apiKey) return null;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body = { contents: [{ role: 'user', parts }] };
  if (systemInstruction) {
    body.systemInstruction = { parts: [{ text: systemInstruction }] };
  }
  if (generationConfig) {
    body.generationConfig = generationConfig;
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API 오류 (${res.status}): ${errText.slice(0, 140)}`);
  }
  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

async function callGemini(promptText, systemInstruction) {
  return callGeminiParts([{ text: promptText }], systemInstruction);
}

function parseJsonSafe(raw) {
  if (!raw) return null;
  const cleaned = raw.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  try { return JSON.parse(cleaned); } catch { return null; }
}

export async function askTeacher(prompt, context = {}) {
  const q = prompt.trim();
  if (!q) return '궁금한 점을 편하게 적어주세요!';

  const certName = context.certName || '현재 자격증';
  const prob = context.problem || null;
  const probNum = context.problemNumber || null;
  const { apiKey } = getAiConfig();

  const probContextText = prob
    ? [
        `[참고 문제 #${probNum}] (${prob.type === 'essay' ? '서술형/실기' : '객관식'}, 현재 표시: ${prob.status})`,
        `문제: ${prob.question}`,
        prob.choices?.length ? `선지: ${prob.choices.map((c, i) => `${i + 1}. ${c}`).join(' / ')}` : '',
        prob.answer ? `정답/모범답안: ${prob.answer}` : '',
        prob.keywords?.length ? `키워드: ${prob.keywords.join(', ')}` : '',
        prob.explanation ? `기존 해설: ${prob.explanation}` : ''
      ].filter(Boolean).join('\n')
    : '';

  if (apiKey) {
    try {
      const sys = `너는 "${certName}" 시험 합격을 돕는 친절한 옆자리 AI 선생님이다.
핵심 원칙:
1) 어려운 용어를 쉬운 비유로 풀어서 이해시킨다.
2) "왜 그러지?" 질문에는 원리 → 헷갈리는 비교 포인트 → 암기 팁(키워드/두문자) 순서로 간결하게 답한다.
3) 계산 문제는 공식 → 대입 → 최종 단위까지 정확히 짚는다.
4) 한국어로 군더더기 없이 깔끔하게 답한다.`;
      const fullPrompt = probContextText ? `${probContextText}\n\n[질문]\n${q}` : q;
      const reply = await callGemini(fullPrompt, sys);
      if (reply) return reply;
    } catch (err) {
      return `AI 연결에 문제가 생겼어요:\n${err.message}\n\n[자격증 · 설정] 탭에서 API 키를 확인해 주세요.`;
    }
  }

  if (prob) {
    return [
      `[${certName} · #${probNum} AI 선생님 (데모 모드)]`,
      `질문: "${q}"`,
      '',
      `핵심 키워드: ${(prob.keywords || []).join(', ') || '-'}`,
      prob.explanation ? `포인트: ${prob.explanation}` : '',
      '',
      `※ [자격증 · 설정] 탭에 Gemini API 키를 넣으면 #${probNum} 문맥을 읽어 훨씬 쉽게 풀어서 답해드려요!`
    ].filter(Boolean).join('\n');
  }

  if (/왜|이유|헷갈/.test(q)) {
    return [
      `[${certName} · AI 선생님 (데모 모드)]`,
      `"${q}" 처럼 막힌 포인트를 아주 잘 잡으셨어요.`,
      '',
      '1) 원리부터: 핵심 개념 1개와 예외 조건 1개를 짝지어 보세요.',
      '2) 기억 팁: 문제 카드의 [✦ AI 질문]을 누르거나 "1번 왜 그래?"처럼 번호를 적으면 바로 해당 문제에 맞춰 답해드려요!'
    ].join('\n');
  }

  return [
    `[${certName} · AI 선생님 (데모 모드)]`,
    `질문: "${q}"`,
    '',
    '지금은 API 키 미설정 데모 모드입니다.',
    '[자격증 · 설정] 탭에 본인 Gemini API 키를 입력하면 바로 실제 AI 해설이 켜집니다.'
  ].join('\n');
}

export async function gradeEssayWithAi(problem, userAnswer, certName = '가스기능장 실기') {
  const draft = (userAnswer || '').trim();
  if (!draft) {
    return '먼저 내 답안이나 떠올린 키워드를 적고 [✦ AI 정밀 채점]을 눌러주세요!';
  }

  const { apiKey } = getAiConfig();
  if (!apiKey) {
    return [
      `[데모 모드 · 정밀 채점 안내]`,
      '실제 Gemini API 키를 [자격증 · 설정] 탭에 입력하면:',
      '• 예상 점수 (10점 만점)',
      '• 빠진 핵심 키워드 & 감점 요인(공식 · 단위 누락)',
      '• 실기 시험용 고득점 모범 표현 교정',
      '을 바로 받아볼 수 있습니다!'
    ].join('\n');
  }

  const prompt = `자격증: ${certName}
문제: ${problem.question}
모범답안: ${problem.answer || '(없음)'}
핵심 키워드: ${(problem.keywords || []).join(', ') || '(없음)'}

[수험생 답안]
${draft}

아래 형식으로 아주 간결하게 채점해줘:
- 예상 점수: X / 10점
- 잘 쓴 부분:
- 빠진 키워드 / 감점 주의(공식·단위):
- 바로 외울 한 줄 교정 답안:`;

  try {
    return await callGemini(prompt, `너는 ${certName} 실기 필답형 채점관이자 친절한 튜터다. 한국어로 간결하고 정확하게 채점하라.`);
  } catch (err) {
    return `AI 채점 실패: ${err.message}`;
  }
}

export async function extractProblemFromPhoto(file, certName = '가스기능장 실기', clusterTitles = []) {
  const { apiKey } = getAiConfig();
  if (!apiKey) {
    throw new Error('NO_API_KEY');
  }
  const base64 = await blobToBase64(file);
  const mimeType = file.type || 'image/jpeg';
  const prompt = `이 사진은 "${certName}" 공부 자료(문제집/기출/노트)다.
사진 속 핵심 문제 1개를 추출해서 아래 JSON 형식으로만 반환해줘:
{
  "type": "essay" 또는 "mcq",
  "question": "문제 전문 (한국어)",
  "choices": ["보기1", "보기2", "보기3", "보기4"],
  "answer": "정답 또는 모범답안(공식·단위 포함)",
  "keywords": ["핵심키워드1", "핵심키워드2", "핵심키워드3"],
  "explanation": "이해하기 쉬운 해설과 암기 팁",
  "clusterTitle": "추천 묶음 이름 (기존 후보: ${clusterTitles.join(', ') || '없음'})"
}
서술형이면 choices는 빈 배열 []로 두어라.`;

  const raw = await callGeminiParts(
    [
      { text: prompt },
      { inlineData: { mimeType, data: base64 } }
    ],
    '너는 자격증 시험 문제 구조화 전문가다. 반드시 순수 JSON만 출력한다.',
    { responseMimeType: 'application/json' }
  );

  const parsed = parseJsonSafe(raw);
  if (!parsed || !parsed.question) {
    throw new Error('사진에서 문제를 인식하지 못했습니다.');
  }
  return parsed;
}

export async function analyzeAudioWithAi(blob, certName = '가스기능장 실기') {
  const { apiKey } = getAiConfig();
  if (!apiKey) {
    throw new Error('NO_API_KEY');
  }
  const base64 = await blobToBase64(blob);
  const mimeType = blob.type || 'audio/webm';
  const prompt = `이 녹음은 "${certName}" 공부를 하면서 본인이 말로 정리하거나 궁금한 점을 중얼거린 셀프 녹음이다.
반드시 아래 JSON 형식으로만 반환해줘:
{
  "summaryTitle": "핵심 한 줄 제목",
  "summaryBody": "복습하기 좋게 정리한 핵심 요약 및 암기 키워드 (줄바꿈 bullet 활용)",
  "whyNotes": [
    {
      "title": "녹음 중 '왜 그러지?' 또는 헷갈린다고 말한 질문",
      "answer": "쉬운 비유와 원리로 풀어낸 답변 및 암기 팁"
    }
  ]
}
궁금증이 없으면 whyNotes는 빈 배열 []로 반환하라.`;

  const raw = await callGeminiParts(
    [
      { text: prompt },
      { inlineData: { mimeType, data: base64 } }
    ],
    '너는 자격증 셀프 녹음 요약 및 질문 해결 AI 선생님이다. 반드시 순수 JSON만 출력한다.',
    { responseMimeType: 'application/json' }
  );

  const parsed = parseJsonSafe(raw);
  if (!parsed) {
    throw new Error('녹음 분석 결과를 해석하지 못했습니다.');
  }
  return parsed;
}

export async function summarizeSessionEvents(events = [], certName = '') {
  const memos = events.filter((e) => e.type === 'memo' && e.text);
  const whyCandidates = memos.filter((e) => /\?|왜|헷갈|모르/.test(e.text));
  const audioCount = events.filter((e) => e.type === 'audio').length;
  const photoCount = events.filter((e) => e.type === 'photo').length;

  const summaryLines = [
    `녹음 ${audioCount}건 · 사진 ${photoCount}건 · 메모 ${memos.length}건 기록됨`,
    ...memos.map((m) => `- ${m.text}`)
  ];

  const { apiKey } = getAiConfig();
  let summaryBody = summaryLines.join('\n');

  if (apiKey && memos.length) {
    try {
      const prompt = `다음은 "${certName}" 공부 세션 중 기록한 메모와 궁금증이야.
복습하기 좋게 핵심 요약(3~5줄)과 암기 키워드를 정리해줘.

${summaryLines.join('\n')}`;
      const aiSummary = await callGemini(prompt, '너는 간결한 자격증 요약 도우미다. 한국어로 정리하라.');
      if (aiSummary) summaryBody = aiSummary;
    } catch {
      // 실패 시 기본 메모 요약 유지
    }
  }

  const whyNotes = [];
  for (const w of whyCandidates) {
    let answer = '[자격증 · 설정] 탭에 Gemini API 키를 입력하면 이 질문의 쉬운 해설이 자동 생성됩니다.';
    if (apiKey) {
      try {
        const a = await askTeacher(w.text, { certName });
        if (a) answer = a;
      } catch {
        // 기본 안내 유지
      }
    }
    whyNotes.push({
      title: w.text,
      body: '공부하기 세션 메모에서 자동 포착됨',
      answer
    });
  }

  return {
    summary: memos.length || audioCount || photoCount
      ? { title: `${certName} 공부 세션 요약`, body: summaryBody }
      : null,
    whyNotes
  };
}
