// Base design dimensions (minimum visible area)
// These are dynamically updated by main.js to match the screen aspect ratio
// via setGameDimensions(). ES6 live bindings propagate to all importers.
export let GAME_WIDTH = 1024;
export let GAME_HEIGHT = 768;
export let VIEWPORT_WIDTH = 1024;
export let VIEWPORT_HEIGHT = 768;
export let CSS_PER_UNIT = 1.0;
export const WORLD_SIZE = 3000;

// Adaptive UI scale: auto-calculated so smallest text stays legible in CSS pixels
export let UI_SCALE = 1.0;

export function setGameDimensions(w, h, viewportW = window.innerWidth, viewportH = window.innerHeight) {
    GAME_WIDTH = w;
    GAME_HEIGHT = h;
    VIEWPORT_WIDTH = Math.max(1, Number(viewportW) || w);
    VIEWPORT_HEIGHT = Math.max(1, Number(viewportH) || h);

    // Calculate how many CSS pixels = 1 game unit
    CSS_PER_UNIT = Math.max(0.01, Math.min(VIEWPORT_WIDTH / w, VIEWPORT_HEIGHT / h));
    const rawScale = 13.5 / (11 * CSS_PER_UNIT);
    UI_SCALE = Math.max(1.0, Math.min(rawScale, 3.6));
}

export function getTextResolution() {
    const dpr = (typeof window !== 'undefined' && Number(window.devicePixelRatio)) || 1;
    return Math.min(4, Math.max(2, Math.ceil(CSS_PER_UNIT * dpr)));
}

export function textStroke(fontSizePx, ratio = 0.14, min = 1, max = 6) {
    const size = Math.max(1, Number(fontSizePx) || 12);
    return Math.max(min, Math.min(max, Math.round(size * ratio)));
}

export function getTopRightBadgeClearance() {
    const vw = Math.max(1, (typeof window !== 'undefined' && window.innerWidth) || VIEWPORT_WIDTH || GAME_WIDTH);
    if (typeof document !== 'undefined') {
        const badge = document.querySelector('archerlab-account-badge');
        if (badge) {
            const rect = badge.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                return {
                    active: true,
                    left: rect.left,
                    right: Math.max(0, vw - rect.right),
                    top: rect.top,
                    bottom: rect.bottom,
                    width: rect.width,
                    height: rect.height,
                };
            }
        }
    }
    const isProdHost = typeof location !== 'undefined'
        && typeof location.hostname === 'string'
        && (location.hostname === 'archerlab.dev' || location.hostname.endsWith('.archerlab.dev'));
    if (isProdHost) {
        const width = vw < 640 ? 150 : 195;
        const height = 48;
        const top = 12;
        const right = 12;
        return {
            active: true,
            left: vw - right - width,
            right,
            top,
            bottom: top + height,
            width,
            height,
        };
    }
    return { active: false, width: 0, height: 0, top: 0, right: 0, bottom: 0, left: vw };
}

// Helper: scaled font size string
export function fs(basePx) {
    return `${Math.round(basePx * UI_SCALE)}px`;
}

// Helper: scaled numeric value (gentler than font scaling to prevent overflow/overlap)
export function uv(base) {
    const dimScale = 1 + (UI_SCALE - 1) * 0.4;
    return Math.round(base * dimScale);
}

export function padText(textObj, top = 4, bottom = 5, left = 2, right = 2) {
    const safeTop = Math.max(top, 3);
    const safeBottom = Math.max(bottom, 3);
    if (textObj && typeof textObj.setPadding === 'function') {
        textObj.setPadding(left, safeTop, right, safeBottom);
    }
    if (textObj && typeof textObj.setResolution === 'function') {
        textObj.setResolution(Math.max(textObj.resolution || 1, getTextResolution()));
    }
    return textObj;
}

export function fitText(textObj, maxW, maxH = 0, minScale = 0.62) {
    if (!textObj) return 1;
    if (typeof textObj.setResolution === 'function') {
        textObj.setResolution(Math.max(textObj.resolution || 1, getTextResolution()));
    }

    const width = Math.max(textObj.width || 1, 1);
    const height = Math.max(textObj.height || 1, 1);
    let scale = 1;

    if (maxW > 0) scale = Math.min(scale, maxW / width);
    if (maxH > 0) scale = Math.min(scale, maxH / height);

    scale = Math.max(minScale, Math.min(1, scale));
    textObj.setScale(scale);
    return scale;
}

// ── System UI palette (Solo Leveling "The System" aesthetic) ──
export const SYSTEM = {
    BG_DEEP: 0x05070d,
    BG_PANEL: 0x080c16,
    BG_PANEL_HI: 0x0f1626,
    BORDER: 0x4dd2ff,
    BORDER_DIM: 0x1f5c8f,
    BORDER_WARN: 0xff3344,
    BORDER_GOLD: 0xe8b64a,
    TEXT_BRIGHT: '#d9f4ff',
    TEXT_CYAN: '#4dd2ff',
    TEXT_CYAN_DIM: '#69bce0',
    TEXT_MUTED: '#8ca3b5',
    TEXT_RED: '#ff5a5a',
    TEXT_GOLD: '#e8b64a',
    SCAN_LINE: 0x0e2033,
};

