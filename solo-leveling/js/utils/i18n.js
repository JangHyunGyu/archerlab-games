import { apply_skills } from './i18n-extras-skills.js?v=20260915-locale-v1';
import { apply_toasts } from './i18n-extras-toasts.js?v=20260915-locale-v1';

// Explicit language URLs take precedence over previously saved preferences.
const params = new URLSearchParams(window.location.search);
const langParam = params.get('lang');
const pathLang = /\/index-en(?:\.html)?\/?$/.test(window.location.pathname) ? 'en' : null;
let savedLang = null;
try { savedLang = localStorage.getItem('shadow_survival_lang'); } catch (_err) { /* Storage may be blocked. */ }
const _supportedLangs = ['ko', 'en', 'ja'];
const _browserLang = (navigator.language || '').slice(0, 2);
export let LANG = pathLang
    || (_supportedLangs.includes(langParam) ? langParam : null)
    || (typeof document !== 'undefined' && _supportedLangs.includes(document.documentElement.lang) ? document.documentElement.lang : null)
    || (_supportedLangs.includes(savedLang) ? savedLang : null)
    || (_supportedLangs.includes(_browserLang) ? _browserLang : 'ko');

export const LANGUAGES = [
    { code: 'ko', label: '한국어' },
    { code: 'en', label: 'English' },
    { code: 'ja', label: '日本語' },
];

export function setLang(code) { var __oc0;
    if (!_supportedLangs.includes(code)) return;
    LANG = code;
    try { localStorage.setItem('shadow_survival_lang', code); } catch (_err) { /* Keep the in-memory language. */ }
    if (typeof document !== 'undefined') document.documentElement.lang = code;
    // Keep the selected language on reload without interrupting the current game.
    if ((((__oc0 = window.history) === null || __oc0 === void 0 ? void 0 : __oc0.replaceState))) {
        const url = new URL(window.location.href);
        url.pathname = code === 'en' ? '/solo-leveling/index-en' : '/solo-leveling/';
        url.searchParams.delete('lang');
        if (code === 'ja') url.searchParams.set('lang', 'ja');
        window.history.replaceState(window.history.state, '', url);
    }
}

if (typeof document !== 'undefined') document.documentElement.lang = LANG;

