// AI 선생님 어댑터 (오더 2번에서 Gemini / OpenAI API 호출로 교체할 경계)
// UI/app.js 는 항상 이 함수들만 호출합니다.

export async function askTeacher(prompt, context = {}) {
  const q = prompt.trim();
  if (!q) return '궁금한 점을 편하게 적어주세요!';

  const certName = context.certName || '현재 자격증';

  if (/왜|이유|헷갈/.test(q)) {
    return [
      `[${certName} · AI 선생님 (데모)]`,
      `"${q}" 처럼 막힌 포인트를 아주 잘 잡으셨어요.`,
      '',
      '1) 원리부터: 시험에서 자주 묻는 핵심 개념 1개와 예외 조건 1개를 짝지어 보세요.',
      '2) 기억 팁: 지금 질문을 [노트 → 왜 그러지?]에 남겨두시면 복습할 때 다시 꺼내드릴게요.',
      '',
      '※ 오더 2번에서 Gemini API를 연결하면 실제 녹음·문제 문맥을 읽어 맞춤 해설을 생성합니다.'
    ].join('\n');
  }

  return [
    `[${certName} · AI 선생님 (데모)]`,
    `질문: "${q}"`,
    '',
    '지금은 오프라인 개발환경용 데모 응답입니다. 오더 2번("Gemini API 연동")을 내리시면 실제 AI 해설·암기 팁·녹음 요약이 바로 작동합니다!'
  ].join('\n');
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

  return {
    summary: memos.length || audioCount || photoCount
      ? {
          title: `${certName} 공부 세션 요약`,
          body: summaryLines.join('\n')
        }
      : null,
    whyNotes: whyCandidates.map((w) => ({
      title: w.text,
      body: '공부하기 세션 메모에서 자동 포착됨',
      answer: '실제 AI API 연결 후(오더 2번) 이 질문에 대한 쉬운 해설이 자동 생성됩니다.'
    }))
  };
}