export const UI_FONT_MONO = '"Courier New", Consolas, Menlo, monospace';
export const UI_FONT_KR = '"Pretendard Variable", Pretendard, "Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';

// Draw an angular-cut panel (System aesthetic). Corners are chamfered instead of rounded.
export function drawSystemPanel(g, x, y, w, h, opts = {}) {
    const {
        cut = 8,
        fill = 0x080c16,
        fillAlpha = 0.85,
        border = 0x4dd2ff,
        borderAlpha = 1,
        borderWidth = 1,
        cutCorners = [true, true, true, true], // [TL, TR, BR, BL]
    } = opts;
    const [ctl, ctr, cbr, cbl] = cutCorners.map(c => c ? cut : 0);
    g.fillStyle(fill, fillAlpha);
    g.lineStyle(borderWidth, border, borderAlpha);
    g.beginPath();
    g.moveTo(x + ctl, y);
    g.lineTo(x + w - ctr, y);
    if (ctr) g.lineTo(x + w, y + ctr); else g.lineTo(x + w, y);
    g.lineTo(x + w, y + h - cbr);
    if (cbr) g.lineTo(x + w - cbr, y + h); else g.lineTo(x + w, y + h);
    g.lineTo(x + cbl, y + h);
    if (cbl) g.lineTo(x, y + h - cbl); else g.lineTo(x, y + h);
    g.lineTo(x, y + ctl);
    if (ctl) g.lineTo(x + ctl, y);
    g.closePath();
    g.fillPath();
    g.strokePath();
}

// Corner brackets (tactical/HUD frame) — 4 L-shaped corners only.
export function drawCornerBrackets(g, x, y, w, h, opts = {}) {
    const {
        len = 10,
        color = 0x4dd2ff,
        alpha = 1,
        lineWidth = 2,
    } = opts;
    g.lineStyle(lineWidth, color, alpha);
    g.beginPath(); g.moveTo(x, y + len); g.lineTo(x, y); g.lineTo(x + len, y); g.strokePath();
    g.beginPath(); g.moveTo(x + w - len, y); g.lineTo(x + w, y); g.lineTo(x + w, y + len); g.strokePath();
    g.beginPath(); g.moveTo(x + w, y + h - len); g.lineTo(x + w, y + h); g.lineTo(x + w - len, y + h); g.strokePath();
    g.beginPath(); g.moveTo(x + len, y + h); g.lineTo(x, y + h); g.lineTo(x, y + h - len); g.strokePath();
}

export const COLORS = {
    SHADOW_PRIMARY: 0x7b2fff,
    SHADOW_DARK: 0x4a1a8a,
    SHADOW_GLOW: 0xb366ff,
    SHADOW_LIGHT: 0xd4aaff,
    PLAYER_BODY: 0x1a1a2e,
    PLAYER_HAIR: 0x2a2a3e,
    PLAYER_COAT: 0x16213e,
    PLAYER_COAT_S: 0x0f0f3f,
    HP_RED: 0xff3333,
    HP_BG: 0x333333,
    XP_PURPLE: 0x9b59b6,
    XP_BG: 0x2c2c3e,
    UI_BG: 0x1a1a2e,
    UI_BORDER: 0x4a1a8a,
    TEXT_WHITE: '#ffffff',
    TEXT_GOLD: '#ffd700',
    TEXT_PURPLE: '#b366ff',
    TEXT_RED: '#ff3333',
    GOBLIN: 0x4a7a3a,
    ORC: 0x6b4423,
    ICE_BEAR: 0xaaccee,
    ANT: 0x8b0000,
    BOSS_IGRIS: 0xcc0000,
    BOSS_TUSK: 0x5a3a1a,
    BOSS_BERU: 0x660033,
    BG_FLOOR: 0x111122,
    BG_FLOOR_LIGHT: 0x161630,
    XP_ORB: 0x66ccff,
    DAGGER: 0xccccdd,
    SLASH: 0x7b2fff,
};

export const RANKS = {
    E: { name: 'E', level: 1,  color: 0x888888, glowAlpha: 0,    label: 'E-Rank Hunter' },
    D: { name: 'D', level: 6,  color: 0x44aa44, glowAlpha: 0.1,  label: 'D-Rank Hunter' },
    C: { name: 'C', level: 12, color: 0x4488ff, glowAlpha: 0.2,  label: 'C-Rank Hunter' },
    B: { name: 'B', level: 18, color: 0xaa44ff, glowAlpha: 0.3,  label: 'B-Rank Hunter' },
    A: { name: 'A', level: 24, color: 0xff8800, glowAlpha: 0.4,  label: 'A-Rank Hunter' },
    S: { name: 'S', level: 30, color: 0xff2222, glowAlpha: 0.6,  label: 'S-Rank Shadow Monarch' },
};

export const RANK_ORDER = ['E', 'D', 'C', 'B', 'A', 'S'];