const TEXTS = {
    ko: {
        title: '그림자 서바이벌',
        subtitle: 'S U R V I V O R S',
        startGame: '게임 시작',
        continueGame: '이어서 하기',
        controlsMobile: '화면 왼쪽을 터치 & 드래그하여 이동',
        controlsMobileAuto: '공격은 자동 | 적을 처치하고 레벨업하세요',
        controlsPC: 'WASD / 방향키로 이동  |  자동 공격  |  TAB: 상태창  |  M: 사운드',
        controlsPC2: '적을 처치하고 경험치를 모아 스킬을 강화하세요',
        contact: '문의하기',
        contactTitle: '문의하기',
        contactDesc: '궁금한 점이나 피드백을 보내 주세요.',
        contactKakao: '카카오톡 오픈채팅',
        contactEmail: 'archerlab@archerlab.dev',
        close: '닫기',
        menuMsg1: '▷ 플레이어 감지됨 ── 재야의 헌터',
        menuMsg2: '▷ 등급 평가: E - RANK',
        menuMsg3: '▷ 던전 균열 확인 ── 입장하시겠습니까?',
        sysEnterDungeon: '플레이어가 던전에 입장했습니다.',
        sysKillToLevel: '마수를 처치하고 레벨을 올리세요.',
        sysQuestComing: '일일 퀘스트가 주어질 예정입니다.',
        sysTabHint: 'TAB 키로 상태창을 확인할 수 있습니다.',
        sysSoundOn: '사운드: ON',
        sysSoundOff: '사운드: OFF',
        sysSystem: '[시스템]',
        sysWarning: '[경고]',
        sysQuest: '[퀘스트]',
        resumeLoaded: '진행 데이터를 복구했습니다.',
        levelUp: 'LEVEL UP!',
        levelUpMsg: '레벨이 올랐습니다!',
        newSkill: '새로운 스킬을 선택하세요.',
        skillLabel: '스킬',
        passiveLabel: '패시브',
        bossDetected: '강력한 마수의 기운이 감지되었습니다!',
        bossAppeared: '이(가) 출현했습니다.',
        playerDied: '플레이어가 사망했습니다.',
        exitDungeon: '던전에서 퇴장합니다...',
        huntOver: '사냥은 끝났다...',
        continuedRunUnranked: '이어한 기록은 랭킹에 등록되지 않습니다.',
        victory: '던전 클리어!',
        victoryTitle: 'DUNGEON CLEAR',
        victorySub: '그림자 군주의 힘으로 모든 던전을 정복했다!',
        retry: '다시 도전',
        toMenu: '메뉴로',
        result: '결과',
        rankLabel: '랭크',
        levelLabel: '레벨',
        killLabel: '처치 수',
        timeLabel: '생존 시간',
        shadowLabel: '그림자 군단',
        statusTitle: '상태창',
        statName: '이름',
        statRank: '칭호',
        statLevel: '레벨',
        statSection: '[ 능력치 ]',
        statHP: 'HP',
        statAttack: '공격력',
        statSpeed: '이동속도',
        statCrit: '치명타 확률',
        statCritDmg: '치명타 피해',
        statXP: '경험치 배율',
        statCDR: '쿨타임 감소',
        statShadow: '그림자 군단',
        statUnit: '마리',
        tabClose: 'TAB 키로 닫기',
        playerName: '성진우',
        hudStatus: '상태',
        enemies: {
            goblin: '고블린', steelFangLycan: '강철 이빨 라이칸', antSoldier: '개미 병사', orc: '오크',
            iceBear: '아이스 베어', iceElf: '아이스 엘프', stoneGolem: '스톤 골렘', darkMage: '다크 메이지',
            ironKnight: '아이언 나이트', demonWarrior: '마족 전사',
        },
        weapons: {
            basicDagger: { name: '단검 공격', desc: '쌍단검으로 가까운 적을 베고 찌릅니다.' },
            shadowDagger: { name: '단검 투척', desc: '가장 가까운 적에게 그림자 단검을 빠르게 투척합니다.' },
            shadowSlash: { name: '그림자 베기', desc: '전방에 그림자 검기를 휘둘러 적을 벱니다.' },
            rulersAuthority: { name: '지배자의 권능', desc: '텔레키네시스로 주변 적에게 범위 피해를 줍니다.' },
            dragonFear: { name: '용의 공포', desc: '공포의 오라로 주변 적의 이동속도를 늦춥니다.' },
        },
        passives: {
            swiftness: { name: '신속', desc: '이동속도 +8%' },
            vitality: { name: '체력 강화', desc: '최대 HP +12%' },
            strength: { name: '공격력 강화', desc: '공격력 +8%' },
            critMaster: { name: '치명타 확률 강화', desc: '치명타 확률 +8%' },
            scholar: { name: '학습 능력', desc: '경험치 +12%' },
            hastening: { name: '쿨타임 감소', desc: '스킬 쿨타임 -4.5%' },
            magnet: { name: '자석', desc: '획득 범위 +25%' },
        },
        items: {
            hpPotion: 'HP 포션',
            manaCrystal: '마나 크리스탈',
            shadowEssence: '그림자 정수',
        },
        hallOfFame: '명예의 전당',
        ranking: '랭킹',
        noRecords: '기록이 없습니다',
        enterName: '이름을 입력하세요',
        submitScore: '등록',
        skipScore: '건너뛰기',
        nameInputTitle: '명예의 전당 등록',
        rankSubmitted: '등록 완료!',
        rankSubmitFailed: '등록에 실패했습니다. 다시 시도해 주세요.',
        yourRank: '순위',
        loading: '불러오는 중...',
        scoreLabel: '점수',
        rankColumn: '순위',
        nameColumn: '닉네임',
        timeColumn: '생존 시간',
    },

    en: {
        title: 'Shadow Survival',
        subtitle: 'S U R V I V O R S',
        startGame: 'START GAME',
        continueGame: 'CONTINUE',
        controlsMobile: 'Touch & drag the left side to move',
        controlsMobileAuto: 'Auto-attack | Kill enemies and level up!',
        controlsPC: 'WASD / Arrow keys to move  |  Auto-attack  |  TAB: Status  |  M: Sound',
        controlsPC2: 'Kill enemies and collect XP to upgrade your skills',
        contact: 'Contact',
        contactTitle: 'Contact',
        contactDesc: 'Send us your questions or feedback.',
        contactKakao: 'KakaoTalk Open Chat',
        contactEmail: 'archerlab@archerlab.dev',
        close: 'Close',
        menuMsg1: '▷ Player detected ── Unranked Hunter',
        menuMsg2: '▷ Grade: E - RANK',
        menuMsg3: '▷ Dungeon rift confirmed ── Do you wish to enter?',
        sysEnterDungeon: 'Player has entered the dungeon.',
        sysKillToLevel: 'Defeat monsters and level up.',
        sysQuestComing: 'A daily quest will be assigned soon.',
        sysTabHint: 'Press TAB to check your status.',
        sysSoundOn: 'Sound: ON',
        sysSoundOff: 'Sound: OFF',
        sysSystem: '[SYSTEM]',
        sysWarning: '[WARNING]',
        sysQuest: '[QUEST]',
        resumeLoaded: 'Progress restored.',
        levelUp: 'LEVEL UP!',
        levelUpMsg: 'Level increased!',
        newSkill: 'Choose a new skill.',
        skillLabel: 'Skill',
        passiveLabel: 'Passive',
        bossDetected: 'A powerful enemy has been detected!',
        bossAppeared: ' has appeared.',
        playerDied: 'Player has fallen.',
        exitDungeon: 'Leaving the dungeon...',
        huntOver: 'The hunt is over...',
        continuedRunUnranked: 'Continued runs are not eligible for ranking.',
        victory: 'Dungeon Clear!',
        victoryTitle: 'DUNGEON CLEAR',
        victorySub: 'The Shadow Monarch has conquered all dungeons!',
        retry: 'Retry',
        toMenu: 'Menu',
        result: 'Result',
        rankLabel: 'Rank',
        levelLabel: 'Level',
        killLabel: 'Kills',
        timeLabel: 'Time',
        shadowLabel: 'Shadow Army',
        statusTitle: 'Status',
        statName: 'Name',
        statRank: 'Title',
        statLevel: 'Level',
        statSection: '[ Stats ]',
        statHP: 'HP',
        statAttack: 'Attack',
        statSpeed: 'Speed',
        statCrit: 'Critical Chance',
        statCritDmg: 'Crit DMG',
        statXP: 'XP Bonus',
        statCDR: 'Cooldown',
        statShadow: 'Shadow Army',
        statUnit: '',
        tabClose: 'Press TAB to close',
        playerName: 'Sung Jinwoo',
        hudStatus: 'Status',
        enemies: {
            goblin: 'Goblin', steelFangLycan: 'Steel-Fang Lycan', antSoldier: 'Ant Soldier', orc: 'Orc',
            iceBear: 'Ice Bear', iceElf: 'Ice Elf', stoneGolem: 'Stone Golem', darkMage: 'Dark Mage',
            ironKnight: 'Iron Knight', demonWarrior: 'Demon Warrior',
        },
        weapons: {
            basicDagger: { name: 'Dagger Attack', desc: 'Slash and stab nearby enemies with twin daggers' },
            shadowDagger: { name: 'Dagger Throw', desc: 'Throw a shadow dagger at the nearest enemy' },
            shadowSlash: { name: 'Shadow Slash', desc: 'Swing a shadow blade to slash enemies ahead' },
            rulersAuthority: { name: "Ruler's Authority", desc: 'Deal AoE damage with telekinesis' },
            dragonFear: { name: "Dragon's Fear", desc: 'Slow nearby enemies with an aura of fear' },
        },
        passives: {
            swiftness: { name: 'Swiftness', desc: 'Move speed +8%' },
            vitality: { name: 'Vitality', desc: 'Max HP +12%' },
            strength: { name: 'Attack Boost', desc: 'Attack +8%' },
            critMaster: { name: 'Critical Chance Boost', desc: 'Critical chance +8%' },
            scholar: { name: 'Scholar', desc: 'XP gain +12%' },
            hastening: { name: 'Haste', desc: 'Skill cooldown -4.5%' },
        },
        items: {
            hpPotion: 'HP Potion',
            manaCrystal: 'Mana Crystal',
            shadowEssence: 'Shadow Essence',
        },
        hallOfFame: 'HALL OF FAME',
        ranking: 'RANKING',
        noRecords: 'No records yet',
        enterName: 'Enter your name',
        submitScore: 'SUBMIT',
        skipScore: 'SKIP',
        nameInputTitle: 'HALL OF FAME',
        rankSubmitted: 'Submitted!',
        rankSubmitFailed: 'Submit failed. Try again.',
        yourRank: 'Rank',
        loading: 'Loading...',
        scoreLabel: 'Score',
        rankColumn: 'Rank',
        nameColumn: 'Name',
        timeColumn: 'Survival',
    },

    ja: {
        title: 'シャドウサバイバル',
        subtitle: 'S U R V I V O R S',
        startGame: 'ゲーム開始',
        continueGame: '続きから',
        controlsMobile: '画面左側をタッチ＆ドラッグで移動',
        controlsMobileAuto: '攻撃は自動 | 敵を倒してレベルアップ！',
        controlsPC: 'WASD / 矢印キーで移動  |  自動攻撃  |  TAB: ステータス  |  M: サウンド',
        controlsPC2: '敵を倒して経験値を集め、スキルを強化しよう',
        contact: 'お問い合わせ',
        contactTitle: 'お問い合わせ',
        contactDesc: 'ご質問やフィードバックをお送りください。',
        contactKakao: 'カカオトーク オープンチャット',
        contactEmail: 'archerlab@archerlab.dev',
        close: '閉じる',
        menuMsg1: '▷ プレイヤーを検出 ── 在野のハンター',
        menuMsg2: '▷ 等級評価: E - RANK',
        menuMsg3: '▷ ダンジョンの亀裂を確認 ── 入場しますか？',
        sysEnterDungeon: 'プレイヤーがダンジョンに入場しました。',
        sysKillToLevel: '魔獣を倒してレベルを上げましょう。',
        sysQuestComing: 'デイリークエストが間もなく開始されます。',
        sysTabHint: 'TABキーでステータスを確認できます。',
        sysSoundOn: 'サウンド: ON',
        sysSoundOff: 'サウンド: OFF',
        sysSystem: '[システム]',
        sysWarning: '[警告]',
        sysQuest: '[クエスト]',
        resumeLoaded: '進行データを復元しました。',
        levelUp: 'LEVEL UP!',
        levelUpMsg: 'レベルが上がりました！',
        newSkill: '新しいスキルを選んでください。',
        skillLabel: 'スキル',
        passiveLabel: 'パッシブ',
        bossDetected: '強力な魔獣の気配が感知されました！',
        bossAppeared: 'が出現しました。',
        playerDied: 'プレイヤーが倒れました。',
        exitDungeon: 'ダンジョンから退場します...',
        huntOver: '狩りは終わった...',
        continuedRunUnranked: '続きから再開した記録はランキング対象外です。',
        victory: 'ダンジョンクリア！',
        victoryTitle: 'DUNGEON CLEAR',
        victorySub: '影の君主の力で全てのダンジョンを制覇した！',
        retry: 'リトライ',
        toMenu: 'メニュー',
        result: '結果',
        rankLabel: 'ランク',
        levelLabel: 'レベル',
        killLabel: '討伐数',
        timeLabel: '生存時間',
        shadowLabel: '影の軍団',
        statusTitle: 'ステータス',
        statName: '名前',
        statRank: '称号',
        statLevel: 'レベル',
        statSection: '[ 能力値 ]',
        statHP: 'HP',
        statAttack: '攻撃力',
        statSpeed: '移動速度',
        statCrit: 'クリティカル率',
        statCritDmg: 'クリティカルダメージ',
        statXP: '経験値倍率',
        statCDR: 'クールダウン減少',
        statShadow: '影の軍団',
        statUnit: '体',
        tabClose: 'TABキーで閉じる',
        playerName: '旬',
        hudStatus: 'ステータス',
        enemies: {
            goblin: 'ゴブリン', steelFangLycan: '鋼牙ライカン', antSoldier: 'アリ兵士', orc: 'オーク',
            iceBear: 'アイスベア', iceElf: 'アイスエルフ', stoneGolem: 'ストーンゴーレム', darkMage: 'ダークメイジ',
            ironKnight: 'アイアンナイト', demonWarrior: '魔族戦士',
        },
        weapons: {
            basicDagger: { name: '短剣攻撃', desc: '二本の短剣で近くの敵を斬り、突きます' },
            shadowDagger: { name: '短剣投擲', desc: '最も近い敵に影の短剣を投げます' },
            shadowSlash: { name: '影斬り', desc: '前方に影の剣気を振るい敵を斬ります' },
            rulersAuthority: { name: '支配者の権能', desc: 'テレキネシスで周囲の敵に範囲ダメージ' },
            dragonFear: { name: '龍の恐怖', desc: '恐怖のオーラで周囲の敵の移動速度を減少' },
        },
        passives: {
            swiftness: { name: '迅速', desc: '移動速度 +8%' },
            vitality: { name: '体力強化', desc: '最大HP +12%' },
            strength: { name: '攻撃力強化', desc: '攻撃力 +8%' },
            critMaster: { name: 'クリティカル率強化', desc: 'クリティカル率 +8%' },
            scholar: { name: '学習能力', desc: '経験値 +12%' },
            hastening: { name: 'クールダウン減少', desc: 'スキルクールダウン -4.5%' },
        },
        items: {
            hpPotion: 'HPポーション',
            manaCrystal: 'マナクリスタル',
            shadowEssence: '影のエッセンス',
        },
        hallOfFame: '殿堂入り',
        ranking: 'ランキング',
        noRecords: '記録がありません',
        enterName: '名前を入力',
        submitScore: '登録',
        skipScore: 'スキップ',
        nameInputTitle: '殿堂入り',
        rankSubmitted: '登録完了！',
        rankSubmitFailed: '登録に失敗しました。もう一度お試しください。',
        yourRank: '順位',
        loading: '読み込み中...',
        scoreLabel: 'スコア',
        rankColumn: '順位',
        nameColumn: '名前',
        timeColumn: '生存時間',
    },
};

