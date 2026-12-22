// 고양이 타워 i18n — ko/en 2개 언어
(function (global) {
  'use strict';

  const STRINGS = {
    ko: {
      // 메뉴
      'menu.title': '고양이 타워',
      'menu.best': '최고 기록',
      'menu.play': '플레이',
      'menu.loading': '불러오는 중…',
      'menu.loadFail': '불러오기 실패',
      'menu.resume': '이어서 하기',
      'menu.how': '조작법 · 진화표',
      'menu.rank': '랭킹',
      'menu.archerlab': 'ArcherLab',
      'rotate.title': '세로 모드로 돌려 주세요',
      'rotate.body': '고양이 타워는 세로 화면에 맞춰져 있어요.',

      // HUD
      'hud.score': '점수',
      'hud.current': '현재',
      'hud.next': '다음',
      'hud.hint': '좌우로 옮겨 탭하면 떨어져요!',
      'hud.soundAria': '사운드 켜기/끄기',
      'hud.homeAria': '메인 메뉴로',
      'hud.fieldAria': '고양이 게임판. 좌우 방향키로 움직이고 스페이스로 떨어뜨리세요.',

      // 게임오버
      'over.title': '게임 오버',
      'over.final': '최종 점수',
      'over.newRecord': '신기록!',
      'over.replay': '다시 도전',
      'over.menu': '메인 메뉴',
      'over.submitRank': '랭킹 등록',
      'over.skipRank': '건너뛰기',
      'over.nicknamePh': '닉네임 (20자)',
      'over.submitting': '등록 중...',
      'over.submitOk': '등록 완료!',
      'over.submitFail': '등록에 실패했어요. 잠시 후 다시 시도해 주세요.',
      'over.submitPending': '기록을 보관했어요. 연결되면 자동으로 등록돼요.',

      // 조작법
      'how.title': '조작법',
      'how.1': '드래그로 옮기고 탭해서 떨어뜨리세요. 키보드는 좌우 방향키와 스페이스를 사용해요.',
      'how.2': '같은 종류 둘이 닿으면 합쳐져요 (2마리 → 1마리, 공간 확보!)',
      'how.3': '단계가 오를수록 점수가 크게 뛰어요 (새끼 10점 → 사바나 10,000점)',
      'how.4': '10단계 <b>사바나</b> 둘이 만나면 <b>소멸 + 20,000점 보너스</b> (공간 확보!)',
      'how.5': '빨간 점선 위에 너무 오래 쌓이면 게임 오버',
      'how.tiers': '진화 단계',
      'how.close': '닫기',

      // 랭킹 모달
      'rank.title': '랭킹 TOP 20',
      'rank.loading': '불러오는 중...',
      'rank.empty': '아직 기록이 없어요. 첫 기록을 남겨 주세요.',
      'rank.error': '랭킹을 불러오지 못했어요',
      'rank.close': '닫기',
      'rank.rank': '순위',
      'rank.name': '닉네임',
      'rank.score': '점수',

      // 플래시
      'flash.combo': '{n}연쇄!',
      'flash.legend': '전설의 사바나!',

      // 고양이 이름
      'cat.0': '새끼 고양이',
      'cat.1': '치즈',
      'cat.2': '턱시도',
      'cat.3': '삼색이',
      'cat.4': '고등어',
      'cat.5': '러시안 블루',
      'cat.6': '스코티시 폴드',
      'cat.7': '페르시안',
      'cat.8': '메인쿤',
      'cat.9': '사바나',

      // 메타
      'title': '고양이 타워 | 무료 고양이 합치기 퍼즐 - Cat Tower',
    },
    en: {
      'menu.title': 'Cat Tower',
      'menu.best': 'Best',
      'menu.play': 'Play',
      'menu.loading': 'Loading…',
      'menu.loadFail': 'Could not load',
      'menu.resume': 'Continue',
      'menu.how': 'How to Play · Tiers',
      'menu.rank': 'Ranking',
      'menu.archerlab': 'ArcherLab',
      'rotate.title': 'Rotate to portrait',
      'rotate.body': 'Cat Tower is tuned for a vertical screen.',

      'hud.score': 'Score',
      'hud.current': 'Now',
      'hud.next': 'Next',
      'hud.hint': 'Drag to move, tap to drop!',
      'hud.soundAria': 'Toggle sound',
      'hud.homeAria': 'Main menu',
      'hud.fieldAria': 'Cat game field. Move with the left and right arrows, and drop with Space.',

      'over.title': 'Game Over',
      'over.final': 'Final Score',
      'over.newRecord': 'New Record!',
      'over.replay': 'Try Again',
      'over.menu': 'Main Menu',
      'over.submitRank': 'Submit Score',
      'over.skipRank': 'Skip',
      'over.nicknamePh': 'Nickname (20 chars)',
      'over.submitting': 'Submitting...',
      'over.submitOk': 'Submitted!',
      'over.submitFail': 'Submit failed — try later',
      'over.submitPending': 'Saved on this device. It submits when the connection is back.',

      'how.title': 'How to Play',
      'how.1': 'Drag to move and tap to drop. On a keyboard, use the left and right arrows and Space.',
      'how.2': 'Two of the same kind merge (2 → 1, frees space!)',
      'how.3': 'Scores grow exponentially: Kitten 10pts → Savannah 10,000pts',
      'how.4': 'Two <b>Savannahs</b> touch → <b>vanish + 20,000pt bonus</b> (field clear!)',
      'how.5': 'Too long above the red line = game over',
      'how.tiers': 'Evolution Tiers',
      'how.close': 'Close',

      'rank.title': 'Ranking TOP 20',
      'rank.loading': 'Loading...',
      'rank.empty': 'No records yet. Be the first!',
      'rank.error': 'Could not load rankings',
      'rank.close': 'Close',
      'rank.rank': 'Rank',
      'rank.name': 'Name',
      'rank.score': 'Score',

      'flash.combo': '{n} Combo!',
      'flash.legend': 'Legendary Savannah!',

      'cat.0': 'Kitten',
      'cat.1': 'Cheese Tabby',
      'cat.2': 'Tuxedo',
      'cat.3': 'Calico',
      'cat.4': 'Mackerel',
      'cat.5': 'Russian Blue',
      'cat.6': 'Scottish Fold',
      'cat.7': 'Persian',
      'cat.8': 'Maine Coon',
      'cat.9': 'Savannah',

      'title': 'Cat Tower | Free Cat Merge Puzzle Game Online',
    },
  };

  const LANG_KEY = 'cat-tower.lang';
  let lang = (function loadLang() {
    const path = (typeof location !== 'undefined' && location.pathname) || '';
    if (/index-en(?:\.html)?$/.test(path)) return 'en';
    try {
      const requested = new URLSearchParams(location.search).get('lang');
      if (requested === 'ko' || requested === 'en') return requested;
    } catch (_err) {}
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'ko' || saved === 'en') return saved;
    } catch (_err) {}
    // 브라우저 언어 감지
    const nav = (navigator.language || 'ko').toLowerCase();
    return nav.startsWith('ko') ? 'ko' : 'en';
  })();

  function t(key, vars) {
    const dict = STRINGS[lang] || STRINGS.ko;
    let v = dict[key];
    if (v == null) v = STRINGS.ko[key] || key;
    if (vars) {
      for (const k in vars) v = v.split('{' + k + '}').join(vars[k]);
    }
    return v;
  }

  function getLang() { return lang; }

  function setLang(l) {
    if (l !== 'ko' && l !== 'en') return;
    lang = l;
    try { localStorage.setItem(LANG_KEY, l); } catch (_err) {}
    applyDom();
    document.documentElement.lang = l;
    global.dispatchEvent(new CustomEvent('cattower:langchange', { detail: { lang: l } }));
  }

  // data-i18n="key" → textContent, data-i18n-html="key" → innerHTML, data-i18n-ph="key" → placeholder
  function applyDom() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    document.querySelectorAll('[data-i18n-html]').forEach(el => {
      el.innerHTML = t(el.getAttribute('data-i18n-html'));
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(el => {
      el.placeholder = t(el.getAttribute('data-i18n-ph'));
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(el => {
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
    });
    // title
    const titleEl = document.querySelector('title');
    if (titleEl) titleEl.textContent = t('title');
  }

  global.I18N = { t, getLang, setLang, applyDom };
})(window);