export const PLAYER_BASE_STATS = {
    hp: 150,
    maxHp: 150,
    attack: 24,
    speed: 160,
    critRate: 0.05,
    critDamage: 2.0,
    xpMultiplier: 1.0,
    cooldownReduction: 0,
    pickupRange: 100,
};

export const MAX_COOLDOWN_REDUCTION = 0.45;

export const XP_TABLE = [
    0, 25, 55, 90, 130, 175, 230, 290, 360, 440,
    530, 630, 680, 820, 980, 1160, 1360, 1580, 1820, 2100,
    2420, 2780, 3200, 3680, 4200, 4800, 5500, 6300, 7200, 8200,
];

// XP_TABLE preserves the authored Lv.1-30 curve. Beyond S-rank, continue with
// a gentle power curve so survival progression never reaches a hard cap.
export function getXpToNext(level) {
    const safeLevel = Math.max(1, Math.floor(Number(level) || 1));
    if (safeLevel < XP_TABLE.length) return XP_TABLE[safeLevel];

    const lastAuthoredLevel = XP_TABLE.length - 1;
    const levelsBeyond = safeLevel - lastAuthoredLevel;
    const lastRequirement = XP_TABLE[lastAuthoredLevel];
    const growth = 1 + levelsBeyond * 0.12 + Math.pow(levelsBeyond, 1.5) * 0.01;
    const requirement = Math.round(lastRequirement * growth / 50) * 50;
    return Math.min(Number.MAX_SAFE_INTEGER, Math.max(lastRequirement + 50, requirement));
}

export const ENEMY_TYPES = {
    // --- 초반 적 (0~3분) ---
    goblin: {
        name: '고블린',
        hp: 90, attack: 8, speed: 85, xp: 5,
        color: 0x4a7a3a, size: 32,
    },
    steelFangLycan: {
        name: '강철 이빨 라이칸',
        hp: 155, attack: 13, speed: 106, xp: 10,
        color: 0x5c7388, size: 38,
    },
    antSoldier: {
        name: '개미 병사',
        hp: 75, attack: 9, speed: 98, xp: 6,
        color: 0x8b0000, size: 30,
    },
    // --- 중반 적 (1~5분) ---
    orc: {
        name: '오크',
        hp: 350, attack: 18, speed: 64, xp: 15,
        color: 0x6b4423, size: 50,
    },
    iceBear: {
        name: '아이스 베어',
        hp: 400, attack: 15, speed: 55, xp: 12,
        color: 0xaaccee, size: 48,
    },
    // --- 후반 적 (4~5분~) ---
    iceElf: {
        name: '아이스 엘프',
        hp: 580, attack: 24, speed: 82, xp: 34,
        color: 0x64b5f6, size: 46,
    },
    stoneGolem: {
        name: '스톤 골렘',
        hp: 900, attack: 22, speed: 55, xp: 45,
        color: 0x666677, size: 66,
    },
    darkMage: {
        name: '다크 메이지',
        hp: 450, attack: 28, speed: 68, xp: 30,
        color: 0x3a1a5e, size: 44,
    },
    // --- 최후반 적 (8분~) ---
    ironKnight: {
        name: '아이언 나이트',
        hp: 1800, attack: 30, speed: 60, xp: 55,
        color: 0x8888aa, size: 56,
    },
    demonWarrior: {
        name: '마족 전사',
        hp: 3000, attack: 34, speed: 68, xp: 80,
        color: 0x440022, size: 62,
    },
};

export const BOSS_TYPES = {
    igris: {
        name: '이그리스',
        hp: 24000, attack: 38, speed: 94, xp: 500,
        color: 0xcc0000, size: 80,
        shadowType: 'melee',
        shadowColor: 0x220000,
        specialCooldown: { phase1: 6400, phase2: 5000 },
    },
    tusk: {
        name: '터스크',
        hp: 96000, attack: 52, speed: 68, xp: 800,
        color: 0x5a3a1a, size: 100,
        shadowType: 'tank',
        shadowColor: 0x1a1000,
        specialCooldown: { phase1: 7800, phase2: 6200 },
    },
    beru: {
        name: '베루',
        hp: 135000, attack: 60, speed: 102, xp: 1200,
        color: 0x660033, size: 90,
        shadowType: 'ranged',
        shadowColor: 0x110022,
        specialCooldown: { phase1: 6200, phase2: 5000 },
    },
};

export const BOSS_SCHEDULE = [
    { time: 120, type: 'igris', hp: 16800 },      // 2분
    { time: 420, type: 'tusk', hp: 96000 },       // 7분
    { time: 780, type: 'beru', hp: 225000 },      // 13분
    // 후반 보스 재등장 (강화 버전)
    { time: 1080, type: 'igris', hp: 440000, atkMult: 1.5 },  // 18분
    { time: 1440, type: 'tusk', hp: 470000, atkMult: 1.2 },   // 24분
    { time: 1800, type: 'beru', hp: 560000, atkMult: 1.2 },   // 30분
];