apply_skills(TEXTS);
apply_toasts(TEXTS);

// Game API Config
export const GAME_API_URL = 'https://game-api.yama5993.workers.dev';
export const GAME_ID_SHADOW = 'shadow-survival-character-v1';

export function t(key) { var __oc1, __oc2, __oc3;
    return (((__oc3 = (__oc2 = (__oc1 = TEXTS[LANG]) === null || __oc1 === void 0 ? void 0 : __oc1[key]) !== null && __oc2 !== void 0 ? __oc2 : TEXTS.ko[key]) !== null && __oc3 !== void 0 ? __oc3 : key));
}

export function tNested(category, key) { var __oc4, __oc5, __oc6, __oc7, __oc8;
    return (((__oc8 = (__oc6 = (__oc5 = (__oc4 = TEXTS[LANG]) === null || __oc4 === void 0 ? void 0 : __oc4[category]) === null || __oc5 === void 0 ? void 0 : __oc5[key]) !== null && __oc6 !== void 0 ? __oc6 : (__oc7 = TEXTS.ko[category]) === null || __oc7 === void 0 ? void 0 : __oc7[key]) !== null && __oc8 !== void 0 ? __oc8 : key));
}

export function tf(key, vars = {}) {
    return String(t(key)).replace(/\{(\w+)\}/g, (_, name) => (
        vars[name] == null ? `{${name}}` : String(vars[name])
    ));
}

export function questLine(quest) {
    if (!quest || typeof quest !== 'object') return '';
    if (quest.type === 'kill') return tf('questKill', { n: quest.target });
    if (quest.type === 'survive') return tf('questSurvive', { n: quest.target });
    if (quest.type === 'killType') return tf('questKillType', { enemy: tNested('enemies', quest.targetType), n: quest.target });
    return quest.description || '';
}

/** Resolve localized skill card copy; falls back to config strings. */
export function tSkill(kind, key, field, fallback = '') { var __oc9, __oc10, __oc11, __oc12, __oc13;
    const entry = (((__oc11 = (__oc10 = (__oc9 = TEXTS[LANG]) === null || __oc9 === void 0 ? void 0 : __oc9[kind]) === null || __oc10 === void 0 ? void 0 : __oc10[key]) !== null && __oc11 !== void 0 ? __oc11 : (__oc13 = (__oc12 = TEXTS.ko) === null || __oc12 === void 0 ? void 0 : __oc12[kind]) === null || __oc13 === void 0 ? void 0 : __oc13[key]));
    if (entry && typeof entry === 'object' && entry[field] != null) return entry[field];
    if (typeof entry === 'string') return entry;
    return ((fallback !== null && fallback !== void 0 ? fallback : key));
}