export const WAVE_CONFIG = {
    baseSpawnInterval: 1150,
    minSpawnInterval: 240,
    spawnReductionPerMinute: 90,
    baseEnemiesPerSpawn: 3,
    extraEnemiesPerMinute: 1.05,
    maxEnemiesOnScreen: 135,
    difficultyMultiplierPerMinute: 0.18,
};

export const WEAPONS = {
    basicDagger: {
        name: '단검 공격',
        description: '쌍단검으로 가까운 적을 베고 찌릅니다.',
        type: 'melee',
        soundKey: 'shadowMonarchBasicDagger',
        unlockLevel: 1,
        baseDamage: 55,
        baseCooldown: 650,
        baseCount: 1,
        attackRange: 205,
        targetAcquireMultiplier: 2,
        hitAngle: 0.42,
        attackStyle: 'dualDaggerCrossThrust',
        // Advance on each emitted attack, including level-up extra attacks.
        basicAttackPattern: [
            { motion: 'cut', side: 1, style: 'daggerSlash' },
            { motion: 'reverse', side: -1, style: 'daggerSlash' },
            { motion: null, side: 1 },
        ],
        basicAttackEffectKey: 'shadow_dagger_slash',
        effectOrientation: 'bodyThrust',
        effectScale: 0.58,
        visualRangeRatio: 0.9,
        levelBonuses: {
            2: { damage: 8 },
            3: { damage: 10 },
            4: { damage: 12 },
            5: { damage: 12 },
            6: { cooldown: -50, count: 1 },
            7: { damage: 14 },
            8: { damage: 14 },
            9: { cooldown: -50, damage: 12 },
            10: { count: 1, damage: 16 },
        },
    },
    shadowDagger: {
        name: '단검 투척',
        description: '가장 가까운 적에게 그림자 단검을 빠르게 투척합니다.',
        type: 'projectile',
        soundKey: 'shadowMonarchShadowDagger',
        unlockLevel: 5,
        baseDamage: 135,
        baseCooldown: 1200,
        baseCount: 1,
        projectileRange: 1150,
        minHitRadius: 24,
        effectKey: 'shadow_dagger',
        effectOrientation: 'projectile',
        projectileScale: 0.28,
        levelBonuses: {
            2: { damage: 10 },
            3: { damage: 12 },
            4: { count: 1, damage: 12 },
            5: { cooldown: -25 },
            6: { damage: 14 },
            7: { cooldown: -25, damage: 14 },
            8: { damage: 16 },
            9: { count: 1, damage: 16 },
            10: { damage: 18, cooldown: -35 },
        },
    },
    shadowSlash: {
        name: '그림자 베기',
        description: '전방에 그림자 검기를 휘둘러 적을 벱니다.',
        type: 'melee',
        soundKey: 'shadowMonarchShadowSlash',
        unlockLevel: 10,
        baseDamage: 120,
        baseCooldown: 1500,
        baseCount: 1,
        slashRange: 350,
        slashArc: 0.8,
        effectKey: 'shadow_slash',
        effectOrientation: 'forwardArc',
        effectScale: 0.67,
        visualRangeRatio: 0.9,
        levelBonuses: {
            2: { damage: 12 },
            3: { range: 15 },
            4: { count: 1, damage: 15 },
            5: { cooldown: -100 },
            6: { damage: 18 },
            7: { range: 20 },
            8: { count: 1, damage: 20 },
            9: { cooldown: -100, damage: 22 },
            10: { damage: 30, range: 30 },
        },
    },
    rulersAuthority: {
        name: '지배자의 권능',
        description: '텔레키네시스로 주변 적에게 범위 피해를 줍니다.',
        type: 'area',
        soundKey: 'shadowMonarchRulersAuthority',
        unlockLevel: 15,
        baseDamage: 150,
        baseCooldown: 3400,
        baseCount: 1,
        blastRange: 160,
        acquireRange: 520,
        damageMult: 0.72,
        effectKey: 'rulers_authority',
        effectOrientation: 'targetImpact',
        levelBonuses: {
            2: { damage: 8 },
            3: { range: 25 },
            4: { damage: 9 },
            5: { cooldown: -70 },
            6: { range: 35, damage: 9 },
            7: { damage: 10 },
            8: { range: 45 },
            9: { cooldown: -80, damage: 11 },
            10: { damage: 14, range: 60 },
        },
    },
    dragonFear: {
        name: '용의 공포',
        description: '공포의 오라로 주변 적의 이동속도를 늦춥니다.',
        type: 'aura',
        soundKey: 'shadowMonarchDragonFear',
        unlockLevel: 20,
        baseDamage: 85,
        baseCooldown: 3500,
        baseCount: 1,
        auraRange: 240,
        slowMultiplier: 0.65,
        auraDuration: 1500,
        effectKey: 'dragon_fear',
        effectOrientation: 'selfRadial',
        levelBonuses: {
            2: { damage: 4 },
            3: { range: 20 },
            4: { slow: 0.01 },
            5: { cooldown: -60 },
            6: { damage: 5, range: 20 },
            7: { slow: 0.02 },
            8: { damage: 6, range: 25 },
            9: { cooldown: -70, slow: 0.02 },
            10: { damage: 8, range: 50, slow: 0.02 },
        },
    },
};

function cloneWeapon(baseKey, key, opts) {
    const base = WEAPONS[baseKey];
    return {
        ...base,
        ...opts,
        key,
        baseWeaponKey: opts.baseWeaponKey || baseKey,
        classKey: opts.classKey || baseKey,
        levelBonuses: { ...base.levelBonuses, ...(opts.levelBonuses || {}) },
    };
}

Object.assign(WEAPONS, {
    lightPierce: cloneWeapon('basicDagger', 'lightPierce', {
        name: '빛가름 검격',
        description: '가까운 적을 광휘의 검날로 빠르게 베어냅니다.',
        attackStyle: 'swordSlash',
        basicAttackPattern: [{ motion: null, side: 1 }, { motion: 'rise', side: -1 }],
        basicAttackEffectKey: 'light_sword_slash',
        effectOrientation: 'bodyArc',
        effectRotationOffset: -Math.PI / 4,
        effectFrameMs: 40,
        effectStartFrame: 1,
        effectPeakAlpha: 0.94,
        imageOnlyVfx: true,
        soundKey: 'lightSwordSlash',
        attackRange: 225,
        targetRangeBonus: 55,
        hitRangeBonus: 35,
        hitAngle: 0.78,
        effectKey: 'light_pierce',
        effectColor: 0xffd86a,
        effectGlowColor: 0xffffff,
        effectDarkColor: 0x7a5d16,
        effectScale: 1.1,
        visualRangeRatio: 0.9,
    }),
    lightLance: cloneWeapon('shadowDagger', 'lightLance', {
        name: '섬광 찌르기',
        description: '빛의 창끝처럼 전방을 빠르게 관통해 찌릅니다.',
        type: 'melee',
        classKey: 'shadowSlash',
        slashMode: 'linePierce',
        imageOnlyVfx: true,
        soundKey: 'lightLance',
        baseCooldown: 1500,
        acquireRange: 360,
        slashRange: 345,
        lineWidth: 20,
        damageMult: 1.06,
        patternDelay: 130,
        motionDuration: 190,
        effectKey: 'light_lance_pierce',
        effectOrientation: 'projectile',
        effectRotationOffset: -3 * Math.PI / 4,
        combineProceduralVfx: false,
        effectPeakAlpha: 1,
        effectFrameMs: 42,
        effectFadeDelay: 210,
        effectFadeDuration: 180,
        effectColor: 0xffd86a,
        effectGlowColor: 0xffffff,
        effectDarkColor: 0x7a5d16,
        effectScale: 0.52,
        visualRangeRatio: 0.96,
    }),
    lightCrescent: cloneWeapon('shadowSlash', 'lightCrescent', {
        name: '광휘 참격',
        description: '전방에 넓은 빛의 검기를 휘둘러 적을 벱니다.',
        imageOnlyVfx: true,
        soundKey: 'lightCrescent',
        baseCooldown: 1900,
        acquireRange: 330,
        slashRange: 300,
        slashArc: 0.72,
        hitAngle: 0.72,
        damageMult: 1.12,
        effectKey: 'light_crescent',
        effectOrientation: 'forwardArc',
        effectRotationOffset: -Math.PI / 2,
        effectColor: 0xffd86a,
        effectGlowColor: 0xffffff,
        effectDarkColor: 0x7a5d16,
        effectScale: 0.87,
        visualRangeRatio: 0.9,
    }),
    lightJudgment: cloneWeapon('rulersAuthority', 'lightJudgment', {
        name: '심판의 낙광',
        description: '적 무리 위에 압축된 빛을 떨어뜨려 범위 피해를 줍니다.',
        soundKey: 'lightJudgment',
        baseCooldown: 3600,
        targetMode: 'cluster',
        strikeCount: 2,
        strikeDelay: 210,
        imageOnlyVfx: true,
        blastRange: 175,
        acquireRange: 338,
        impactDelay: 260,
        damageMult: 0.56,
        smoothVisual: true,
        visualStartScaleRatio: 0.38,
        visualEndScaleRatio: 1.16,
        visualFadeInDuration: 260,
        visualHoldDuration: 70,
        visualFadeOutDuration: 420,
        visualPeakAlpha: 0.8,
        effectKey: 'light_judgment',
        effectOrientation: 'targetImpact',
        effectColor: 0xffd86a,
        effectGlowColor: 0xffffff,
        effectDarkColor: 0x7a5d16,
    }),
    lightSanctum: cloneWeapon('dragonFear', 'lightSanctum', {
        name: '성광 압박',
        description: '찬란한 위압으로 주변 적에게 피해를 주고 움직임을 늦춥니다.',
        soundKey: 'lightSanctum',
        baseDamage: 90,
        baseCooldown: 3400,
        auraRange: 235,
        slowMultiplier: 0.68,
        imageOnlyVfx: true,
        auraDuration: 1300,
        damageMult: 0.8,
        smoothVisual: true,
        visualStartScaleRatio: 1,
        visualEndScaleRatio: 1.2,
        visualFadeInDuration: 320,
        visualHoldDuration: 100,
        visualFadeOutDuration: 430,
        visualPeakAlpha: 0.72,
        effectKey: 'light_sanctum',
        effectOrientation: 'selfRadial',
        effectColor: 0xffd86a,
        effectGlowColor: 0xffffff,
        effectDarkColor: 0x7a5d16,
    }),
    tigerPalm: cloneWeapon('basicDagger', 'tigerPalm', {
        name: '백호 장타',
        description: '근접 적에게 묵직한 손날 타격을 꽂아 넣습니다.',
        attackStyle: 'clawSwipe',
        basicAttackPattern: [{ motion: null, side: 1 }, { motion: 'backhand', side: -1 }],
        basicAttackEffectKey: 'tiger_claw_swipe',
        effectOrientation: 'bodyArc',
        effectRotationOffset: -Math.PI / 4,
        soundKey: 'tigerClaw',
        attackRange: 192,
        targetRangeBonus: 30,
        hitRangeBonus: 0,
        hitAngle: 0.82,
        effectKey: 'tiger_palm',
        effectColor: 0xbfeaff,
        effectGlowColor: 0xffffff,
        effectDarkColor: 0x17425a,
        effectScale: 0.69,
        visualRangeRatio: 0.9,
    }),
    tigerFang: cloneWeapon('shadowDagger', 'tigerFang', {
        name: '백호 송곳니',
        description: '짧은 거리에서 백호의 송곳니 연타로 전방을 찢습니다.',
        type: 'melee',
        classKey: 'shadowSlash',
        soundKey: 'tigerFang',
        baseCooldown: 1550,
        acquireRange: 285,
        arcOffsets: [-0.5, 0, 0.5],
        slashRange: 225,
        slashArc: 0.86,
        hitAngle: 0.78,
        damageMult: 0.44,
        levelBonuses: {
            2: { damage: 10 },
            3: { damage: 10 },
            4: { damage: 12, cooldown: -40 },
            5: { damage: 12 },
            6: { cooldown: -40 },
            7: { damage: 14 },
            8: { damage: 14, cooldown: -40 },
            9: { damage: 14 },
            10: { count: 1, damage: 16, cooldown: -50 },
        },
        effectKey: 'tiger_fang_combo',
        effectOrientation: 'forwardArc',
        effectRotationOffset: -Math.PI / 4,
        effectColor: 0xbfeaff,
        effectGlowColor: 0xffffff,
        effectDarkColor: 0x17425a,
        effectScale: 0.5,
        visualRangeRatio: 0.9,
    }),
    tigerRend: cloneWeapon('shadowSlash', 'tigerRend', {
        name: '맹호 찢기',
        description: '날카로운 호랑이 발톱의 궤적으로 앞의 적을 찢습니다.',
        soundKey: 'tigerRend',
        baseCooldown: 1900,
        acquireRange: 345,
        slashRange: 315,
        slashArc: 1.2,
        hitAngle: 1.0,
        damageMult: 0.9,
        effectKey: 'tiger_rend',
        effectOrientation: 'forwardArc',
        effectColor: 0xbfeaff,
        effectGlowColor: 0xffffff,
        effectDarkColor: 0x17425a,
        effectScale: 0.58,
        visualRangeRatio: 0.9,
    }),
    tigerQuake: cloneWeapon('rulersAuthority', 'tigerQuake', {
        name: '백호 진각',
        description: '땅을 짓밟아 충격파를 터뜨리고 적 무리를 무너뜨립니다.',
        soundKey: 'tigerQuake',
        baseCooldown: 3300,
        targetMode: 'self',
        blastRange: 195,
        impactDelay: 90,
        damageMult: 0.75,
        slowMultiplier: 0.72,
        slowDuration: 1200,
        effectKey: 'tiger_quake',
        effectOrientation: 'selfRadial',
        effectColor: 0xbfeaff,
        effectGlowColor: 0xffffff,
        effectDarkColor: 0x17425a,
    }),
    tigerGuard: cloneWeapon('dragonFear', 'tigerGuard', {
        name: '투왕 위압',
        description: '야수의 위압으로 주변 적에게 피해와 둔화를 겁니다.',
        soundKey: 'tigerGuard',
        baseDamage: 90,
        baseCooldown: 3500,
        auraRange: 210,
        slowMultiplier: 0.6,
        auraDuration: 1500,
        damageMult: 0.75,
        effectKey: 'tiger_guard',
        effectOrientation: 'selfRadial',
        effectColor: 0xbfeaff,
        effectGlowColor: 0xffffff,
        effectDarkColor: 0x17425a,
    }),
    flameSpark: cloneWeapon('basicDagger', 'flameSpark', {
        name: '화염 점화',
        description: '가까운 적을 짧은 화염 폭발로 태웁니다.',
        hitEffect: 'burn',
        attackStyle: 'fireball',
        basicAttackPattern: [{ motion: null }, { motion: null }, { motion: 'lift' }],
        basicAttackEffectKey: 'flame_fireball',
        effectOrientation: 'projectile',
        effectRotationOffset: -Math.PI / 7,
        soundKey: 'flameSpark',
        baseDamage: 48,
        attackRange: 342,
        targetRangeBonus: 80,
        projectileRangeBonus: 54,
        impactRadius: 38,
        effectKey: 'flame_spark',
        effectColor: 0xff7a34,
        effectGlowColor: 0xffd86a,
        effectDarkColor: 0x7a2108,
        effectScale: 1.49,
    }),
    flameBolt: cloneWeapon('shadowDagger', 'flameBolt', {
        name: '화염구',
        description: '가장 가까운 적을 향해 불타는 화염구를 발사합니다.',
        hitEffect: 'burn',
        soundKey: 'flameBolt',
        baseCooldown: 1700,
        projectileRange: 950,
        projectileDuration: 920,
        minHitRadius: 30,
        explosionRadius: 80,
        explosionDamageMult: 0.32,
        damageMult: 0.95,
        projectileScale: 0.54,
        effectKey: 'flame_bolt',
        effectOrientation: 'projectile',
        effectRotationOffset: -Math.PI / 4,
        effectColor: 0xff7a34,
        effectGlowColor: 0xffd86a,
        effectDarkColor: 0x7a2108,
        effectScale: 0.5,
    }),
    flameArc: cloneWeapon('shadowSlash', 'flameArc', {
        name: '화염 호월',
        description: '부채꼴 화염 검기로 전방의 적을 쓸어냅니다.',
        hitEffect: 'burn',
        soundKey: 'flameArc',
        baseCooldown: 2300,
        acquireRange: 380,
        arcOffsets: [-0.42, 0, 0.42],
        slashRange: 330,
        slashArc: 0.62,
        hitAngle: 0.62,
        damageMult: 0.3,
        aftershockRadius: 78,
        aftershockDamageMult: 0.06,
        effectKey: 'flame_arc',
        effectOrientation: 'forwardArc',
        effectRotationOffset: 3 * Math.PI / 4,
        effectColor: 0xff7a34,
        effectGlowColor: 0xffd86a,
        effectDarkColor: 0x7a2108,
        effectScale: 0.58,
        visualRangeRatio: 0.9,
    }),
    flameMeteor: cloneWeapon('rulersAuthority', 'flameMeteor', {
        name: '유성 낙인',
        description: '적 무리에 유성 문장을 폭발시켜 광역 피해를 줍니다.',
        hitEffect: 'burn',
        soundKey: 'flameMeteor',
        baseCooldown: 4100,
        targetMode: 'randomCluster',
        strikeCount: 2,
        strikeDelay: 160,
        blastRange: 145,
        acquireRange: 650,
        randomOffsetRadius: 180,
        impactDelay: 260,
        damageMult: 0.5,
        effectKey: 'flame_meteor',
        effectOrientation: 'targetImpact',
        effectColor: 0xff7a34,
        effectGlowColor: 0xffd86a,
        effectDarkColor: 0x7a2108,
    }),
    flameInferno: cloneWeapon('dragonFear', 'flameInferno', {
        name: '화염 장막',
        description: '주변을 불길로 덮어 적에게 피해와 둔화를 남깁니다.',
        hitEffect: 'burn',
        soundKey: 'flameInferno',
        baseDamage: 85,
        baseCooldown: 4000,
        auraRange: 245,
        slowMultiplier: 0.78,
        auraDuration: 1500,
        damageMult: 0.45,
        tickCount: 3,
        tickInterval: 400,
        tickDamageMult: 0.25,
        effectKey: 'flame_inferno',
        effectOrientation: 'selfRadial',
        effectColor: 0xff7a34,
        effectGlowColor: 0xffd86a,
        effectDarkColor: 0x7a2108,
    }),
    sanctuaryStrike: cloneWeapon('basicDagger', 'sanctuaryStrike', {
        name: '성역 타격',
        description: '정화의 힘을 담은 짧은 타격으로 가까운 적을 밀어냅니다.',
        attackStyle: 'sanctuaryBurst',
        basicAttackPattern: [{ motion: null }, { motion: null }, { motion: 'blessing' }],
        basicAttackEffectKey: 'sanctuary_mace_slam',
        effectOrientation: 'targetImpact',
        soundKey: 'sanctuaryStaffCast',
        hitEffect: 'sanctuary',
        baseDamage: 45,
        attackRange: 276,
        targetRangeBonus: 30,
        impactRangeBonus: -12,
        impactRadius: 88,
        effectKey: 'sanctuary_strike',
        effectColor: 0x66f2b0,
        effectGlowColor: 0xe8fff5,
        effectDarkColor: 0x0d6543,
        effectScale: 0.54,
    }),
    sanctuaryOrb: cloneWeapon('shadowDagger', 'sanctuaryOrb', {
        name: '성역 파동',
        description: '주변에 정화 파동을 펼쳐 적을 늦추고 자신을 회복합니다.',
        type: 'area',
        classKey: 'rulersAuthority',
        soundKey: 'sanctuaryOrb',
        hitEffect: 'sanctuary',
        targetMode: 'self',
        baseDamage: 82,
        baseCooldown: 2000,
        blastRange: 205,
        impactDelay: 120,
        slowMultiplier: 0.8,
        slowDuration: 1200,
        damageMult: 0.8,
        healPercent: 0.035,
        healCooldownMs: 4000,
        levelBonuses: {
            2: { damage: 6, cooldown: -35 },
            3: { damage: 7 },
            4: { damage: 8, cooldown: -35 },
            5: { damage: 8 },
            6: { cooldown: -35 },
            7: { damage: 9 },
            8: { damage: 9 },
            9: { damage: 9, cooldown: -35 },
            10: { damage: 10 },
        },
        effectKey: 'sanctuary_pulse',
        effectOrientation: 'selfRadial',
        effectColor: 0x66f2b0,
        effectGlowColor: 0xe8fff5,
        effectDarkColor: 0x0d6543,
        effectScale: 0.54,
    }),
    sanctuaryArc: cloneWeapon('shadowSlash', 'sanctuaryArc', {
        name: '정화의 호',
        description: '전방에 정화의 호선을 그어 적을 베어냅니다.',
        soundKey: 'sanctuaryArc',
        hitEffect: 'sanctuary',
        baseDamage: 92,
        baseCooldown: 2100,
        acquireRange: 340,
        slashRange: 280,
        slashArc: 0.92,
        hitAngle: 0.92,
        damageMult: 0.8,
        slowMultiplier: 0.8,
        slowDuration: 1000,
        effectKey: 'sanctuary_arc',
        effectOrientation: 'forwardArc',
        effectRotationOffset: Math.PI,
        effectPeakAlpha: 0.96,
        effectHold: 55,
        effectFadeDuration: 360,
        effectColor: 0x66f2b0,
        effectGlowColor: 0xe8fff5,
        effectDarkColor: 0x0d6543,
        effectScale: 0.73,
        visualRangeRatio: 0.9,
    }),
    sanctuarySeal: cloneWeapon('rulersAuthority', 'sanctuarySeal', {
        name: '성역 문장',
        description: '지면에 성역 문장을 펼쳐 적 무리에 범위 피해를 줍니다.',
        soundKey: 'sanctuarySeal',
        hitEffect: 'sanctuary',
        baseDamage: 105,
        baseCooldown: 2700,
        blastRange: 220,
        acquireRange: 680,
        damageMult: 0.72,
        slowMultiplier: 0.78,
        slowDuration: 1400,
        effectKey: 'sanctuary_seal',
        effectOrientation: 'targetImpact',
        effectColor: 0x66f2b0,
        effectGlowColor: 0xe8fff5,
        effectDarkColor: 0x0d6543,
    }),
    sanctuaryField: cloneWeapon('dragonFear', 'sanctuaryField', {
        name: '수호 결계',
        description: '수호 결계를 펼쳐 주변 적을 약화시키고 피해를 줍니다.',
        soundKey: 'sanctuaryField',
        hitEffect: 'sanctuary',
        baseDamage: 70,
        baseCooldown: 3800,
        auraRange: 260,
        slowMultiplier: 0.7,
        auraDuration: 1600,
        damageMult: 0.35,
        tickCount: 2,
        tickInterval: 500,
        tickDamageMult: 0.18,
        healPercent: 0.07,
        healCooldownMs: 7600,
        effectKey: 'sanctuary_field',
        effectOrientation: 'selfRadial',
        effectColor: 0x66f2b0,
        effectGlowColor: 0xe8fff5,
        effectDarkColor: 0x0d6543,
    }),
});

Object.entries(WEAPONS).forEach(([key, config]) => {
    config.key = key;
    config.baseWeaponKey = config.baseWeaponKey || key;
    config.classKey = config.classKey || key;
    // Every character combat VFX has a dedicated authored image sequence.
    // Runtime-drawn lines, rings, and particles must never be composited on it.
    config.imageOnlyVfx = true;
    config.combineProceduralVfx = false;
});

export const PASSIVES = {
    swiftness:  { name: '신속', description: '이동속도 +8%', stat: 'speed', bonus: 0.08, icon: 0x44ff44 },
    vitality:   { name: '체력 강화', description: '최대 HP +12%', stat: 'maxHp', bonus: 0.12, icon: 0xff4444 },
    strength:   { name: '공격력 강화', description: '공격력 +8%', stat: 'attack', bonus: 0.08, icon: 0xff8844 },
    critMaster: { name: '치명타 확률 강화', description: '치명타 확률 +8%', stat: 'critRate', bonus: 0.08, icon: 0xffff44 },
    scholar:    { name: '학습 능력', description: '경험치 +12%', stat: 'xpMultiplier', bonus: 0.12, icon: 0x44aaff },
    hastening:  { name: '쿨타임 감소', description: '스킬 쿨타임 -4.5%', stat: 'cooldownReduction', bonus: 0.045, icon: 0xaa44ff },
    magnet:     { name: '자석', description: '아이템 획득 범위 +25%', stat: 'pickupRange', bonus: 0.25, icon: 0x66ccff },
};
