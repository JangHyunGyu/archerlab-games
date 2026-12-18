import { createRankingTable } from '../ui/RankingTable.js?v=20260913-immersive-v1';
import { UIAssets } from '../ui/UIAssets.js?v=20261127-gothic-ui-v1';
import { getShadowMenuLayout } from '../ui/MenuLayout.js?v=20260913-crafted-ui-v1&resp=20261210-v1';
import {
    GAME_WIDTH, GAME_HEIGHT,
    SYSTEM, UI_FONT_MONO, UI_FONT_KR,
    fs, uv, drawSystemPanel, padText,
    getTextResolution, textStroke, getTopRightBadgeClearance,
} from '../utils/Constants.js?v=20261202-elite-v1&resp=20261210-v1';
import { SpriteFactory } from '../utils/SpriteFactory.js?v=20261120-fastload-v2';
import { SoundManager } from '../managers/SoundManager.js?v=20261127-sfx-sync-v1';
import { t, LANG, LANGUAGES, setLang, GAME_API_URL, GAME_ID_SHADOW } from '../utils/i18n.js?v=20260928-locale-exports-v1&audit=20261009-v1&resp=20261210-v1';
import { GameScene } from './GameScene.js?v=20260928-locale-exports-v1&ranking=20261006-client-exception-v1&levelup=20261009-audio-v3&orient=20261009-orient-v1&audit=20261009-v1&arise=20261010-v1&audiofix=20261018-cleanup-v1&fastload=20261120-v2&ui=20261127-gothic-ui-v2&elite=20261202-v1&resp=20261210-v1';
import { CHARACTER_DEFS, getCharacter, getStoredCharacterId, setStoredCharacterId, getCharacterRankingGameId } from '../utils/Characters.js';
import {
    getCharacterMenuPortraitAsset,
    getMenuDeferredAssetList,
    getSharedGameplayCoreAssetList,
    getCharacterStarterAssetList,
    getGameplayCoreAssetList,
} from '../utils/AssetManifest.js?v=20261120-fastload-v2';
import { getCharacterMenuLabels, getCharacterText } from '../utils/CharacterLocalization.js';

export class MenuScene extends Phaser.Scene {
    constructor() {
        super({ key: 'MenuScene' });
        this._webpSupported = null;
        this._idleWarmupTimer = null;
        this._idleWarmupActive = false;
        this._idleWarmupStopped = false;
        this._idleWarmupQueue = [];
        this._idleWarmupQueuedKeys = new Set();
        this._idleWarmupFallbacks = new Map();
        this._idleWarmupListeners = null;
        this._portraitSwapListeners = [];
    }

    create() {
        this._registerResponsiveRebuild();
        this._createCleanMenu();
    }

    _registerResponsiveRebuild() {
        this._onMenuResize = () => {
            if (this._startingGame) return;
            if (this._resizeRefreshTimer) this._resizeRefreshTimer.remove(false);
            this._resizeRefreshTimer = this.time.delayedCall(80, () => {
                this._resizeRefreshTimer = null;
                this._restartMenuScene();
            });
        };
        this.events.on('game-resize', this._onMenuResize, this);
        this.events.once('shutdown', () => {
            if (this._resizeRefreshTimer) {
                this._resizeRefreshTimer.remove(false);
                this._resizeRefreshTimer = null;
            }
            if (this._onMenuResize) {
                this.events.off('game-resize', this._onMenuResize, this);
                this._onMenuResize = null;
            }
        });
    }

    _createLegacyMenu() {
        const alLink = document.getElementById('archerlab-link');
        if (alLink) alLink.style.display = '';

        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
            || ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
        const isPortrait = GAME_HEIGHT > GAME_WIDTH;
        const isNarrow = GAME_WIDTH <= 1100;  // narrow phone, portrait
        const isShortLandscape = !isPortrait && GAME_HEIGHT <= 820 && GAME_WIDTH > 1180;
        const isCompactMenu = isNarrow || isShortLandscape;
        const isLandscapePhone = isMobile && !isPortrait;

        this._modalElements = [];
        this._dropdownElements = [];
        this._startingGame = false;
        this.selectedCharacterId = getStoredCharacterId();

        this._createMenuBackdrop({ isPortrait, isShortLandscape });

        const centerX = GAME_WIDTH / 2;
        const sidePad = uv(20);

        // Content anchor — centered vertical block so layout doesn't spread on tall portrait
        const contentH = Math.min(GAME_HEIGHT, uv(860));
        const contentTop = (GAME_HEIGHT - contentH) / 2;
        const cy = (pct) => contentTop + contentH * pct;
        this._createHeroFocus(centerX, cy, { isPortrait, isShortLandscape });

        // ── Top status line ─────────────────────
        // Skip on narrow/portrait to avoid colliding with HTML ArcherLab link
        if (!isCompactMenu && !isPortrait) {
            const topY = uv(22);
            const sysTxt = this.add.text(uv(22), topY, '[ SYSTEM · ONLINE ]', {
                fontSize: fs(11), fontFamily: UI_FONT_MONO, color: SYSTEM.TEXT_CYAN,
            });
            const cursor = this.add.text(uv(22) + sysTxt.width + 2, topY, '▋', {
                fontSize: fs(11), fontFamily: UI_FONT_MONO, color: SYSTEM.TEXT_CYAN,
            });
            this.tweens.add({ targets: cursor, alpha: { from: 1, to: 0.25 }, duration: 600, yoyo: true, repeat: -1 });

            const topLine = this.add.graphics();
            topLine.lineStyle(1, SYSTEM.BORDER, 0.35);
            topLine.lineBetween(uv(18), topY + uv(18), GAME_WIDTH - uv(140), topY + uv(18));
        }

        // ── Title block ─────────────────────────
        const titleSize = isShortLandscape ? 40 : (isPortrait ? 48 : (isMobile ? 42 : 60));
        const titleY = cy(isShortLandscape ? 0.13 : 0.15);
        const titleText = this.add.text(centerX, titleY, t('title'), {
            fontSize: fs(titleSize),
            fontFamily: UI_FONT_KR,
            fontStyle: 'bold',
            color: SYSTEM.TEXT_BRIGHT,
        }).setOrigin(0.5);

        // Auto-shrink title if wider than available space
        const titleMaxW = GAME_WIDTH - sidePad * 2;
        if (titleText.width > titleMaxW) {
            titleText.setScale(titleMaxW / titleText.width);
        }

        const uw = titleText.displayWidth;
        const ulG = this.add.graphics();
        ulG.lineStyle(2, SYSTEM.BORDER, 1);
        const ulY = titleY + titleText.displayHeight / 2 + uv(6);
        ulG.lineBetween(centerX - uw / 2, ulY, centerX + uw / 2, ulY);
        ulG.lineStyle(1, SYSTEM.BORDER_DIM, 0.55);
        const ulExt = Math.min(uv(24), (GAME_WIDTH - uw) / 2 - sidePad);
        if (ulExt > 0) {
            ulG.lineBetween(centerX - uw / 2 - ulExt, ulY + uv(4), centerX + uw / 2 + ulExt, ulY + uv(4));
        }

        // Subtitle — skip on short landscape (phone) to save vertical space
        if (!isLandscapePhone && !isShortLandscape) {
            const subText = this.add.text(centerX, ulY + uv(18), 'S H A D O W   ·   S U R V I V A L', {
                fontSize: fs(isNarrow ? 11 : 13),
                fontFamily: UI_FONT_MONO,
                color: SYSTEM.TEXT_CYAN_DIM,
                letterSpacing: 0,
            }).setOrigin(0.5);
            if (subText.width > titleMaxW) subText.setScale(titleMaxW / subText.width);
        }

        // ── System notification panel ──────────
        const panelW = Math.min(uv(520), GAME_WIDTH - sidePad * 2);
        const panelH = uv(isCompactMenu ? 96 : 106);  // extra height for wrap
        const panelX = centerX - panelW / 2;
        const panelY = cy(isShortLandscape ? 0.31 : 0.34);
        const panelG = this.add.graphics();
        drawSystemPanel(panelG, panelX, panelY, panelW, panelH, {
            cut: uv(10),
            fill: SYSTEM.BG_PANEL, fillAlpha: 0.9,
            border: SYSTEM.BORDER, borderAlpha: 0.9, borderWidth: 1,
        });

        // Panel header tag
        this.add.text(panelX + uv(18), panelY - uv(9), ' SYSTEM · NOTICE ', {
            fontSize: fs(10), fontFamily: UI_FONT_MONO, color: SYSTEM.TEXT_CYAN,
            backgroundColor: '#05070d', padding: { left: 6, right: 6, top: 1, bottom: 1 },
        });

        // Messages (typewriter) — localized, auto-shrink if needed
        const msgs = [t('menuMsg1'), t('menuMsg2'), t('menuMsg3')];
        const msgStyle = {
            fontSize: fs(isCompactMenu ? 10 : 14),
            fontFamily: UI_FONT_KR,
            color: SYSTEM.TEXT_BRIGHT,
        };
        const msgMaxW = panelW - uv(44);
        // Safety factor — CJK font measurement is unreliable until webfont loads
        const SAFETY = 0.82;
        const msgEls = msgs.map((fullMsg, i) => {
            const el = this.add.text(panelX + uv(22), panelY + uv(16) + i * uv(isCompactMenu ? 20 : 24), fullMsg, msgStyle);
            const scale = Math.min(1, (msgMaxW * SAFETY) / Math.max(el.width, 1));
            if (scale < 1) el.setScale(scale);
            el.setText('');
            return el;
        });
        msgs.forEach((m, i) => {
            this.time.delayedCall(250 + i * 420, () => this._typewrite(msgEls[i], m));
        });

        const startGame = async (resume = false, characterIdOverride = null) => {
            if (this._startingGame) return;
            this._startingGame = true;
            const characterId = resume
                ? (characterIdOverride || this.selectedCharacterId)
                : setStoredCharacterId(characterIdOverride || this.selectedCharacterId);
            this.selectedCharacterId = characterId;
            if (!this.game._soundManager) {
                this.game._soundManager = new SoundManager();
                this.game._soundManager.init();
            }
            const sm = this.game._soundManager;
            sm.stopIntroMusic();
            await sm.resume(true);
            this.cameras.main.fadeOut(500, 0, 0, 0);
            this.time.delayedCall(500, () => this.scene.start('GameScene', { resume, characterId }));
        };

        // ── Main action buttons ─────────────────
        const hasSave = GameScene.hasSavedGame();
        const btnW = Math.min(uv(isNarrow ? 330 : 300), GAME_WIDTH - sidePad * 2);
        const startH = uv(isShortLandscape ? 44 : 52);
        const resumeH = uv(isShortLandscape ? 54 : 64);
        const actionGap = uv(isShortLandscape ? 8 : 12);
        const actionTop = Math.max(
            panelY + panelH + uv(isShortLandscape ? 24 : 38),
            cy(hasSave ? 0.56 : 0.60)
        );
        let nextActionY = actionTop;

        if (hasSave) {
            const summary = GameScene.getSavedSummary();
            const savedText = getCharacterText(getCharacter(((summary === null || summary === void 0 ? void 0 : summary.characterId))));
            const min = Math.floor((((summary === null || summary === void 0 ? void 0 : summary.timeSec)) || 0) / 60).toString().padStart(2, '0');
            const sec = ((((summary === null || summary === void 0 ? void 0 : summary.timeSec)) || 0) % 60).toString().padStart(2, '0');
            this._makeResumeButton(centerX - btnW / 2, nextActionY, btnW, resumeH, {
                title: t('continueGame'),
                meta: `${savedText.name}  LV.${String(((summary === null || summary === void 0 ? void 0 : summary.level)) || 1).padStart(2, '0')}  ·  ${min}:${sec}`.trim(),
                isNarrow,
                onClick: () => startGame(true),
            });
            nextActionY += resumeH + actionGap;
        }

        this._makeButton(centerX - btnW / 2, nextActionY, btnW, startH, {
            label: t('startGame'),
            labelColor: SYSTEM.TEXT_BRIGHT,
            border: SYSTEM.BORDER,
            labelSize: isNarrow ? 16 : 19,
            labelFont: UI_FONT_KR,
            primary: true,
            onClick: () => this._showCharacterSelectModal((characterId) => startGame(false, characterId)),
        });
        nextActionY += startH;

        // ── Hall of Fame (secondary) ────────────
        const hofW = Math.min(uv(210), GAME_WIDTH - sidePad * 2);
        const hofH = uv(isShortLandscape ? 32 : 36);
        const hofY = nextActionY + uv(isShortLandscape ? 10 : (hasSave ? 16 : 18));
        this._makeButton(centerX - hofW / 2, hofY, hofW, hofH, {
            label: t('hallOfFame'),
            labelColor: SYSTEM.TEXT_GOLD,
            border: SYSTEM.BORDER_GOLD,
            labelSize: 12,
            labelFont: UI_FONT_MONO,
            onClick: () => this._showHallOfFame(isMobile),
        });

        // ── Footer ─────────────────────────────
        // Keep the mobile title screen clean; the fixed ArcherLab link remains available.
        if (!isShortLandscape && !isPortrait) {
            const footerY = GAME_HEIGHT - uv(18);
            const ctrl = `${t('controlsPC')}   ·   ${t('controlsPC2')}`;
            const ctrlText = this.add.text(sidePad, footerY, ctrl, {
                fontSize: fs(10),
                fontFamily: UI_FONT_MONO,
                color: SYSTEM.TEXT_MUTED,
                align: 'left',
            }).setOrigin(0, 1);
            this._fitText(ctrlText, GAME_WIDTH * 0.42, uv(18));

            const contactBtn = this.add.text(GAME_WIDTH - sidePad, footerY, `[ ${t('contact')} ]`, {
                fontSize: fs(11), fontFamily: UI_FONT_MONO, color: SYSTEM.TEXT_MUTED,
            }).setOrigin(1, 1).setInteractive({ useHandCursor: true });
            contactBtn.on('pointerover', () => contactBtn.setColor(SYSTEM.TEXT_CYAN));
            contactBtn.on('pointerout', () => contactBtn.setColor(SYSTEM.TEXT_MUTED));
            contactBtn.on('pointerdown', () => this._showContactModal());

            this.add.text(GAME_WIDTH - sidePad, footerY - uv(17), '© 2026 ArcherLab', {
                fontSize: fs(9), fontFamily: UI_FONT_MONO, color: '#3a4755',
            }).setOrigin(1, 1);
        }

        // ── Language selector (top-right) ──────
        this._createLanguageDropdown(isMobile);

        this.cameras.main.fadeIn(500, 0, 0, 0);

        this.events.once('shutdown', () => {
            this._dropdownElements.forEach(el => { if (el && el.active) el.destroy(); });
            this._dropdownElements = [];
            this._modalElements.forEach(el => { if (el && el.active) el.destroy(); });
            this._modalElements = [];
        });

        this.input.once('pointerdown', async () => {
            if (this._startingGame) return;
            if (!this.game._soundManager) {
                this.game._soundManager = new SoundManager();
                this.game._soundManager.init();
            }
            const sm = this.game._soundManager;
            await sm.resume(true);
            sm.warmup();
            sm.playIntroMusic();
        });
    }

    _createCleanMenu() { var __oc0, __oc1, __oc10;
        const alLink = document.getElementById('archerlab-link');
        if (alLink) alLink.style.display = '';
        const container = document.getElementById('game-container');
        const cssW = ((container === null || container === void 0 ? void 0 : container.clientWidth)) || window.innerWidth;
        const cssH = ((container === null || container === void 0 ? void 0 : container.clientHeight)) || window.innerHeight;
        const px = GAME_WIDTH / cssW;
        const hasSave = GameScene.hasSavedGame();
        const layout = getShadowMenuLayout(cssW, cssH, hasSave);
        const reduceMotion = (((__oc1 = (__oc0 = window.matchMedia) === null || __oc0 === void 0 ? void 0 : __oc0.call(window, '(prefers-reduced-motion: reduce)')) === null || __oc1 === void 0 ? void 0 : __oc1.matches)) === true;
        this._modalElements = [];
        this._dropdownElements = [];
        this._startingGame = false;
        this._characterSelectOpen = false;
        this._reduceMenuMotion = reduceMotion;
        this._menuKeyboardActions = [];
        this._portraitSwapListeners = [];
        this._idleWarmupStopped = false;
        this._idleWarmupActive = false;
        this._idleWarmupQueue = [];
        this._idleWarmupQueuedKeys = new Set();
        this._idleWarmupFallbacks.clear();
        this.selectedCharacterId = getStoredCharacterId();
        const backdropTargetX = layout.portrait ? 0.54 : (layout.heroX / Math.max(1, cssW));
        this._createMenuBackdrop({ isPortrait: layout.portrait, isShortLandscape: layout.short, backdropTargetX });

        const addText = (x, y, text, size, color, origin = 0, bold = false) => {
            const el = this.add.text(x * px, y * px, text, {
                fontFamily: UI_FONT_KR, fontSize: `${size * px}px`,
                fontStyle: bold ? 'bold' : 'normal', color, lineSpacing: 0,
                align: origin === .5 ? 'center' : 'left',
            }).setOrigin(origin, 0).setDepth(4).setResolution(getTextResolution());
            return el;
        };
        const openCharacters = () => this._showCharacterSelectModal(id => startGame(false, id));
        const cx = layout.portrait ? cssW / 2 : layout.x;
        const origin = layout.portrait ? .5 : 0;
        const titleText = LANG === 'ko' ? '그림자\n서바이벌' : LANG === 'ja' ? 'シャドウ\nサバイバル' : 'SHADOW\nSURVIVAL';
        const title = addText(cx, layout.top, titleText, layout.titleSize, '#f7f1ff', origin, true);
        title.setShadow(0, 4 * px, '#1a0f30', 6 * px, false, true);
        title.setStroke('#120a24', textStroke(layout.titleSize * px, 0.08, 2, 6));
        this._fitText(title, layout.contentW * px, layout.titleSize * 2.2 * px);

        const titleRuleY = title.y + title.displayHeight + 5 * px;
        const ruleW = Math.min(layout.contentW * 0.78, (layout.btnW || layout.contentW) * 0.88) * px;
        const ruleStartX = layout.portrait ? (cx * px - ruleW / 2) : (cx * px);
        const ruleG = this.add.graphics().setDepth(4);
        ruleG.lineStyle(Math.max(1, px), 0xe8c266, 0.78);
        ruleG.lineBetween(ruleStartX, titleRuleY, ruleStartX + ruleW, titleRuleY);
        ruleG.lineStyle(Math.max(1, px), 0x8a5cff, 0.45);
        ruleG.lineBetween(ruleStartX, titleRuleY + 3 * px, ruleStartX + ruleW * 0.65, titleRuleY + 3 * px);
        const diamondX = layout.portrait ? cx * px : ruleStartX + ruleW * 0.5;
        ruleG.fillStyle(0xe8c266, 0.95);
        ruleG.fillRect(diamondX - 3 * px, titleRuleY - 3 * px, 6 * px, 6 * px);

        const startGame = async (resume = false, characterIdOverride = null) => { var __oc2, __oc3, __oc4;
            if (this._startingGame) return;
            this._startingGame = true;
            const savedData = resume ? GameScene.getSavedGameData() : null;
            const characterId = resume
                ? ((((__oc2 = savedData && savedData.player) === null || __oc2 === void 0 ? void 0 : __oc2.characterId)) || characterIdOverride || this.selectedCharacterId)
                : setStoredCharacterId(characterIdOverride || this.selectedCharacterId);
            this.selectedCharacterId = characterId;
            if (!this.game._soundManager) {
                this.game._soundManager = new SoundManager();
                this.game._soundManager.init();
            }
            const sm = this.game._soundManager;
            if (sm.setActiveCharacter) sm.setActiveCharacter(characterId);
            sm.stopIntroMusic();
            await sm.resume(true);
            const assetsReady = await this._ensureGameplayAssetsLoaded(characterId, { resume, savedData });
            if (!assetsReady || !(((__oc4 = (__oc3 = this.sys) === null || __oc3 === void 0 ? void 0 : __oc3.isActive) === null || __oc4 === void 0 ? void 0 : __oc4.call(__oc3)))) { this._startingGame = false; return; }
            const duration = reduceMotion ? 0 : 140;
            if (duration) this.cameras.main.fadeOut(duration, 0, 0, 0);
            this.time.delayedCall(duration, () => this.scene.start('GameScene', { resume, characterId }));
        };
        this._createPremiumHero(layout, px, openCharacters);
        const btnW = layout.btnW || Math.min(layout.contentW, 360);
        const btnX = layout.portrait ? (cssW - btnW) / 2 : layout.x;
        let actionY = layout.actionsY;
        if (hasSave) {
            const summary = GameScene.getSavedSummary();
            const characterText = getCharacterText(getCharacter(((summary === null || summary === void 0 ? void 0 : summary.characterId))));
            const minutes = Math.floor((((summary === null || summary === void 0 ? void 0 : summary.timeSec)) || 0) / 60);
            const seconds = String((((summary === null || summary === void 0 ? void 0 : summary.timeSec)) || 0) % 60).padStart(2, '0');
            this._makePremiumAction(btnX, actionY, btnW, layout.buttonH, px, {
                label: t('continueGame'),
                meta: `${characterText.name} · LV.${((summary === null || summary === void 0 ? void 0 : summary.level)) || 1} · ${minutes}:${seconds}`,
                tone: 'gold',
                iconKey: 'icon_resume',
                titleFontSize: layout.btnTitleSize,
                metaFontSize: layout.btnMetaSize,
                onClick: () => startGame(true),
            });
            actionY += layout.buttonH + layout.gap;
        }
        this._makePremiumAction(btnX, actionY, btnW, layout.buttonH, px, {
            label: t('startGame'),
            primary: true,
            tone: 'primary',
            iconKey: 'icon_play',
            fontSize: layout.btnFontSize,
            onClick: openCharacters,
        });
        this._makePremiumAction(btnX, actionY + layout.buttonH + layout.gap, btnW, layout.buttonH, px, {
            label: t('hallOfFame'),
            tone: 'secondary',
            iconKey: 'icon_ranking',
            fontSize: layout.btnFontSize,
            onClick: () => this._showHallOfFame(layout.portrait),
        });
        this._createLanguageDropdown(layout.portrait);
        let focusIndex = hasSave ? 1 : 0;
        const onMenuKey = (event) => { var __oc5, __oc6, __oc7, __oc8, __oc9;
            if ((((__oc6 = (__oc5 = event.target) === null || __oc5 === void 0 ? void 0 : __oc5.closest) === null || __oc6 === void 0 ? void 0 : __oc6.call(__oc5, 'a, button, input, select, textarea, [contenteditable]')))) return;
            if (this._startingGame || this._characterSelectOpen || this._modalElements.some(el => el.active)) return;
            if (!['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) return;
            event.preventDefault();
            if (event.key === 'Enter') { (((__oc7 = this._menuKeyboardActions[focusIndex]) === null || __oc7 === void 0 ? void 0 : __oc7.emit('pointerdown'))); return; }
            (((__oc8 = this._menuKeyboardActions[focusIndex]) === null || __oc8 === void 0 ? void 0 : __oc8.emit('pointerout')));
            focusIndex = (focusIndex + (event.key === 'ArrowDown' ? 1 : -1) + this._menuKeyboardActions.length) % this._menuKeyboardActions.length;
            (((__oc9 = this._menuKeyboardActions[focusIndex]) === null || __oc9 === void 0 ? void 0 : __oc9.emit('pointerover')));
        };
        (((__oc10 = this.input.keyboard) === null || __oc10 === void 0 ? void 0 : __oc10.on('keydown', onMenuKey)));
        if (!reduceMotion) this.cameras.main.fadeIn(300, 0, 0, 0);
        this.events.once('shutdown', () => { var __oc11;
            this._stopIdleWarmupNow();
            this._clearPortraitSwapListeners();
            (((__oc11 = this.input.keyboard) === null || __oc11 === void 0 ? void 0 : __oc11.off('keydown', onMenuKey)));
            this._menuKeyboardActions = [];
            [...this._dropdownElements, ...this._modalElements].forEach(el => { if (((el === null || el === void 0 ? void 0 : el.active))) el.destroy(); });
            this._dropdownElements = [];
            this._modalElements = [];
        });
        this.input.once('pointerdown', async () => {
            if (this._startingGame) return;
            if (!this.game._soundManager) { this.game._soundManager = new SoundManager(); this.game._soundManager.init(); }
            const sm = this.game._soundManager;
            if (sm.setActiveCharacter) sm.setActiveCharacter(this.selectedCharacterId);
            await sm.resume(true);
            sm.warmup();
            sm.playIntroMusic();
        });
        this._scheduleIdleWarmup(180);
    }

    _makePremiumAction(x, y, w, h, px, { label, meta = '', primary = false, tone = '', iconKey = '', fontSize = 0, titleFontSize = 0, metaFontSize = 0, onClick }) {
        const bx = x * px;
        const by = y * px;
        const bw = w * px;
        const bh = h * px;
        const resolvedTone = primary ? 'primary' : (tone || 'secondary');
        const bg = UIAssets.createPanel(this, bx, by, bw, bh, {
            variant: 'button',
            tone: resolvedTone,
            primary,
            depth: 5,
        });

        const iconSize = Math.min(bh * 0.44, Math.max(20, h * 0.34) * px);
        const showIcon = iconKey && this.textures.exists(iconKey) && bw >= 150 * px;
        const icon = showIcon
            ? this.add.image(bx + Math.max(26 * px, bh * 0.56), by + bh / 2, iconKey)
                .setDisplaySize(iconSize, iconSize)
                .setAlpha(primary ? 0.96 : 0.88)
                .setDepth(6)
            : null;
        const textPadX = showIcon ? Math.round(Math.max(66, h * 1.15)) : Math.round(Math.max(36, h * 0.6));
        const titleColor = primary ? '#ffffff' : (resolvedTone === 'gold' ? '#ffe8ad' : '#ebe4f8');
        const titleCssSize = meta
            ? (titleFontSize || Math.max(14, Math.round(h * 0.27)))
            : (fontSize || Math.max(15, Math.round(h * 0.31)));
        const titleFontPx = titleCssSize * px;
        const textRes = getTextResolution();
        const title = this.add.text((x + w / 2) * px, (y + h * (meta ? .34 : .5)) * px, label, {
            fontFamily: UI_FONT_KR,
            fontSize: `${titleFontPx}px`,
            fontStyle: 'bold',
            color: titleColor,
            stroke: '#06040e',
            strokeThickness: textStroke(titleFontPx, 0.14, 1, 5),
        }).setOrigin(.5).setDepth(6).setResolution(textRes);
        const titleBaseScale = this._fitText(title, (w - textPadX) * px, h * (meta ? .44 : .68) * px);
        let sub = null;
        if (meta) {
            const metaCssSize = metaFontSize || Math.max(12, Math.round(h * 0.19));
            const metaFontPx = metaCssSize * px;
            sub = this.add.text((x + w / 2) * px, (y + h * .67) * px, meta, {
                fontFamily: UI_FONT_KR,
                fontSize: `${metaFontPx}px`,
                color: '#ffe5a3',
                stroke: '#06040e',
                strokeThickness: textStroke(metaFontPx, 0.12, 1, 4),
            }).setOrigin(.5).setDepth(6).setResolution(textRes);
            this._fitText(sub, (w - textPadX - 10) * px, h * .34 * px);
        }

        const setState = (state) => {
            bg.setUIState(state);
            const hover = state === 'hover';
            const pressed = state === 'pressed';
            if (pressed) {
                title.setScale(titleBaseScale * 0.985);
            } else if (hover) {
                title.setScale(titleBaseScale * 1.02);
                if (!primary && resolvedTone !== 'gold') title.setColor('#ffffff');
            } else {
                title.setScale(titleBaseScale);
                title.setColor(titleColor);
            }
            if (icon && icon.active) {
                icon.setAlpha(hover || primary ? 1 : 0.86);
            }
        };
        setState('normal');

        const hit = this.add.rectangle((x + w / 2) * px, (y + h / 2) * px, w * px, h * px, 0, 0)
            .setDepth(8).setInteractive({ useHandCursor: true });
        hit.on('pointerover', () => setState('hover'));
        hit.on('pointerout', () => setState('normal'));
        hit.on('pointerdown', () => {
            if (this._startingGame) return;
            setState('pressed');
            if (onClick) onClick();
        });
        hit.on('pointerup', () => setState('hover'));
        this._menuKeyboardActions.push(hit);
    }

    _createPremiumHero(layout, px, onHeroClick = null) {
        const character = getCharacter(this.selectedCharacterId);
        const characterText = getCharacterText(character);
        const key = this._getCharacterHeroTexture(character);
        if (!this.textures.exists(key)) return;
        const x = layout.heroX * px, y = layout.heroY * px, size = layout.heroSize * px;

        if (this.textures.exists('env_shadow_portal')) {
            this._heroPreviewAura = this.add.image(x, y, 'env_shadow_portal')
                .setDepth(1.5)
                .setAlpha(0.24)
                .setDisplaySize(size * 1.32, size * 1.32)
                .setBlendMode(Phaser.BlendModes.ADD);
            if (!this._reduceMenuMotion) {
                this.tweens.add({
                    targets: this._heroPreviewAura,
                    alpha: { from: 0.16, to: 0.3 },
                    duration: 2400,
                    yoyo: true,
                    repeat: -1,
                    ease: 'Sine.easeInOut',
                });
            }
        }

        const rings = this.add.graphics().setDepth(2);
        rings.fillStyle(0x070512, 0.78);
        rings.fillCircle(x, y, size * 0.49);

        this._heroPreviewSprite = this.add.image(x, y, key).setDepth(3).setDisplaySize(size, size);
        if (onHeroClick) {
            this._heroPreviewSprite.setInteractive({ useHandCursor: true });
            this._heroPreviewSprite.on('pointerdown', () => { if (!this._startingGame) onHeroClick(); });
        }
        this._applyHeroPreviewMask(this._heroPreviewSprite, x, y, size);
        this._heroPreviewMaxW = size;
        this._heroPreviewMaxH = size;

        if (this.textures.exists('ui_hero_ring')) {
            const ringTex = UIAssets.ensureTrimmedTexture(this, 'ui_hero_ring') || 'ui_hero_ring';
            this._heroPreviewRing = this.add.image(x, y, ringTex)
                .setDepth(3.6)
                .setDisplaySize(size * 1.15, size * 1.15);
            if (onHeroClick) {
                this._heroPreviewRing.setInteractive({ useHandCursor: true });
                this._heroPreviewRing.on('pointerdown', () => { if (!this._startingGame) onHeroClick(); });
            }
        } else {
            rings.lineStyle(Math.max(1, px), 0x9e88d6, 0.48);
            rings.strokeCircle(x, y, size * .515);
        }

        const plaqueW = Math.min(Math.max(size * 0.88, (layout.plaqueMinW || 176) * px), (layout.plaqueMaxW || 248) * px);
        const plaqueH = (layout.plaqueH || (layout.short ? 30 : 38)) * px;
        const captionY = y + size * .55 + 8 * px;
        UIAssets.createPanel(this, x - plaqueW / 2, captionY, plaqueW, plaqueH, {
            variant: 'hud',
            depth: 3.4,
        });
        const captionFontPx = (layout.captionFontSize || (layout.short ? 12 : 14)) * px;
        this._heroPreviewCaption = this.add.text(x, captionY + plaqueH / 2, characterText.name, {
            fontFamily: UI_FONT_KR,
            fontSize: `${captionFontPx}px`,
            fontStyle: 'bold',
            color: '#f7efd8',
            stroke: '#06040e',
            strokeThickness: textStroke(captionFontPx, 0.14, 1, 5),
        }).setOrigin(.5).setDepth(4).setResolution(getTextResolution());
        this._fitText(this._heroPreviewCaption, plaqueW - 22 * px, plaqueH - 8 * px);
        this._heroPreviewCaptionMeta = null;
    }

    _createCommercialMenu() {
        const alLink = document.getElementById('archerlab-link');
        if (alLink) alLink.style.display = '';

        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
            || ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
        const isPortrait = GAME_HEIGHT > GAME_WIDTH;
        const isShortLandscape = !isPortrait && GAME_HEIGHT <= 620;
        const isCompactMenu = isPortrait || GAME_WIDTH < 920 || isShortLandscape;

        this._modalElements = [];
        this._dropdownElements = [];
        this._startingGame = false;
        this._characterSelectOpen = false;
        this.selectedCharacterId = getStoredCharacterId();

        this._createMenuBackdrop({ isPortrait, isShortLandscape });

        const centerX = GAME_WIDTH / 2;
        const safePad = uv(isCompactMenu ? 18 : 34);
        const panelW = isCompactMenu
            ? Math.min(GAME_WIDTH - safePad * 2, uv(540))
            : Math.min(uv(500), GAME_WIDTH * 0.4);
        const panelH = isShortLandscape
            ? GAME_HEIGHT - uv(48)
            : (isPortrait ? Math.min(GAME_HEIGHT - uv(138), uv(640)) : Math.min(GAME_HEIGHT - uv(118), uv(650)));
        const panelX = isCompactMenu
            ? centerX - panelW / 2
            : Math.max(safePad, GAME_WIDTH * 0.065);
        const panelY = isShortLandscape
            ? uv(22)
            : (isPortrait ? uv(48) : (GAME_HEIGHT - panelH) / 2);

        this._addBitmapPanel(panelX, panelY, panelW, panelH, {
            key: 'ui_panel_cyan',
            alpha: isPortrait ? 0.88 : 0.82,
            depth: 2,
            tint: 0xb7ddff,
        });
        this.add.rectangle(panelX + panelW / 2, panelY + panelH / 2, panelW - uv(12), panelH - uv(12), 0x020713, 0.54)
            .setDepth(2.2);

        const topTag = this.add.text(panelX + uv(24), panelY + uv(18), '[ SYSTEM ONLINE ]', {
            fontSize: fs(isCompactMenu ? 9 : 10),
            fontFamily: UI_FONT_MONO,
            color: SYSTEM.TEXT_CYAN_DIM,
            letterSpacing: 0,
        }).setDepth(4);
        this._fitText(topTag, panelW - uv(48), uv(20));

        const titleY = panelY + uv(isShortLandscape ? 48 : 72);
        const titleText = this.add.text(panelX + uv(24), titleY, t('title'), {
            fontSize: fs(isShortLandscape ? 30 : (isPortrait ? 42 : 50)),
            fontFamily: UI_FONT_KR,
            fontStyle: 'bold',
            color: SYSTEM.TEXT_BRIGHT,
            stroke: '#02040a',
            strokeThickness: 5,
        }).setOrigin(0, 0.5).setDepth(4);
        this._fitText(titleText, panelW - uv(48), uv(isShortLandscape ? 48 : 66));

        const subText = this.add.text(panelX + uv(26), titleY + uv(isShortLandscape ? 31 : 44), t('subtitle'), {
            fontSize: fs(isShortLandscape ? 10 : 12),
            fontFamily: UI_FONT_MONO,
            color: SYSTEM.TEXT_CYAN,
            letterSpacing: 0,
        }).setDepth(4);
        this._fitText(subText, panelW - uv(52), uv(18));

        if (!isShortLandscape) {
            const notice = this.add.text(panelX + uv(26), titleY + uv(isPortrait ? 78 : 84), t('menuMsg3'), {
                fontSize: fs(isPortrait ? 12 : 13),
                fontFamily: UI_FONT_KR,
                color: SYSTEM.TEXT_CYAN_DIM,
            }).setDepth(4);
            this._fitText(notice, panelW - uv(52), uv(24));
        }

        const hasSave = GameScene.hasSavedGame();
        const primaryH = uv(isShortLandscape ? 42 : 54);
        const resumeH = uv(isShortLandscape ? 52 : 64);
        const secondaryH = uv(isShortLandscape ? 32 : 38);
        const gap = uv(isShortLandscape ? 8 : 11);
        const btnW = panelW - uv(isCompactMenu ? 46 : 56);
        const btnX = panelX + (panelW - btnW) / 2;
        const bottomGuard = isPortrait ? uv(44) : uv(26);
        const actionBottom = Math.min(panelY + panelH - uv(isShortLandscape ? 18 : 28), GAME_HEIGHT - bottomGuard);
        let actionY = actionBottom - primaryH - gap - secondaryH;
        if (hasSave) actionY -= resumeH + gap;

        const summaryH = uv(isShortLandscape ? 72 : (isPortrait ? 104 : 116));
        const summaryY = Math.min(
            panelY + uv(isShortLandscape ? 96 : (isPortrait ? 176 : 188)),
            actionY - summaryH - uv(isShortLandscape ? 10 : 16)
        );
        if (summaryY > panelY + uv(88)) {
            this._createSelectedHunterSummary(panelX + uv(22), summaryY, panelW - uv(44), summaryH, {
                isCompactMenu,
                isShortLandscape,
            });
        }

        const startGame = async (resume = false, characterIdOverride = null) => {
            if (this._startingGame) return;
            this._startingGame = true;
            const characterId = resume
                ? (characterIdOverride || this.selectedCharacterId)
                : setStoredCharacterId(characterIdOverride || this.selectedCharacterId);
            this.selectedCharacterId = characterId;
            if (!this.game._soundManager) {
                this.game._soundManager = new SoundManager();
                this.game._soundManager.init();
            }
            const sm = this.game._soundManager;
            sm.stopIntroMusic();
            await sm.resume(true);
            this.cameras.main.fadeOut(420, 0, 0, 0);
            this.time.delayedCall(420, () => this.scene.start('GameScene', { resume, characterId }));
        };

        if (hasSave) {
            const summary = GameScene.getSavedSummary();
            const savedText = getCharacterText(getCharacter(((summary === null || summary === void 0 ? void 0 : summary.characterId))));
            const min = Math.floor((((summary === null || summary === void 0 ? void 0 : summary.timeSec)) || 0) / 60).toString().padStart(2, '0');
            const sec = ((((summary === null || summary === void 0 ? void 0 : summary.timeSec)) || 0) % 60).toString().padStart(2, '0');
            this._makeMenuResumeButton(btnX, actionY, btnW, resumeH, {
                title: t('continueGame'),
                meta: `${savedText.name}  LV.${String(((summary === null || summary === void 0 ? void 0 : summary.level)) || 1).padStart(2, '0')}  |  ${min}:${sec}`.trim(),
                isNarrow: isCompactMenu,
                onClick: () => startGame(true),
            });
            actionY += resumeH + gap;
        }

        this._makeMenuButton(btnX, actionY, btnW, primaryH, {
            label: t('startGame'),
            labelColor: SYSTEM.TEXT_BRIGHT,
            border: SYSTEM.BORDER,
            labelSize: isShortLandscape ? 15 : 18,
            labelFont: UI_FONT_KR,
            primary: true,
            onClick: () => this._showCharacterSelectModal((characterId) => startGame(false, characterId)),
        });
        actionY += primaryH + gap;

        this._makeMenuButton(btnX, actionY, btnW, secondaryH, {
            label: t('hallOfFame'),
            labelColor: SYSTEM.TEXT_GOLD,
            border: SYSTEM.BORDER_GOLD,
            labelSize: isShortLandscape ? 10 : 12,
            labelFont: UI_FONT_MONO,
            onClick: () => this._showHallOfFame(isMobile),
        });

        if (!isCompactMenu) {
            const controls = `${t('controlsPC')}  |  ${t('controlsPC2')}`;
            const controlsText = this.add.text(panelX + uv(24), panelY + panelH - uv(14), controls, {
                fontSize: fs(9),
                fontFamily: UI_FONT_MONO,
                color: SYSTEM.TEXT_MUTED,
            }).setOrigin(0, 1).setDepth(4);
            this._fitText(controlsText, panelW - uv(48), uv(16));
        }

        if (!isCompactMenu) {
            this._createHeroFocus(centerX, (pct) => GAME_HEIGHT * pct, { isPortrait, isShortLandscape });
        } else if (isPortrait) {
            this._createMobileHeroPortrait(panelX + panelW / 2, summaryY + uv(150), { isShortLandscape });
        } else if (isShortLandscape) {
            this._createMobileHeroPortrait(panelX + panelW / 2, Math.max(panelY + uv(112), summaryY - uv(58)), { isShortLandscape });
        }

        if (!isPortrait && !isShortLandscape) {
            const contactBtn = this.add.text(GAME_WIDTH - safePad, GAME_HEIGHT - uv(22), `[ ${t('contact')} ]`, {
                fontSize: fs(10),
                fontFamily: UI_FONT_MONO,
                color: SYSTEM.TEXT_MUTED,
            }).setOrigin(1, 1).setDepth(8).setInteractive({ useHandCursor: true });
            contactBtn.on('pointerover', () => contactBtn.setColor(SYSTEM.TEXT_CYAN));
            contactBtn.on('pointerout', () => contactBtn.setColor(SYSTEM.TEXT_MUTED));
            contactBtn.on('pointerdown', () => this._showContactModal());
        }

        this._createLanguageDropdown(isMobile);
        this.cameras.main.fadeIn(420, 0, 0, 0);

        this.events.once('shutdown', () => {
            this._dropdownElements.forEach(el => { if (el && el.active) el.destroy(); });
            this._dropdownElements = [];
            this._modalElements.forEach(el => { if (el && el.active) el.destroy(); });
            this._modalElements = [];
        });

        this.input.once('pointerdown', async () => {
            if (this._startingGame) return;
            if (!this.game._soundManager) {
                this.game._soundManager = new SoundManager();
                this.game._soundManager.init();
            }
            const sm = this.game._soundManager;
            await sm.resume(true);
            sm.warmup();
            sm.playIntroMusic();
        });
    }

    _addBitmapPanel(x, y, w, h, { key = 'ui_panel_cyan', alpha = 1, depth = 0, tint = null } = {}) {
        if (this.textures.exists(key)) {
            const panel = this.add.image(x, y, key)
                .setOrigin(0, 0)
                .setAlpha(alpha)
                .setDepth(depth);
            if (key === 'ui_modal_master') {
                // The generated master has a generous transparent bleed. Expand it so the
                // actual gothic frame, rather than the source canvas, hugs the modal bounds.
                panel
                    .setPosition(x - w * 0.209, y - h * 0.232)
                    .setDisplaySize(w * 1.414, h * 1.49);
            } else {
                panel.setDisplaySize(w, h);
            }
            if (tint !== null) panel.setTint(tint);
            return panel;
        }
        return this.add.rectangle(x + w / 2, y + h / 2, w, h, SYSTEM.BG_PANEL, alpha)
            .setDepth(depth);
    }

    _addMenuIcon(key, x, y, size, depth, alpha = 1) {
        if (!this.textures.exists(key)) return null;
        return this.add.image(x, y, key)
            .setOrigin(0.5)
            .setDisplaySize(size, size)
            .setAlpha(alpha)
            .setDepth(depth);
    }

    _getCharacterPortraitTexture(character) {
        const menuKey = `char_${character.assetKey}_menu_portrait`;
        const portraitKey = `char_${character.assetKey}_portrait`;
        if (this.textures.exists(menuKey)) return menuKey;
        if (this.textures.exists(portraitKey)) return portraitKey;
        if (this.textures.exists('player_idle_0')) return 'player_idle_0';
        return this.textures.exists('icon_loading_core') ? 'icon_loading_core' : null;
    }

    _isMobileDevice() {
        return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
            || ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    }

    _supportsWebP() {
        if (this._webpSupported !== null) return this._webpSupported;
        try {
            const canvas = document.createElement('canvas');
            canvas.width = 1;
            canvas.height = 1;
            this._webpSupported = canvas.toDataURL('image/webp').startsWith('data:image/webp');
        } catch (e) {
            this._webpSupported = false;
        }
        return this._webpSupported;
    }

    _clearPortraitSwapListeners() {
        if (!this._portraitSwapListeners || this._portraitSwapListeners.length === 0) return;
        for (let i = 0; i < this._portraitSwapListeners.length; i++) {
            const item = this._portraitSwapListeners[i];
            if (this.load && item && item.event && item.fn) {
                this.load.off(item.event, item.fn);
            }
        }
        this._portraitSwapListeners = [];
    }

    // Phaser's loader reset on restart does not abort in-flight requests, so a
    // restart during an idle warmup batch would request the same keys again and
    // add each texture twice. Let the current batch finish first.
    _restartMenuScene() {
        if (this._idleWarmupActive && this.load && this.load.isLoading()) {
            if (this._restartAfterWarmup) return;
            this._restartAfterWarmup = true;
            this._idleWarmupStopped = true;
            this.load.once('complete', () => {
                this._restartAfterWarmup = false;
                if (this._startingGame || !this.sys || !this.sys.isActive()) return;
                this.scene.restart();
            });
            return;
        }
        this.scene.restart();
    }

    _enqueueIdleAssets(assets, prepend = false) {
        const additions = [];
        for (let i = 0; i < assets.length; i++) {
            const asset = assets[i];
            if (!asset || !asset.key || this.textures.exists(asset.key)) continue;
            if (this._idleWarmupQueuedKeys.has(asset.key)) continue;
            this._idleWarmupQueuedKeys.add(asset.key);
            additions.push(asset);
        }
        if (additions.length === 0) return;
        if (prepend) {
            this._idleWarmupQueue = [...additions, ...this._idleWarmupQueue];
        } else {
            this._idleWarmupQueue.push(...additions);
        }
    }

    _scheduleIdleWarmup(delayMs = 180) {
        if (this._idleWarmupTimer) {
            this._idleWarmupTimer.remove(false);
            this._idleWarmupTimer = null;
        }
        this._idleWarmupTimer = this.time.delayedCall(delayMs, () => {
            this._idleWarmupTimer = null;
            if (this._idleWarmupStopped || this._startingGame || !this.sys || !this.sys.isActive()) return;
            const useAtlases = this._supportsWebP();
            this._enqueueIdleAssets([
                ...getMenuDeferredAssetList(this.selectedCharacterId),
                ...getSharedGameplayCoreAssetList({ includeFloor: !this._isMobileDevice(), useAtlases }),
                ...getCharacterStarterAssetList(this.selectedCharacterId, { useAtlases }),
            ]);
            this._pumpIdleWarmupBatch();
        });
    }

    _prioritizePortraitWarmup(characters) {
        if (this._idleWarmupStopped || this._startingGame) return;
        const missing = [];
        for (let i = 0; i < characters.length; i++) {
            const ch = characters[i];
            const key = `char_${ch.assetKey}_menu_portrait`;
            if (this.textures.exists(key)) continue;
            this._idleWarmupQueuedKeys.delete(key);
            missing.push(getCharacterMenuPortraitAsset(ch.id));
        }
        if (missing.length === 0) return;
        this._idleWarmupQueue = this._idleWarmupQueue.filter(a => !missing.some(m => m.key === a.key));
        this._enqueueIdleAssets(missing, true);
        if (!this._idleWarmupActive && !this.load.isLoading()) {
            this._pumpIdleWarmupBatch();
        }
    }

    _stopIdleWarmupNow() {
        this._idleWarmupStopped = true;
        if (this._idleWarmupTimer) {
            this._idleWarmupTimer.remove(false);
            this._idleWarmupTimer = null;
        }
        this._idleWarmupQueue = [];
        if (this._idleWarmupListeners && this._idleWarmupListeners.cleanup) {
            this._idleWarmupListeners.cleanup();
        }
        this._idleWarmupFallbacks.clear();
    }

    _stopIdleWarmupAndWait() {
        this._idleWarmupStopped = true;
        if (this._idleWarmupTimer) {
            this._idleWarmupTimer.remove(false);
            this._idleWarmupTimer = null;
        }
        this._idleWarmupQueue = [];
        if (!this.load || !this.load.isLoading()) {
            if (this._idleWarmupListeners && this._idleWarmupListeners.cleanup) {
                this._idleWarmupListeners.cleanup();
            }
            return Promise.resolve();
        }
        // 진행 중인 6개 이하 소형 배치만 안전하게 완료 대기 후 본 로더로 전환
        return new Promise((resolve) => {
            const done = () => {
                if (this._idleWarmupListeners && this._idleWarmupListeners.cleanup) {
                    this._idleWarmupListeners.cleanup();
                }
                resolve();
            };
            this.load.once('complete', done);
        });
    }

    _pumpIdleWarmupBatch() {
        if (this._idleWarmupStopped || this._startingGame || this._idleWarmupActive) return;
        if (!this.sys || !this.sys.isActive() || !this.load) return;
        if (this.load.isLoading()) return;

        const batch = [];
        while (batch.length < 6 && this._idleWarmupQueue.length > 0) {
            const asset = this._idleWarmupQueue.shift();
            if (!asset || this.textures.exists(asset.key)) continue;
            if (this._queueRuntimeAsset(asset, this._idleWarmupFallbacks)) {
                batch.push(asset);
            }
        }
        if (batch.length === 0) {
            if (this._idleWarmupQueue.length > 0) this._pumpIdleWarmupBatch();
            return;
        }

        this._idleWarmupActive = true;
        const onError = (file) => {
            const fallback = this._idleWarmupFallbacks.get(file.key);
            if (fallback) {
                this._idleWarmupFallbacks.delete(file.key);
                this.load.image(file.key, fallback);
            }
        };
        const cleanup = () => {
            this._idleWarmupActive = false;
            if (this.load) {
                this.load.off('loaderror', onError);
                this.load.off('complete', onComplete);
            }
            this._idleWarmupListeners = null;
        };
        const onComplete = () => {
            cleanup();
            if (this._idleWarmupStopped || this._startingGame || !this.sys || !this.sys.isActive()) return;
            if (this._idleWarmupQueue.length > 0) {
                this._idleWarmupTimer = this.time.delayedCall(40, () => {
                    this._idleWarmupTimer = null;
                    this._pumpIdleWarmupBatch();
                });
            }
        };
        this._idleWarmupListeners = { cleanup };
        this.load.on('loaderror', onError);
        this.load.once('complete', onComplete);
        this.load.start();
    }

    _queueRuntimeAsset(asset, fallbackMap = null) {
        if (!asset || !asset.key || this.textures.exists(asset.key)) return false;
        if (asset.type === 'atlas' && asset.atlasURL) {
            const sepImg = asset.path.includes('?') ? '&' : '?';
            const sepJson = asset.atlasURL.includes('?') ? '&' : '?';
            const imgPath = asset.cacheVersion ? `${asset.path}${sepImg}v=${encodeURIComponent(asset.cacheVersion)}` : asset.path;
            const jsonPath = asset.cacheVersion ? `${asset.atlasURL}${sepJson}v=${encodeURIComponent(asset.cacheVersion)}` : asset.atlasURL;
            this.load.atlas(asset.key, imgPath, jsonPath);
            return true;
        }
        return this._queueRuntimeImage(asset.key, asset.path, fallbackMap, asset);
    }

    _queueRuntimeImage(key, pngPath, fallbackMap = null, options = {}) {
        if (this.textures.exists(key)) return false;
        const useWebP = !options.preferPng && this._supportsWebP() && pngPath.endsWith('.png');
        const rawPath = useWebP ? pngPath.replace(/\.png$/i, '.webp') : pngPath;
        const versionSuffix = options.cacheVersion
            ? `${rawPath.includes('?') ? '&' : '?'}v=${encodeURIComponent(options.cacheVersion)}`
            : '';
        const path = `${rawPath}${versionSuffix}`;
        if (useWebP && fallbackMap) {
            const fallbackSuffix = options.cacheVersion
                ? `${pngPath.includes('?') ? '&' : '?'}v=${encodeURIComponent(options.cacheVersion)}`
                : '';
            fallbackMap.set(key, `${pngPath}${fallbackSuffix}`);
        }
        this.load.image(key, path);
        return true;
    }

    async _ensureGameplayAssetsLoaded(characterId, options = {}) {
        await this._stopIdleWarmupAndWait();
        if (!this.sys || !this.sys.isActive()) return false;

        const isMobile = this._isMobileDevice();
        const useAtlases = this._supportsWebP();
        const savedData = options && options.savedData ? options.savedData : null;
        const fallbackMap = new Map();
        const pendingKeys = new Set();
        const queued = getGameplayCoreAssetList(characterId, { includeFloor: !isMobile, useAtlases, savedData })
            .filter((asset) => {
                if (this.textures.exists(asset.key) || pendingKeys.has(asset.key)) return false;
                pendingKeys.add(asset.key);
                return this._queueRuntimeAsset(asset, fallbackMap);
            });

        if (queued.length === 0) {
            SpriteFactory.createGameplayCoreTextures(this, { characterId, isMobile, savedData });
            return true;
        }

        return new Promise((resolve) => {
            const cx = GAME_WIDTH / 2;
            const cy = GAME_HEIGHT / 2;
            const panelW = Math.min(uv(500), GAME_WIDTH - uv(44));
            const panelH = Math.min(uv(220), GAME_HEIGHT - uv(54));
            const panelX = cx - panelW / 2;
            const panelY = cy - panelH / 2;
            const dim = this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, 0x02040a, 0.84)
                .setDepth(218)
                .setInteractive();
            const panel = UIAssets.createPanel(this, panelX, panelY, panelW, panelH, { variant: 'modal', depth: 219 });
            const innerShade = this.add.rectangle(cx, cy + uv(4), panelW - uv(104), panelH - uv(74), 0x05030d, 0.56)
                .setDepth(219.2);
            const loadingIcon = this._addMenuIcon('icon_loading_core', cx, cy - uv(58), uv(46), 220, 0.98);
            if (loadingIcon) {
                loadingIcon.setTint(0xc8a4ff);
                loadingIcon.setBlendMode(Phaser.BlendModes.ADD);
                this.tweens.add({
                    targets: loadingIcon,
                    angle: 360,
                    duration: 2800,
                    repeat: -1,
                    ease: 'Linear',
                });
            }
            const loading = this.add.text(cx, cy - uv(20), t('loading'), {
                fontSize: fs(17),
                fontFamily: UI_FONT_KR,
                fontStyle: 'bold',
                color: '#f5efff',
                stroke: '#02040a',
                strokeThickness: 4,
            }).setOrigin(0.5).setDepth(220);
            const barW = Math.max(uv(160), panelW - uv(176));
            const barH = Math.max(uv(12), 12);
            const barY = cy + uv(39);
            const barBg = this.add.rectangle(cx - barW / 2, barY, barW, barH, 0x080514, 0.98)
                .setOrigin(0, 0.5)
                .setStrokeStyle(1, 0x4d3a7a, 0.72)
                .setDepth(220);
            const barFill = this.add.rectangle(cx - barW / 2, barY, 2, Math.max(4, barH - 4), 0x9b6eff, 1)
                .setOrigin(0, 0.5)
                .setDepth(221);
            const barFrame = this.textures.exists('ui_hud_bar_frame')
                ? UIAssets.createPanel(this, cx - barW / 2 - uv(12), barY - (barH + uv(12)) / 2, barW + uv(24), barH + uv(12), {
                    variant: 'bar',
                    depth: 221.5,
                })
                : null;
            const progress = this.add.text(cx, cy + uv(64), '000 %  ·  00 / 00', {
                fontSize: fs(10),
                fontFamily: UI_FONT_MONO,
                color: '#e8c266',
                stroke: '#02040a',
                strokeThickness: 2,
            }).setOrigin(0.5).setDepth(220);

            this._fitText(loading, panelW - uv(120), uv(30));

            const onProgress = (value) => {
                const ratio = Phaser.Math.Clamp(value, 0, 1);
                const percent = Math.floor(ratio * 100);
                const loaded = Math.min(queued.length, Math.round(ratio * queued.length));
                barFill.setDisplaySize(Math.max(2, barW * ratio), Math.max(4, barH - 4));
                progress.setText(
                    `${String(percent).padStart(3, '0')} %  ·  ${String(loaded).padStart(2, '0')} / ${String(queued.length).padStart(2, '0')}`
                );
            };
            const onError = (file) => {
                const fallback = fallbackMap.get(file.key);
                if (fallback) {
                    fallbackMap.delete(file.key);
                    console.warn('WebP asset not loaded; falling back to PNG:', file.key);
                    this.load.image(file.key, fallback);
                    return;
                }
                console.warn('Gameplay asset not loaded:', file.key);
            };

            let settled = false;
            let onComplete = null;
            let onShutdown = null;
            const destroyLoadingUi = () => {
                this.load.off('progress', onProgress);
                this.load.off('loaderror', onError);
                if (onComplete) this.load.off('complete', onComplete);
                if (onShutdown) this.events.off('shutdown', onShutdown);
                if (((loadingIcon === null || loadingIcon === void 0 ? void 0 : loadingIcon.active))) this.tweens.killTweensOf(loadingIcon);
                if (dim.active) dim.destroy();
                if (((panel === null || panel === void 0 ? void 0 : panel.active))) panel.destroy();
                if (innerShade.active) innerShade.destroy();
                if (((loadingIcon === null || loadingIcon === void 0 ? void 0 : loadingIcon.active))) loadingIcon.destroy();
                if (loading.active) loading.destroy();
                if (barBg.active) barBg.destroy();
                if (barFill.active) barFill.destroy();
                if (((barFrame === null || barFrame === void 0 ? void 0 : barFrame.active))) barFrame.destroy();
                if (progress.active) progress.destroy();
            };
            const finish = (assetsReady) => {
                if (settled) return;
                settled = true;
                resolve(assetsReady);
            };

            onComplete = () => {
                destroyLoadingUi();
                SpriteFactory.createGameplayCoreTextures(this, { characterId, isMobile, savedData });
                finish(true);
            };
            onShutdown = () => {
                destroyLoadingUi();
                finish(false);
            };

            this.load.once('complete', onComplete);
            this.events.once('shutdown', onShutdown);
            this.load.on('progress', onProgress);
            this.load.on('loaderror', onError);
            this.load.start();
        });
    }

    _createSelectedHunterSummary(x, y, w, h, { isCompactMenu = false, isShortLandscape = false } = {}) {
        const character = getCharacter(this.selectedCharacterId);
        const characterText = getCharacterText(character);
        const labels = getCharacterMenuLabels();
        this._addBitmapPanel(x, y, w, h, {
            key: this.textures.exists('hunter_card_selected') ? 'hunter_card_selected' : 'ui_card_cyan',
            alpha: 0.9,
            depth: 4,
            tint: null,
        });

        const portraitSize = Math.min(uv(isShortLandscape ? 42 : 58), h * 0.58);
        const portraitX = x + uv(isCompactMenu ? 44 : 54);
        const portraitY = y + h / 2;
        const portraitKey = this._getCharacterPortraitTexture(character);
        if (this.textures.exists(portraitKey)) {
            const portrait = this.add.image(portraitX, portraitY, portraitKey)
                .setDepth(6)
                .setOrigin(0.5);
            this._fitImageDisplay(portrait, portraitKey, portraitSize, portraitSize);
        }

        const textX = x + uv(isCompactMenu ? 86 : 108);
        const textW = x + w - uv(34) - textX;
        if (!isCompactMenu) {
            const tag = this.add.text(textX, y + uv(isShortLandscape ? 11 : 16), labels.selectedHunter, {
                fontSize: fs(8),
                fontFamily: UI_FONT_MONO,
                color: SYSTEM.TEXT_CYAN_DIM,
                letterSpacing: 0,
            }).setDepth(6);
            this._fitText(tag, textW, uv(16));
        }

        const name = this.add.text(textX, y + h * (isCompactMenu ? 0.4 : 0.5), characterText.name, {
            fontSize: fs(isShortLandscape ? 12 : 16),
            fontFamily: UI_FONT_KR,
            fontStyle: 'bold',
            color: SYSTEM.TEXT_BRIGHT,
        }).setOrigin(0, 0.5).setDepth(6);
        this._fitText(name, textW, h * 0.36);

        const meta = this.add.text(textX, y + h * (isCompactMenu ? 0.68 : 0.76), `${characterText.archetype}  |  ${labels.hp} ${character.stats.hp}  ${labels.attack} ${character.stats.attack}`, {
            fontSize: fs(isShortLandscape ? 8 : 10),
            fontFamily: UI_FONT_KR,
            color: character.accentText,
        }).setOrigin(0, 0.5).setDepth(6);
        this._fitText(meta, textW, h * 0.3);
    }

    _makeMenuResumeButton(x, y, w, h, { title, meta, isNarrow = false, onClick }) { var __oc12;
        const normalKey = this.textures.exists('start_button_primary')
            ? 'start_button_primary'
            : (this.textures.exists('start_button_primary_wide') ? 'start_button_primary_wide' : 'ui_panel_gold');
        const hoverKey = this.textures.exists('start_button_primary_hover')
            ? 'start_button_primary_hover'
            : (this.textures.exists('start_button_primary_wide_hover') ? 'start_button_primary_wide_hover' : normalKey);
        const glow = this._addBitmapPanel(x - uv(4), y - uv(4), w + uv(8), h + uv(8), {
            key: normalKey,
            alpha: 0.12,
            depth: 4.5,
            tint: 0x7be5ff,
        });
        (((__oc12 = glow.setBlendMode) === null || __oc12 === void 0 ? void 0 : __oc12.call(glow, Phaser.BlendModes.ADD)));
        const bg = this._addBitmapPanel(x, y, w, h, {
            key: normalKey,
            alpha: 0.98,
            depth: 5,
            tint: null,
        });
        const hit = this.add.rectangle(x + w / 2, y + h / 2, w, h, 0x000000, 0)
            .setDepth(8)
            .setInteractive({ useHandCursor: true });
        const icon = this._addMenuIcon(
            'icon_resume',
            x + Math.min(uv(48), w * 0.16),
            y + h / 2,
            Math.min(uv(30), h * 0.34),
            7,
            0.88
        );
        const titleText = this.add.text(x + w / 2, y + h * 0.43, title, {
            fontSize: fs(isNarrow ? 17 : 19),
            fontFamily: UI_FONT_KR,
            fontStyle: 'bold',
            color: SYSTEM.TEXT_BRIGHT,
            stroke: '#02040a',
            strokeThickness: 3,
        }).setOrigin(0.5).setDepth(7);
        const metaText = this.add.text(x + w / 2, y + h * 0.68, meta, {
            fontSize: fs(isNarrow ? 10 : 11),
            fontFamily: UI_FONT_MONO,
            color: SYSTEM.TEXT_CYAN,
            stroke: '#02040a',
            strokeThickness: 2,
        }).setOrigin(0.5).setDepth(7);
        const titleScale = this._fitText(titleText, w - uv(86), h * 0.36);
        const metaScale = this._fitText(metaText, w - uv(104), h * 0.22);

        hit.on('pointerover', () => { var __oc13;
            if (this.textures.exists(hoverKey)) bg.setTexture(hoverKey).setDisplaySize(w, h);
            bg.setAlpha(1);
            if (((icon === null || icon === void 0 ? void 0 : icon.active))) icon.setAlpha(1);
            titleText.setScale(titleScale * 1.02);
            metaText.setScale(metaScale * 1.02);
            (((__oc13 = glow.setAlpha) === null || __oc13 === void 0 ? void 0 : __oc13.call(glow, 0.22)));
        });
        hit.on('pointerout', () => { var __oc14;
            bg.setTexture(normalKey).setDisplaySize(w, h);
            bg.setAlpha(0.98);
            if (((icon === null || icon === void 0 ? void 0 : icon.active))) icon.setAlpha(0.88);
            titleText.setScale(titleScale);
            metaText.setScale(metaScale);
            (((__oc14 = glow.setAlpha) === null || __oc14 === void 0 ? void 0 : __oc14.call(glow, 0.12)));
        });
        hit.on('pointerdown', () => onClick && onClick());
    }

    _makeMenuButton(x, y, w, h, { label, labelColor, labelSize = 16, labelFont = UI_FONT_KR, primary = false, onClick }) { var __oc15;
        const preferredNormal = primary ? 'start_button_primary' : 'start_button_secondary';
        const preferredHover = primary ? 'start_button_primary_hover' : 'start_button_secondary_hover';
        const normalKey = this.textures.exists(preferredNormal)
            ? preferredNormal
            : (this.textures.exists(primary ? 'start_button_primary_wide' : 'start_button_secondary_wide')
                ? (primary ? 'start_button_primary_wide' : 'start_button_secondary_wide')
                : (primary ? 'ui_button_cyan' : 'ui_panel_gold'));
        const hoverKey = this.textures.exists(preferredHover)
            ? preferredHover
            : (this.textures.exists(primary ? 'start_button_primary_wide_hover' : 'start_button_secondary_wide_hover')
                ? (primary ? 'start_button_primary_wide_hover' : 'start_button_secondary_wide_hover')
                : (this.textures.exists('ui_button_hover') ? 'ui_button_hover' : normalKey));
        const glow = primary
            ? this._addBitmapPanel(x - uv(5), y - uv(5), w + uv(10), h + uv(10), {
                key: normalKey,
                alpha: 0.16,
                depth: 4.5,
                tint: 0x8cecff,
            })
            : null;
        (((__oc15 = glow === null || glow === void 0 ? void 0 : glow.setBlendMode) === null || __oc15 === void 0 ? void 0 : __oc15.call(glow, Phaser.BlendModes.ADD)));
        const bg = this._addBitmapPanel(x, y, w, h, {
            key: normalKey,
            alpha: primary ? 0.99 : 0.94,
            depth: 5,
            tint: null,
        });
        const hit = this.add.rectangle(x + w / 2, y + h / 2, w, h, 0x000000, 0)
            .setDepth(8)
            .setInteractive({ useHandCursor: true });
        const icon = this._addMenuIcon(
            primary ? 'icon_play' : 'icon_ranking',
            x + Math.min(uv(48), w * 0.16),
            y + h / 2,
            Math.min(uv(primary ? 31 : 27), h * (primary ? 0.34 : 0.32)),
            7,
            primary ? 0.96 : 0.82
        );
        const txt = this.add.text(x + w / 2, y + h / 2, label, {
            fontSize: fs(labelSize),
            fontFamily: labelFont,
            fontStyle: 'bold',
            color: labelColor,
            stroke: '#02040a',
            strokeThickness: primary ? 4 : 3,
        }).setOrigin(0.5).setDepth(7);
        const baseScale = this._fitText(txt, w - uv(primary ? 128 : 98), h * (primary ? 0.38 : 0.34));

        hit.on('pointerover', () => { var __oc16;
            if (this.textures.exists(hoverKey)) bg.setTexture(hoverKey).setDisplaySize(w, h);
            bg.setAlpha(1);
            if (((icon === null || icon === void 0 ? void 0 : icon.active))) icon.setAlpha(1);
            txt.setScale(baseScale * 1.02);
            (((__oc16 = glow === null || glow === void 0 ? void 0 : glow.setAlpha) === null || __oc16 === void 0 ? void 0 : __oc16.call(glow, 0.28)));
        });
        hit.on('pointerout', () => { var __oc17;
            bg.setTexture(normalKey).setDisplaySize(w, h);
            bg.setAlpha(primary ? 0.99 : 0.94);
            if (((icon === null || icon === void 0 ? void 0 : icon.active))) icon.setAlpha(primary ? 0.96 : 0.82);
            txt.setScale(baseScale);
            (((__oc17 = glow === null || glow === void 0 ? void 0 : glow.setAlpha) === null || __oc17 === void 0 ? void 0 : __oc17.call(glow, 0.16)));
        });
        hit.on('pointerdown', () => onClick && onClick());
    }

    _createMobileHeroPortrait(x, y, { isShortLandscape = false } = {}) {
        const character = getCharacter(this.selectedCharacterId);
        const characterText = getCharacterText(character);
        const heroKey = this._getCharacterHeroTexture(character);
        if (!this.textures.exists(heroKey)) return;

        const size = uv(isShortLandscape ? 118 : 188);
        const backplate = this.add.graphics().setDepth(2);
        backplate.fillStyle(0x02040a, 0.54);
        backplate.fillCircle(x, y, size * 0.53);
        backplate.lineStyle(2, character.accent, 0.54);
        backplate.strokeCircle(x, y, size * 0.51);
        backplate.lineStyle(1, SYSTEM.BORDER_GOLD, 0.28);
        backplate.strokeCircle(x, y, size * 0.56);
        this._heroPreviewBackplate = backplate;

        let glow = null;
        if (this.textures.exists('env_shadow_portal')) {
            glow = this.add.image(x, y, 'env_shadow_portal')
                .setDepth(1)
                .setAlpha(isShortLandscape ? 0.22 : 0.28)
                .setDisplaySize(size * 1.55, size * 1.55)
                .setBlendMode(Phaser.BlendModes.ADD);
            this._heroPreviewAura = glow;
        }

        this._heroPreviewSprite = this.add.image(x, y, heroKey)
            .setDepth(3)
            .setAlpha(isShortLandscape ? 0.94 : 0.98);
        this._fitImageDisplay(this._heroPreviewSprite, heroKey, size, size);
        this._applyHeroPreviewMask(this._heroPreviewSprite, x, y, Math.min(this._heroPreviewSprite.displayWidth, this._heroPreviewSprite.displayHeight));
        this._heroPreviewMaxW = size;
        this._heroPreviewMaxH = size;

        const captionW = Math.min(uv(isShortLandscape ? 238 : 286), GAME_WIDTH - uv(36));
        const captionH = uv(isShortLandscape ? 42 : 52);
        const captionX = x - captionW / 2;
        const captionY = y + size * 0.58;
        const captionPanel = this.add.graphics().setDepth(3.4);
        drawSystemPanel(captionPanel, captionX, captionY, captionW, captionH, {
            cut: uv(7),
            fill: SYSTEM.BG_PANEL,
            fillAlpha: 0.9,
            border: character.accent,
            borderAlpha: 0.64,
            borderWidth: 1,
        });
        const caption = this.add.text(x, captionY + captionH * 0.38, characterText.name, {
            fontSize: fs(isShortLandscape ? 12 : 15),
            fontFamily: UI_FONT_KR,
            fontStyle: 'bold',
            color: SYSTEM.TEXT_BRIGHT,
            stroke: '#02040a',
            strokeThickness: 3,
        }).setOrigin(0.5).setDepth(4);
        const captionMeta = this.add.text(x, captionY + captionH * 0.72, characterText.archetype, {
            fontSize: fs(isShortLandscape ? 8 : 9),
            fontFamily: UI_FONT_KR,
            color: character.accentText || SYSTEM.TEXT_CYAN,
            stroke: '#02040a',
            strokeThickness: 2,
        }).setOrigin(0.5).setDepth(4);
        this._fitText(caption, captionW - uv(30), captionH * 0.42);
        this._fitText(captionMeta, captionW - uv(34), captionH * 0.26);
        this._heroPreviewCaption = caption;
        this._heroPreviewCaptionMeta = captionMeta;
        return {
            top: y - size * 0.56,
            heroBottom: y + size * 0.56,
            captionBottom: captionY + captionH,
            hideCaption: () => {
                captionPanel.setVisible(false);
                caption.setVisible(false);
                captionMeta.setVisible(false);
            },
            hideHero: () => {
                [backplate, glow, this._heroPreviewSprite, captionPanel, caption, captionMeta]
                    .filter(Boolean)
                    .forEach(el => el.setVisible(false));
            },
        };
    }

    _applyHeroPreviewMask(image, x, y, diameter) {
        if (!image || diameter <= 0) return;
        const sourceKey = image.texture.key;
        const key = `menu_circle_${sourceKey}`;
        if (!this.textures.exists(key)) {
            const source = image.texture.getSourceImage();
            const side = Math.min(768, source.width, source.height);
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = side;
            const ctx = canvas.getContext('2d');
            ctx.beginPath();
            ctx.arc(side / 2, side / 2, side * .485, 0, Math.PI * 2);
            ctx.clip();
            const crop = Math.min(source.width, source.height);
            ctx.drawImage(source, (source.width - crop) / 2, (source.height - crop) / 2, crop, crop, 0, 0, side, side);
            this.textures.addCanvas(key, canvas);
        }
        image.setTexture(key).setDisplaySize(diameter, diameter);
    }

    _createMenuBackdrop({ isPortrait = false, isShortLandscape = false, backdropTargetX = null } = {}) {
        this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, SYSTEM.BG_DEEP)
            .setDepth(-40);

        const resolvedTargetX = backdropTargetX !== null ? backdropTargetX : (isPortrait ? 0.54 : 0.72);
        const bgKey = this.textures.exists('shadow_gate_backdrop') ? 'shadow_gate_backdrop' : 'ai_dungeon_atmosphere';
        let backdropArt = null;
        if (this.textures.exists(bgKey)) {
            const usesGateArt = bgKey === 'shadow_gate_backdrop';
            backdropArt = this._coverImage(bgKey, GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, usesGateArt ? {
                focusX: 0.72,
                focusY: 0.52,
                targetX: resolvedTargetX,
                targetY: isShortLandscape ? 0.47 : 0.52,
            } : undefined)
                .setDepth(-39)
                .setAlpha(1);
        }

        if (backdropArt && !this._reduceMenuMotion) {
            const baseScaleX = backdropArt.scaleX;
            const baseScaleY = backdropArt.scaleY;
            this.tweens.add({
                targets: backdropArt,
                scaleX: baseScaleX * 1.018,
                scaleY: baseScaleY * 1.018,
                x: backdropArt.x - uv(isPortrait ? 2 : 7),
                duration: 9200,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut',
            });
        }

        // Uniform full-screen subtle scrim (eliminates the vertical seam across the backdrop)
        this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050510, 0.42)
            .setDepth(-34);

        const portalX = GAME_WIDTH * resolvedTargetX;
        const portalY = GAME_HEIGHT * (isShortLandscape ? 0.47 : 0.52);
        const portalGlow = this.add.graphics().setDepth(-32).setBlendMode(Phaser.BlendModes.ADD);
        portalGlow.fillStyle(0x6f62ff, isPortrait ? 0.025 : 0.04);
        portalGlow.fillEllipse(portalX, portalY, GAME_WIDTH * (isPortrait ? 0.54 : 0.34), GAME_HEIGHT * 0.62);
        portalGlow.lineStyle(2, 0x8cecff, isPortrait ? 0.05 : 0.09);
        portalGlow.strokeEllipse(portalX, portalY, GAME_WIDTH * (isPortrait ? 0.34 : 0.21), GAME_HEIGHT * 0.48);

        if (this.textures.exists('env_shadow_portal')) {
            const auraSize = Math.min(GAME_HEIGHT * (isPortrait ? 0.62 : 0.78), GAME_WIDTH * (isPortrait ? 0.82 : 0.42));
            const portalAura = this.add.image(portalX, portalY, 'env_shadow_portal')
                .setDepth(-31)
                .setDisplaySize(auraSize, auraSize)
                .setTint(0x8176ff)
                .setAlpha(isPortrait ? 0.07 : 0.11)
                .setBlendMode(Phaser.BlendModes.ADD);
            if (!this._reduceMenuMotion) {
                this.tweens.add({
                    targets: portalAura,
                    alpha: { from: isPortrait ? 0.045 : 0.075, to: isPortrait ? 0.09 : 0.15 },
                    scaleX: portalAura.scaleX * 1.035,
                    scaleY: portalAura.scaleY * 1.035,
                    angle: 2.5,
                    duration: 3600,
                    yoyo: true,
                    repeat: -1,
                    ease: 'Sine.easeInOut',
                });
            }
        }

        if (!this._reduceMenuMotion && this.textures.exists('particle_glow')) {
            try {
                this.add.particles(GAME_WIDTH * (isPortrait ? 0.52 : 0.63), GAME_HEIGHT * 0.55, 'particle_glow', {
                    x: { min: -GAME_WIDTH * 0.42, max: GAME_WIDTH * 0.38 },
                    y: { min: -GAME_HEIGHT * 0.18, max: GAME_HEIGHT * 0.2 },
                    speed: { min: 3, max: 14 },
                    angle: { min: 245, max: 292 },
                    scale: { start: isPortrait ? 0.34 : 0.42, end: 0.04 },
                    alpha: { start: 0.14, end: 0 },
                    lifespan: { min: 2200, max: 5000 },
                    tint: [SYSTEM.BORDER, 0x7b5cff, 0xe8b64a],
                    blendMode: 'ADD',
                    frequency: isPortrait ? 220 : 165,
                    quantity: 1,
                }).setDepth(-18);
            } catch (e) { /* particles are decorative */ }
        }

        if (this.textures.exists('vignette')) {
            this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'vignette')
                .setDepth(-10)
                .setDisplaySize(GAME_WIDTH * 1.24, GAME_HEIGHT * 1.24)
                .setAlpha(isPortrait ? 0.78 : 0.62);
        }
    }

    _createMenuFrameDetails(x, y, w, h) {
        const frame = this.add.graphics().setDepth(1);
        const inset = uv(8);
        const corner = uv(18);

        frame.lineStyle(1, SYSTEM.BORDER, 0.2);
        frame.strokeRect(x + inset, y + inset, w - inset * 2, h - inset * 2);
        frame.lineStyle(2, SYSTEM.BORDER, 0.72);
        [
            [x + inset, y + inset, 1, 1],
            [x + w - inset, y + inset, -1, 1],
            [x + inset, y + h - inset, 1, -1],
            [x + w - inset, y + h - inset, -1, -1],
        ].forEach(([cx, cy, sx, sy]) => {
            frame.lineBetween(cx, cy, cx + sx * corner, cy);
            frame.lineBetween(cx, cy, cx, cy + sy * corner);
        });

        frame.fillStyle(SYSTEM.BORDER_GOLD, 0.82);
        frame.fillRect(x + uv(18), y + uv(2), uv(54), 2);
        frame.fillStyle(SYSTEM.BORDER, 0.72);
        frame.fillRect(x + w - uv(62), y + h - uv(4), uv(42), 2);

        const signal = this.add.rectangle(x + w - uv(28), y + uv(20), uv(5), uv(5), SYSTEM.BORDER, 0.84)
            .setDepth(1.2)
            .setBlendMode(Phaser.BlendModes.ADD);
        if (!this._reduceMenuMotion) {
            this.tweens.add({
                targets: signal,
                alpha: { from: 0.35, to: 1 },
                duration: 1050,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut',
            });
        }
    }

    _coverImage(key, x, y, w, h, { focusX = 0.5, focusY = 0.5, targetX = 0.5, targetY = 0.5 } = {}) { var __oc18, __oc19;
        const img = this.add.image(x, y, key).setOrigin(0.5);
        const source = (((__oc19 = (__oc18 = this.textures.get(key)) === null || __oc18 === void 0 ? void 0 : __oc18.getSourceImage) === null || __oc19 === void 0 ? void 0 : __oc19.call(__oc18)));
        const iw = Math.max(((source === null || source === void 0 ? void 0 : source.width)) || w, 1);
        const ih = Math.max(((source === null || source === void 0 ? void 0 : source.height)) || h, 1);
        const scale = Math.max(w / iw, h / ih) * 1.03;
        const renderW = iw * scale;
        const renderH = ih * scale;
        const left = x - w / 2;
        const top = y - h / 2;
        const desiredFocusX = left + w * Phaser.Math.Clamp(targetX, 0, 1);
        const desiredFocusY = top + h * Phaser.Math.Clamp(targetY, 0, 1);
        const rawX = desiredFocusX - (Phaser.Math.Clamp(focusX, 0, 1) - 0.5) * renderW;
        const rawY = desiredFocusY - (Phaser.Math.Clamp(focusY, 0, 1) - 0.5) * renderH;
        const minX = left + w - renderW / 2;
        const maxX = left + renderW / 2;
        const minY = top + h - renderH / 2;
        const maxY = top + renderH / 2;
        img.setPosition(
            Phaser.Math.Clamp(rawX, Math.min(minX, maxX), Math.max(minX, maxX)),
            Phaser.Math.Clamp(rawY, Math.min(minY, maxY), Math.max(minY, maxY))
        );
        img.setScale(scale);
        return img;
    }

    _createHeroFocus(centerX, cy, { isPortrait = false, isShortLandscape = false } = {}) {
        if (isPortrait || isShortLandscape) return;

        const character = getCharacter(this.selectedCharacterId);
        const characterText = getCharacterText(character);
        const heroKey = this._getCharacterHeroTexture(character);
        if (!this.textures.exists(heroKey)) return;
        const heroX = centerX + Math.min(GAME_WIDTH * 0.28, uv(390));
        const heroY = cy(0.52);
        const ringSize = Math.min(uv(430), GAME_HEIGHT * 0.56);

        const backplate = this.add.graphics().setDepth(-17);
        backplate.fillStyle(0x02040a, 0.42);
        backplate.fillCircle(heroX, heroY, ringSize * 0.42);
        backplate.lineStyle(2, character.accent, 0.38);
        backplate.strokeCircle(heroX, heroY, ringSize * 0.4);
        backplate.lineStyle(1, SYSTEM.BORDER_GOLD, 0.22);
        backplate.strokeCircle(heroX, heroY, ringSize * 0.45);
        this._heroPreviewBackplate = backplate;

        if (this.textures.exists('env_shadow_portal')) {
            this._heroPreviewAura = this.add.image(heroX, heroY, 'env_shadow_portal')
                .setDepth(-16.5)
                .setAlpha(0.3)
                .setDisplaySize(ringSize * 1.22, ringSize * 1.22)
                .setBlendMode(Phaser.BlendModes.ADD);
        }

        this._heroPreviewRing = this.add.image(heroX, heroY + ringSize * 0.24, 'ui_minimap')
            .setDepth(-15)
            .setAlpha(0.28)
            .setDisplaySize(ringSize * 0.9, ringSize * 0.38)
            .setTint(0x73dfff)
            .setBlendMode(Phaser.BlendModes.ADD);

        this._heroPreviewSprite = this.add.image(heroX, heroY, heroKey)
            .setDepth(-14)
            .setAlpha(0.98)
            .setDisplaySize(ringSize * 0.8, ringSize * 0.8);
        this._applyHeroPreviewMask(this._heroPreviewSprite, heroX, heroY, ringSize * 0.8);
        this._heroPreviewMaxW = ringSize * 0.8;
        this._heroPreviewMaxH = ringSize * 0.8;

        const captionW = Math.min(uv(292), ringSize * 0.88);
        const captionH = uv(58);
        const captionX = heroX - captionW / 2;
        const captionY = heroY + ringSize * 0.43;
        const captionPanel = this.add.graphics().setDepth(-13.5);
        drawSystemPanel(captionPanel, captionX, captionY, captionW, captionH, {
            cut: uv(8),
            fill: SYSTEM.BG_PANEL,
            fillAlpha: 0.9,
            border: character.accent,
            borderAlpha: 0.62,
            borderWidth: 1,
        });
        captionPanel.fillStyle(SYSTEM.BORDER_GOLD, 0.64);
        captionPanel.fillRect(captionX + uv(16), captionY + 1, uv(54), 2);
        this._heroPreviewCaption = this.add.text(heroX, captionY + captionH * 0.38, characterText.name, {
            fontSize: fs(15),
            fontFamily: UI_FONT_KR,
            fontStyle: 'bold',
            color: SYSTEM.TEXT_BRIGHT,
            stroke: '#02040a',
            strokeThickness: 3,
        }).setOrigin(0.5).setDepth(-13);
        this._heroPreviewCaptionMeta = this.add.text(
            heroX,
            captionY + captionH * 0.72,
            `${characterText.archetype}  ·  HP ${character.stats.hp}  ·  ATK ${character.stats.attack}`,
            {
                fontSize: fs(9),
                fontFamily: UI_FONT_KR,
                color: character.accentText || SYSTEM.TEXT_CYAN,
                stroke: '#02040a',
                strokeThickness: 2,
            }
        ).setOrigin(0.5).setDepth(-13);
        this._fitText(this._heroPreviewCaption, captionW - uv(28), captionH * 0.42);
        this._fitText(this._heroPreviewCaptionMeta, captionW - uv(30), captionH * 0.26);
        this._refreshHeroPreview();

        if (!this._reduceMenuMotion) {
            this.tweens.add({
                targets: [this._heroPreviewAura, this._heroPreviewRing].filter(Boolean),
                alpha: { from: 0.18, to: 0.32 },
                scale: '+=0.035',
                duration: 2400,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut',
            });
        }
    }

    _refreshHeroPreview(character = getCharacter(this.selectedCharacterId)) { var __oc20, __oc21, __oc22, __oc23, __oc24, __oc25, __oc26;
        const texture = this._getCharacterHeroTexture(character);
        const characterText = getCharacterText(character);
        if ((((__oc20 = this._heroPreviewSprite) === null || __oc20 === void 0 ? void 0 : __oc20.active)) && this.textures.exists(texture)) {
            this._heroPreviewSprite.setTexture(texture);
            this._heroPreviewSprite.setAlpha(0.98);
            this._fitImageDisplay(
                this._heroPreviewSprite,
                texture,
                this._heroPreviewMaxW || uv(280),
                this._heroPreviewMaxH || uv(320)
            );
            this._applyHeroPreviewMask(this._heroPreviewSprite, this._heroPreviewSprite.x, this._heroPreviewSprite.y, this._heroPreviewMaxW || uv(280));
        }
        if ((((__oc21 = this._heroPreviewCaption) === null || __oc21 === void 0 ? void 0 : __oc21.active))) {
            this._heroPreviewCaption.setText(characterText.name);
        }
        if ((((__oc22 = this._heroPreviewCaptionMeta) === null || __oc22 === void 0 ? void 0 : __oc22.active))) {
            const hasStats = this._heroPreviewCaptionMeta.text.includes('HP ');
            this._heroPreviewCaptionMeta.setText(hasStats
                ? `${characterText.archetype}  ·  HP ${character.stats.hp}  ·  ATK ${character.stats.attack}`
                : characterText.archetype
            );
            this._heroPreviewCaptionMeta.setColor(character.accentText || SYSTEM.TEXT_CYAN);
        }
        if ((((__oc23 = this._heroPreviewAura) === null || __oc23 === void 0 ? void 0 : __oc23.active)) && this._heroPreviewAura.setFillStyle) {
            this._heroPreviewAura.setFillStyle(character.accent, 0.04);
            this._heroPreviewAura.setStrokeStyle(1, character.accent, 0.2);
        } else if ((((__oc24 = this._heroPreviewAura) === null || __oc24 === void 0 ? void 0 : __oc24.active)) && this._heroPreviewAura.setTint) {
            this._heroPreviewAura.setTint(character.accent);
        }
        if ((((__oc25 = this._heroPreviewRing) === null || __oc25 === void 0 ? void 0 : __oc25.active)) && this._heroPreviewRing.setStrokeStyle) {
            this._heroPreviewRing.setStrokeStyle(2, character.accent, 0.28);
        } else if ((((__oc26 = this._heroPreviewRing) === null || __oc26 === void 0 ? void 0 : __oc26.active)) && this._heroPreviewRing.setTint) {
            this._heroPreviewRing.setTint(character.accent);
        }
    }

    _getCharacterHeroTexture(character) {
        return this._getCharacterPortraitTexture(character);
    }

    _fitImageDisplay(image, textureKey, maxW, maxH) { var __oc27, __oc28;
        const source = (((__oc28 = (__oc27 = this.textures.get(textureKey)) === null || __oc27 === void 0 ? void 0 : __oc27.getSourceImage) === null || __oc28 === void 0 ? void 0 : __oc28.call(__oc27)));
        const iw = Math.max(((source === null || source === void 0 ? void 0 : source.width)) || maxW, 1);
        const ih = Math.max(((source === null || source === void 0 ? void 0 : source.height)) || maxH, 1);
        const scale = Math.min(maxW / iw, maxH / ih);
        image.setDisplaySize(iw * scale, ih * scale);
    }

    _drawBackdrop() {
        const g = this.add.graphics().setDepth(-4);
        // Horizontal scanlines
        g.lineStyle(1, SYSTEM.SCAN_LINE, 0.34);
        for (let y = 0; y < GAME_HEIGHT; y += 3) g.lineBetween(0, y, GAME_WIDTH, y);
        // Faint vertical grid
        g.lineStyle(1, SYSTEM.BORDER, 0.035);
        for (let x = 0; x < GAME_WIDTH; x += 80) g.lineBetween(x, 0, x, GAME_HEIGHT);
        // Border bracket corners on the screen frame
        const pad = uv(10);
        const bracketLen = uv(16);
        g.lineStyle(2, SYSTEM.BORDER_DIM, 0.6);
        const corners = [
            [pad, pad, 1, 1],
            [GAME_WIDTH - pad, pad, -1, 1],
            [pad, GAME_HEIGHT - pad, 1, -1],
            [GAME_WIDTH - pad, GAME_HEIGHT - pad, -1, -1],
        ];
        corners.forEach(([x, y, sx, sy]) => {
            g.beginPath();
            g.moveTo(x, y + sy * bracketLen);
            g.lineTo(x, y);
            g.lineTo(x + sx * bracketLen, y);
            g.strokePath();
        });
    }

    _typewrite(textObj, str, charDelay = 22) {
        let i = 0;
        const step = () => {
            if (!textObj.active) return;
            textObj.setText(str.slice(0, i + 1));
            i++;
            if (i < str.length) this.time.delayedCall(charDelay, step);
        };
        step();
    }

    _fitText(textObj, maxW, maxH = null) {
        if (!textObj) return 1;
        padText(textObj, 4, 5, 2, 2);
        if (typeof textObj.setLineSpacing === 'function') textObj.setLineSpacing(3);
        const sx = maxW ? Math.min(1, maxW / Math.max(textObj.width, 1)) : 1;
        const sy = maxH ? Math.min(1, maxH / Math.max(textObj.height, 1)) : 1;
        const scale = Math.min(sx, sy);
        textObj.setScale(scale);
        return scale;
    }

    _makeResumeButton(x, y, w, h, { title, meta, isNarrow = false, onClick }) {
        const g = this.add.graphics();
        const redraw = (hover) => {
            g.clear();
            drawSystemPanel(g, x, y, w, h, {
                cut: uv(9),
                fill: hover ? SYSTEM.BG_PANEL_HI : SYSTEM.BG_PANEL,
                fillAlpha: hover ? 0.98 : 0.88,
                border: SYSTEM.BORDER_GOLD,
                borderAlpha: hover ? 1 : 0.92,
                borderWidth: hover ? 2 : 1,
            });
            g.lineStyle(1, SYSTEM.BORDER_GOLD, hover ? 0.45 : 0.25);
            g.lineBetween(x + uv(48), y + uv(10), x + uv(48), y + h - uv(10));
        };
        redraw(false);

        const hit = this.add.rectangle(x + w / 2, y + h / 2, w, h, 0x000000, 0)
            .setInteractive({ useHandCursor: true });
        const icon = this.add.text(x + uv(24), y + h / 2, '↻', {
            fontSize: fs(isNarrow ? 15 : 16),
            fontFamily: UI_FONT_MONO,
            fontStyle: 'bold',
            color: SYSTEM.TEXT_GOLD,
        }).setOrigin(0.5);
        const titleText = this.add.text(x + uv(64), y + h * 0.36, title, {
            fontSize: fs(isNarrow ? 14 : 15),
            fontFamily: UI_FONT_KR,
            fontStyle: 'bold',
            color: SYSTEM.TEXT_GOLD,
        }).setOrigin(0, 0.5);
        const metaText = this.add.text(x + uv(64), y + h * 0.68, meta, {
            fontSize: fs(isNarrow ? 10 : 11),
            fontFamily: UI_FONT_MONO,
            color: SYSTEM.TEXT_CYAN_DIM,
        }).setOrigin(0, 0.5);

        const textMaxW = w - uv(82);
        const titleScale = this._fitText(titleText, textMaxW, h * 0.38);
        const metaScale = this._fitText(metaText, textMaxW, h * 0.28);
        const iconScale = this._fitText(icon, uv(28), h * 0.54);

        hit.on('pointerover', () => {
            redraw(true);
            icon.setScale(iconScale * 1.05);
            titleText.setScale(titleScale * 1.03);
            metaText.setScale(metaScale * 1.02);
        });
        hit.on('pointerout', () => {
            redraw(false);
            icon.setScale(iconScale);
            titleText.setScale(titleScale);
            metaText.setScale(metaScale);
        });
        hit.on('pointerdown', () => onClick && onClick());
        return { g, hit, icon, titleText, metaText };
    }

    _makeButton(x, y, w, h, { label, labelColor, border, labelSize = 16, labelFont = UI_FONT_KR, primary = false, onClick }) {
        const g = this.add.graphics();
        const redraw = (hover) => {
            g.clear();
            drawSystemPanel(g, x, y, w, h, {
                cut: uv(8),
                fill: hover ? SYSTEM.BG_PANEL_HI : (primary ? 0x071723 : SYSTEM.BG_PANEL),
                fillAlpha: hover ? 0.98 : (primary ? 0.9 : 0.82),
                border, borderAlpha: hover ? 1 : (primary ? 0.98 : 0.86),
                borderWidth: hover ? 2 : 1,
            });
            if (primary) {
                g.fillStyle(border, hover ? 0.18 : 0.1);
                g.fillRect(x + uv(14), y + 1, w - uv(28), 2);
                g.lineStyle(1, border, hover ? 0.55 : 0.32);
                g.lineBetween(x + uv(18), y + h - uv(8), x + w - uv(18), y + h - uv(8));
                g.lineStyle(1, 0xffffff, hover ? 0.18 : 0.08);
                g.lineBetween(x + uv(18), y + uv(8), x + w - uv(18), y + uv(8));
            } else {
                g.lineStyle(1, border, hover ? 0.42 : 0.22);
                g.lineBetween(x + uv(12), y + h - uv(7), x + w - uv(12), y + h - uv(7));
            }
        };
        redraw(false);

        const hit = this.add.rectangle(x + w / 2, y + h / 2, w, h, 0x000000, 0)
            .setInteractive({ useHandCursor: true });
        const txt = this.add.text(x + w / 2, y + h / 2, label, {
            fontSize: fs(labelSize), fontFamily: labelFont, fontStyle: 'bold',
            color: labelColor,
            stroke: '#02040a',
            strokeThickness: primary ? 3 : 2,
        }).setOrigin(0.5);
        const baseScale = this._fitText(txt, w - uv(24), h - uv(12));

        hit.on('pointerover', () => { redraw(true); txt.setScale(baseScale * 1.02); });
        hit.on('pointerout', () => { redraw(false); txt.setScale(baseScale); });
        hit.on('pointerdown', () => onClick && onClick());
        return { g, hit, txt };
    }

    _createCharacterSelector(centerX, topY, { sidePad, isCompactMenu = false, isShortLandscape = false } = {}) {
        const characters = Object.values(CHARACTER_DEFS);
        const gap = uv(isShortLandscape ? 6 : 8);
        const availableW = GAME_WIDTH - sidePad * 2;
        const cardW = Math.floor(Math.min(
            uv(isShortLandscape ? 138 : 154),
            (availableW - gap * (characters.length - 1)) / characters.length
        ));
        const cardH = uv(isShortLandscape ? 78 : (isCompactMenu ? 92 : 112));
        const totalW = cardW * characters.length + gap * (characters.length - 1);
        const startX = centerX - totalW / 2;
        const depth = 8;
        const cardRefs = [];

        this.add.text(centerX, topY, '[ HUNTER SELECT ]', {
            fontSize: fs(isShortLandscape ? 9 : 10),
            fontFamily: UI_FONT_MONO,
            color: SYSTEM.TEXT_CYAN_DIM,
        }).setOrigin(0.5).setDepth(depth);
        const cardTop = topY + uv(isShortLandscape ? 14 : 18);

        const redraw = () => {
            cardRefs.forEach(({ g, character }) => {
                const selected = this.selectedCharacterId === character.id;
                g.clear();
                drawSystemPanel(g, g._x, g._y, cardW, cardH, {
                    cut: uv(7),
                    fill: selected ? SYSTEM.BG_PANEL_HI : SYSTEM.BG_PANEL,
                    fillAlpha: selected ? 0.98 : 0.82,
                    border: selected ? character.accent : SYSTEM.BORDER_DIM,
                    borderAlpha: selected ? 1 : 0.62,
                    borderWidth: selected ? 2 : 1,
                });
                if (selected) {
                    g.lineStyle(1, character.accent, 0.45);
                    g.lineBetween(g._x + uv(10), g._y + cardH - uv(8), g._x + cardW - uv(10), g._y + cardH - uv(8));
                }
            });
        };

        characters.forEach((character, i) => {
            const characterText = getCharacterText(character);
            const x = startX + i * (cardW + gap);
            const y = cardTop;
            const g = this.add.graphics().setDepth(depth);
            g._x = x;
            g._y = y;
            cardRefs.push({ g, character });

            const hit = this.add.rectangle(x + cardW / 2, y + cardH / 2, cardW, cardH, 0x000000, 0)
                .setDepth(depth + 2)
                .setInteractive({ useHandCursor: true });

            const portraitSize = uv(isShortLandscape ? 32 : (isCompactMenu ? 40 : 48));
            const portraitKey = this._getCharacterPortraitTexture(character);
            const portrait = this.add.image(x + cardW / 2, y + uv(isShortLandscape ? 22 : 28), portraitKey)
                .setDepth(depth + 1)
                .setOrigin(0.5);
            this._fitImageDisplay(portrait, portraitKey, portraitSize, portraitSize);

            const name = this.add.text(x + cardW / 2, y + uv(isShortLandscape ? 43 : 55), characterText.name, {
                fontSize: fs(isShortLandscape ? 10 : 12),
                fontFamily: UI_FONT_KR,
                fontStyle: 'bold',
                color: SYSTEM.TEXT_BRIGHT,
            }).setOrigin(0.5).setDepth(depth + 1);
            this._fitText(name, cardW - uv(12), uv(18));

            const role = this.add.text(x + cardW / 2, y + uv(isShortLandscape ? 58 : 72), characterText.archetype, {
                fontSize: fs(isShortLandscape ? 8 : 9),
                fontFamily: UI_FONT_KR,
                color: character.accentText,
            }).setOrigin(0.5).setDepth(depth + 1);
            this._fitText(role, cardW - uv(12), uv(14));

            hit.on('pointerover', () => {
                portrait.setScale(portrait.scaleX * 1.04, portrait.scaleY * 1.04);
                if (this.selectedCharacterId !== character.id) {
                    g.clear();
                    drawSystemPanel(g, x, y, cardW, cardH, {
                        cut: uv(7),
                        fill: SYSTEM.BG_PANEL_HI,
                        fillAlpha: 0.9,
                        border: character.accent,
                        borderAlpha: 0.8,
                        borderWidth: 1,
                    });
                }
            });
            hit.on('pointerout', () => {
                portrait.setDisplaySize(portraitSize, portraitSize);
                redraw();
            });
            hit.on('pointerdown', () => {
                this.selectedCharacterId = setStoredCharacterId(character.id);
                if (this.game._soundManager) this.game._soundManager.play('select');
                this._refreshHeroPreview(character);
                redraw();
            });
        });

        redraw();
        return cardTop + cardH;
    }

    _createLanguageDropdown(isMobile) { var __oc29;
        const current = ((((__oc29 = LANGUAGES.find(l => l.code === LANG)) === null || __oc29 === void 0 ? void 0 : __oc29.code)) || 'ko').toUpperCase();
        const viewport = window.visualViewport;
        const viewportW = (viewport && viewport.width) || window.innerWidth || GAME_WIDTH;
        const viewportH = (viewport && viewport.height) || window.innerHeight || GAME_HEIGHT;
        const cssPerUnit = Math.max(0.01, Math.min(viewportW / GAME_WIDTH, viewportH / GAME_HEIGHT));
        const langFontCss = Math.round(Math.max(13, Math.min(18, Math.min(viewportW, viewportH) * 0.017 + 7)));
        const canvasRect = this.game && this.game.canvas ? this.game.canvas.getBoundingClientRect() : null;
        const canvasLeft = canvasRect ? canvasRect.left : 0;
        const canvasTop = canvasRect ? canvasRect.top : 0;
        const isCompact = viewportW < 480;
        const btnHCss = isCompact ? 36 : Math.max(44, Math.round(langFontCss * 2.8));
        const btnWCss = isCompact ? 68 : Math.max(88, Math.round(langFontCss * 5.8));
        const btnW = btnWCss / cssPerUnit;
        const btnH = btnHCss / cssPerUnit;
        const computeBtnX = () => {
            const curBadge = getTopRightBadgeClearance();
            const curTop = Math.max(10, curBadge.top || 10);
            const curRight = curBadge.active ? (curBadge.right + curBadge.width + (isCompact ? 6 : 10)) : (isCompact ? 10 : 18);
            const curXCss = Math.max(12, viewportW - curRight - btnWCss);
            return {
                x: Math.max(uv(12), Math.min(GAME_WIDTH - btnW - uv(12), (curXCss - canvasLeft) / cssPerUnit)),
                y: Math.max(uv(8), (curTop - canvasTop) / cssPerUnit),
            };
        };
        const initialPos = computeBtnX();
        let btnX = initialPos.x;
        const btnY = initialPos.y;
        const depth = 50;
        const langFontPx = langFontCss / cssPerUnit;
        const textRes = getTextResolution();

        const triggerG = UIAssets.createPanel(this, btnX, btnY, btnW, btnH, { depth, variant: 'button' });
        const drawTrigger = hover => triggerG.setUIState(hover ? 'hover' : 'normal');
        drawTrigger(false);

        const triggerHit = this.add.rectangle(btnX + btnW / 2, btnY + btnH / 2, btnW, btnH, 0x000000, 0)
            .setDepth(depth).setInteractive({ useHandCursor: true });
        const triggerText = this.add.text(btnX + btnW / 2, btnY + btnH / 2, `${current}  ▾`, {
            fontSize: `${langFontPx}px`, fontFamily: UI_FONT_MONO, fontStyle: 'bold', color: '#eee2ff',
            stroke: '#05030d', strokeThickness: textStroke(langFontPx, 0.12, 1, 4),
        }).setOrigin(0.5).setDepth(depth).setResolution(textRes);

        const items = [];
        let open = false;

        const dismiss = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0)
            .setDepth(depth + 1).setInteractive().setVisible(false);

        LANGUAGES.forEach((lang, i) => {
            const itemY = btnY + btnH + uv(4) + i * (btnH + uv(2));
            const active = lang.code === LANG;
            const code = lang.code.toUpperCase();

            const itemG = UIAssets.createPanel(this, btnX, itemY, btnW, btnH, {
                depth: depth + 2,
                variant: 'button',
                tone: active ? 'gold' : 'secondary',
            }).setVisible(false);
            const drawItem = hover => itemG.setUIState(hover ? 'hover' : 'normal');
            drawItem(false);

            const itemHit = this.add.rectangle(btnX + btnW / 2, itemY + btnH / 2, btnW, btnH, 0x000000, 0)
                .setDepth(depth + 2).setInteractive({ useHandCursor: true }).setVisible(false);
            const itemText = this.add.text(btnX + btnW / 2, itemY + btnH / 2, `${code}`, {
                fontSize: `${langFontPx}px`, fontFamily: UI_FONT_MONO, fontStyle: 'bold',
                color: active ? '#ffe8ad' : '#dcd2f2',
                stroke: '#05030d', strokeThickness: textStroke(langFontPx, 0.12, 1, 4),
            }).setOrigin(0.5).setDepth(depth + 2).setResolution(textRes).setVisible(false);

            itemHit.on('pointerover', () => { drawItem(true); itemText.setColor('#ffffff'); });
            itemHit.on('pointerout', () => { drawItem(false); itemText.setColor(active ? '#ffe8ad' : '#dcd2f2'); });
            itemHit.on('pointerdown', () => {
                if (lang.code !== LANG) { setLang(lang.code); this._restartMenuScene(); }
                else closeDropdown();
            });
            items.push(itemG, itemHit, itemText);
        });

        const openDropdown = () => {
            open = true;
            dismiss.setVisible(true);
            drawTrigger(true);
            items.forEach(el => el.setVisible(true));
        };
        const closeDropdown = () => {
            open = false;
            dismiss.setVisible(false);
            drawTrigger(false);
            items.forEach(el => el.setVisible(false));
        };

        triggerHit.on('pointerover', () => drawTrigger(true));
        triggerHit.on('pointerout', () => { if (!open) drawTrigger(false); });
        triggerHit.on('pointerdown', () => { open ? closeDropdown() : openDropdown(); });
        dismiss.on('pointerdown', closeDropdown);

        this._dropdownElements.push(triggerG, triggerHit, triggerText, dismiss, ...items);

        const shiftTargets = [triggerG, triggerHit, triggerText, ...items];
        const onBadgeShift = () => {
            if (!triggerHit || !triggerHit.active) return;
            const nextPos = computeBtnX();
            const dx = nextPos.x - btnX;
            if (Math.abs(dx) < 0.5) return;
            btnX = nextPos.x;
            shiftTargets.forEach((obj) => {
                if (obj && obj.active && typeof obj.x === 'number') obj.x += dx;
            });
        };
        window.addEventListener('archerlab:session', onBadgeShift);
        this.events.once('shutdown', () => window.removeEventListener('archerlab:session', onBadgeShift));
    }

    // DOM 상단 줄(ArcherLab 링크·계정 배지) 바로 아래의 게임 좌표 y
    // 링크·배지 하단 중 큰 값 + 8px 여백 -> 캔버스 기준 게임 단위로 환산 -> 겹칠 요소가 없으면 0
    _getDomTopRowSafeY() {
        const canvas = this.game && this.game.canvas;
        const rect = canvas ? canvas.getBoundingClientRect() : null;
        if (!rect || rect.height <= 0) return 0;
        let bottom = 0;
        const badge = getTopRightBadgeClearance();
        if (badge.active) bottom = Math.max(bottom, badge.bottom);
        const link = document.querySelector('.archerlab-link');
        if (link) {
            const r = link.getBoundingClientRect();
            if (r.width > 0 && r.height > 0) bottom = Math.max(bottom, r.bottom);
        }
        if (bottom <= rect.top) return 0;
        return (bottom + 8 - rect.top) * (GAME_HEIGHT / rect.height);
    }

    _showCharacterSelectModal(onSelect) { var __oc30, __oc31, __oc36;
        if (this._startingGame || this._characterSelectOpen) return;
        this._characterSelectOpen = true;

        const elements = [];
        const cx = GAME_WIDTH / 2;
        const cy = GAME_HEIGHT / 2;
        const isPortrait = GAME_HEIGHT > GAME_WIDTH;
        const cssW = (((__oc30 = document.getElementById('game-container')) === null || __oc30 === void 0 ? void 0 : __oc30.clientWidth)) || window.innerWidth;
        const cssH = (((__oc31 = document.getElementById('game-container')) === null || __oc31 === void 0 ? void 0 : __oc31.clientHeight)) || window.innerHeight;
        const px = GAME_WIDTH / Math.max(1, cssW);
        const cssPerUnit = Math.max(0.01, Math.min(cssW / GAME_WIDTH, cssH / GAME_HEIGHT));
        const minTouchUnits = Math.ceil(44 / cssPerUnit);
        const isShortLandscape = !isPortrait && cssH <= 540;
        const depth = 140;

        const dim = this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.82)
            .setDepth(depth)
            .setInteractive();
        elements.push(dim);

        const boxW = isShortLandscape ? (cssW - 32) * px : isPortrait
            ? Math.min(GAME_WIDTH - uv(36), uv(560))
            : Math.min(GAME_WIDTH - uv(70), uv(1080));
        let boxH = isShortLandscape ? (cssH - 28) * px : isPortrait
            ? Math.min(GAME_HEIGHT - uv(84), uv(820))
            : Math.min(GAME_HEIGHT - uv(70), uv(610));
        const bx = cx - boxW / 2;
        let by = cy - boxH / 2;
        const topSafeY = this._getDomTopRowSafeY();
        if (by < topSafeY) {
            const bottomGap = Math.max(uv(12), GAME_HEIGHT - (by + boxH));
            boxH = Math.max(uv(240), GAME_HEIGHT - topSafeY - bottomGap);
            by = topSafeY;
        }
        const boxCy = by + boxH / 2;

        const boxFrame = UIAssets.createPanel(this, bx, by, boxW, boxH, {
            depth: depth + 2, variant: 'modal',
        });
        elements.push(boxFrame);

        const bodyShield = this.add.rectangle(cx, boxCy, boxW, boxH, 0x000000, 0)
            .setDepth(depth + 3)
            .setInteractive();
        elements.push(bodyShield);

        const modalTitleSize = fs(isShortLandscape ? 19 : 22);
        const title = padText(this.add.text(cx, by + (isShortLandscape ? uv(28) : uv(46)), 'HUNTER SELECT', {
            fontSize: modalTitleSize,
            fontFamily: UI_FONT_MONO,
            fontStyle: 'bold',
            color: '#ffe8ad',
            stroke: '#05030d',
            strokeThickness: textStroke(parseFloat(modalTitleSize), 0.16, 2, 5),
        }).setOrigin(0.5).setDepth(depth + 5), 3, 3, 2, 2);
        this._fitText(title, boxW - uv(60), uv(44));
        elements.push(title);

        const headerRule = this.add.graphics().setDepth(depth + 4);
        const headerRuleW = Math.min(boxW * 0.44, uv(340));
        const headerRuleY = title.y + title.displayHeight * 0.68;
        headerRule.lineStyle(1, 0xe8c266, 0.45);
        headerRule.lineBetween(cx - headerRuleW / 2, headerRuleY, cx + headerRuleW / 2, headerRuleY);
        elements.push(headerRule);

        const characters = Object.values(CHARACTER_DEFS);
        const columns = isShortLandscape ? 5 : (isPortrait ? 2 : 3);
        const rows = Math.ceil(characters.length / columns);
        const gap = isShortLandscape ? uv(8) : uv(16);
        const areaPadX = isShortLandscape ? uv(22) : uv(isPortrait ? 30 : 74);
        const closeHeight = Math.max(minTouchUnits, uv(44));
        const cardAreaTop = by + (isShortLandscape ? uv(62) : uv(isPortrait ? 108 : 116));
        const cardAreaBottom = by + boxH - closeHeight - (isShortLandscape ? uv(24) : uv(44));
        const cardAreaW = boxW - areaPadX * 2;
        const cardAreaH = Math.max(minTouchUnits, cardAreaBottom - cardAreaTop);
        const cardW = Math.max(minTouchUnits, Math.floor(Math.min(
            uv(isShortLandscape ? 210 : (isPortrait ? 230 : 292)),
            (cardAreaW - gap * (columns - 1)) / columns
        )));
        const cardH = Math.max(minTouchUnits, Math.floor(Math.min(
            uv(isShortLandscape ? 190 : (isPortrait ? 200 : 196)),
            (cardAreaH - gap * (rows - 1)) / rows
        )));

        const cardRefs = [];
        const redrawCard = (ref, hover = false) => {
            const selected = this.selectedCharacterId === ref.character.id;
            if (ref.bg && ref.bg.setUIState) {
                ref.bg.setUIState(selected ? 'active' : (hover ? 'hover' : 'normal'));
                ref.bg.setAlpha(selected ? 1 : (hover ? 0.98 : 0.92));
            } else if (ref.g) {
                ref.g.clear();
                drawSystemPanel(ref.g, ref.x, ref.y, ref.w, ref.h, {
                    cut: uv(8),
                    fill: selected || hover ? SYSTEM.BG_PANEL_HI : SYSTEM.BG_PANEL,
                    fillAlpha: selected ? 0.98 : (hover ? 0.94 : 0.84),
                    border: selected || hover ? ref.character.accent : SYSTEM.BORDER_DIM,
                    borderAlpha: selected ? 1 : (hover ? 0.9 : 0.58),
                    borderWidth: selected ? 2 : 1,
                });
            }
            if (ref.accentG) ref.accentG.clear();
            if (selected || hover) {
                const g = ref.accentG || ref.g;
                const glowColor = selected ? 0xe8c266 : ref.character.accent;
                g.lineStyle(selected ? 2 : 1.5, glowColor, selected ? 0.72 : 0.45);
                g.lineBetween(ref.x + uv(18), ref.y + ref.h - uv(11), ref.x + ref.w - uv(18), ref.y + ref.h - uv(11));
            }
        };
        const redrawCards = () => cardRefs.forEach(ref => redrawCard(ref, false));

        const closeAll = () => { var __oc32;
            if (!this._characterSelectOpen) return;
            this._characterSelectOpen = false;
            this._clearPortraitSwapListeners();
            (((__oc32 = this.input.keyboard) === null || __oc32 === void 0 ? void 0 : __oc32.off('keydown', onSelectKey)));
            elements.forEach(el => { if (el && el.destroy) el.destroy(); });
            this._modalElements = this._modalElements.filter(el => !elements.includes(el));
        };

        this._prioritizePortraitWarmup(characters);

        const ringTex = this.textures.exists('ui_hero_ring')
            ? (UIAssets.ensureTrimmedTexture(this, 'ui_hero_ring') || 'ui_hero_ring')
            : null;

        characters.forEach((character, i) => {
            const characterText = getCharacterText(character);
            const col = i % columns;
            const row = Math.floor(i / columns);
            const rowCount = Math.min(columns, characters.length - row * columns);
            const rowStartX = cx - (cardW * rowCount + gap * (rowCount - 1)) / 2;
            const x = rowStartX + col * (cardW + gap);
            const y = cardAreaTop + row * (cardH + gap);
            const bg = UIAssets.createPanel(this, x, y, cardW, cardH, {
                depth: depth + 4,
                variant: 'card',
                asset: 'ui_crafted_frame',
                tintColor: character.accent,
                tintAlpha: 0.08,
            });
            const g = null;
            const accentG = this.add.graphics().setDepth(depth + 5);
            const hit = this.add.rectangle(x + cardW / 2, y + cardH / 2, cardW, cardH, 0x000000, 0)
                .setDepth(depth + 8)
                .setInteractive({ useHandCursor: true });
            const portraitSize = Math.min(isShortLandscape ? uv(44) : uv(72), cardH * 0.4);
            const portraitY = y + cardH * 0.28;
            const desiredPortraitKey = `char_${character.assetKey}_menu_portrait`;
            const portraitReady = this.textures.exists(desiredPortraitKey);
            const portraitKey = portraitReady ? desiredPortraitKey : (this._getCharacterPortraitTexture(character) || 'icon_loading_core');
            const portrait = this.add.image(x + cardW / 2, portraitY, portraitKey)
                .setDepth(depth + 6)
                .setOrigin(0.5);
            const portraitRing = ringTex
                ? this.add.image(x + cardW / 2, portraitY, ringTex)
                    .setDisplaySize(portraitSize * 1.24, portraitSize * 1.24)
                    .setDepth(depth + 6.5)
                : null;
            if (!portraitReady) {
                portrait.setTint(character.accent).setAlpha(0.45);
                const eventName = `filecomplete-image-${desiredPortraitKey}`;
                const onPortraitReady = () => {
                    if (!portrait.active || !this.textures.exists(desiredPortraitKey)) return;
                    portrait.clearTint().setAlpha(1).setTexture(desiredPortraitKey);
                    this._fitImageDisplay(portrait, desiredPortraitKey, portraitSize, portraitSize);
                    this._applyHeroPreviewMask(portrait, x + cardW / 2, portraitY, portraitSize);
                };
                if (this.load) {
                    this.load.once(eventName, onPortraitReady);
                    this._portraitSwapListeners.push({ event: eventName, fn: onPortraitReady });
                }
            } else {
                this._fitImageDisplay(portrait, portraitKey, portraitSize, portraitSize);
                this._applyHeroPreviewMask(portrait, x + cardW / 2, portraitY, portraitSize);
            }
            const textRes = getTextResolution();
            const cardNameSize = fs(isShortLandscape ? 12.5 : (isPortrait ? 14 : 15));
            const name = padText(this.add.text(x + cardW / 2, y + cardH * 0.56, characterText.name, {
                fontSize: cardNameSize,
                fontFamily: UI_FONT_KR,
                fontStyle: 'bold',
                color: '#f5efff',
                stroke: '#02040a',
                strokeThickness: textStroke(parseFloat(cardNameSize), 0.14, 1, 4),
            }).setOrigin(0.5).setDepth(depth + 6).setResolution(textRes), 2, 2, 2, 2);
            this._fitText(name, cardW - uv(18), cardH * 0.17);
            const cardRoleSize = fs(isShortLandscape ? 10.5 : 12);
            const role = padText(this.add.text(x + cardW / 2, y + cardH * 0.69, characterText.archetype, {
                fontSize: cardRoleSize,
                fontFamily: UI_FONT_KR,
                color: character.accentText,
                stroke: '#02040a',
                strokeThickness: textStroke(parseFloat(cardRoleSize), 0.14, 1, 3),
            }).setOrigin(0.5).setDepth(depth + 6).setResolution(textRes), 2, 2, 2, 2);
            this._fitText(role, cardW - uv(18), cardH * 0.13);
            const statLabel = isShortLandscape
                ? `HP ${character.stats.hp}\nATK ${character.stats.attack}`
                : `HP ${character.stats.hp}  ATK ${character.stats.attack}`;
            const cardStatSize = fs(isShortLandscape ? 10.5 : 11.5);
            const stat = padText(this.add.text(x + cardW / 2, y + cardH * 0.82, statLabel, {
                align: 'center',
                fontSize: cardStatSize,
                fontFamily: UI_FONT_MONO,
                color: '#d2c2e8',
                stroke: '#02040a',
                strokeThickness: textStroke(parseFloat(cardStatSize), 0.14, 1, 3),
            }).setOrigin(0.5).setDepth(depth + 6).setResolution(textRes), 2, 2, 2, 2);
            this._fitText(stat, cardW - uv(22), cardH * (isShortLandscape ? 0.22 : 0.14));

            const ref = { g, bg, accentG, hit, portrait, portraitRing, character, x, y, w: cardW, h: cardH };
            cardRefs.push(ref);
            elements.push(...[bg, g, accentG, hit, portrait, portraitRing, name, role, stat].filter(Boolean));

            hit.on('pointerover', () => {
                redrawCard(ref, true);
                portrait.setDisplaySize(portraitSize * 1.05, portraitSize * 1.05);
                if (portraitRing) portraitRing.setDisplaySize(portraitSize * 1.29, portraitSize * 1.29);
            });
            hit.on('pointerout', () => {
                portrait.setDisplaySize(portraitSize, portraitSize);
                if (portraitRing) portraitRing.setDisplaySize(portraitSize * 1.24, portraitSize * 1.24);
                redrawCard(ref, false);
            });
            hit.on('pointerdown', () => {
                if (this._startingGame) return;
                this.selectedCharacterId = setStoredCharacterId(character.id);
                if (this.game._soundManager) this.game._soundManager.play('select');
                this._refreshHeroPreview(character);
                closeAll();
                onSelect && onSelect(character.id);
            });
        });
        redrawCards();

        let focusedCard = Math.max(0, characters.findIndex(character => character.id === this.selectedCharacterId));
        const onSelectKey = (event) => { var __oc33, __oc34, __oc35;
            if ((((__oc34 = (__oc33 = event.target) === null || __oc33 === void 0 ? void 0 : __oc33.closest) === null || __oc34 === void 0 ? void 0 : __oc34.call(__oc33, 'a, button, input, select, textarea, [contenteditable]')))) return;
            if (!this._characterSelectOpen || this._startingGame) return;
            if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'Escape'].includes(event.key)) return;
            event.preventDefault();
            if (event.key === 'Escape') { closeAll(); return; }
            if (event.key === 'Enter') { (((__oc35 = cardRefs[focusedCard]) === null || __oc35 === void 0 ? void 0 : __oc35.hit.emit('pointerdown'))); return; }
            const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowUp' ? -columns : event.key === 'ArrowDown' ? columns : 1;
            focusedCard = (focusedCard + step + cardRefs.length) % cardRefs.length;
            redrawCards();
            redrawCard(cardRefs[focusedCard], true);
        };
        (((__oc36 = this.input.keyboard) === null || __oc36 === void 0 ? void 0 : __oc36.on('keydown', onSelectKey)));
        this.events.once('shutdown', () => { var __oc37; return (
((__oc37 = this.input.keyboard) === null || __oc37 === void 0 ? void 0 : __oc37.off('keydown', onSelectKey))
); });

        const closeBtnSize = fs(13.5);
        const closeBtnY = by + boxH - closeHeight / 2 - (isShortLandscape ? uv(12) : uv(22));
        const closeBtn = padText(this.add.text(cx, closeBtnY, t('close'), {
            fontSize: closeBtnSize,
            fontFamily: UI_FONT_MONO,
            fontStyle: 'bold',
            color: SYSTEM.TEXT_BRIGHT,
            stroke: '#02040a',
            strokeThickness: textStroke(parseFloat(closeBtnSize), 0.14, 1, 4),
        }).setOrigin(0.5).setDepth(depth + 8).setResolution(getTextResolution()).setInteractive({ useHandCursor: true }), 2, 2, 2, 2);
        elements.push(closeBtn);
        closeBtn.on('pointerover', () => closeBtn.setColor(SYSTEM.TEXT_CYAN));
        closeBtn.on('pointerout', () => closeBtn.setColor(SYSTEM.TEXT_MUTED));
        closeBtn.on('pointerdown', closeAll);
        const closeWidth = Math.max(closeHeight * 3.1, closeBtn.width + uv(36));
        const closeSkin = UIAssets.createPanel(this, cx - closeWidth / 2, closeBtn.y - closeHeight / 2,
            closeWidth, closeHeight, { depth: depth + 7, variant: 'button', tone: 'secondary' });
        elements.push(closeSkin);
        const closeHit = this.add.rectangle(cx, closeBtn.y, closeWidth, closeHeight, 0, 0)
            .setDepth(depth + 9).setInteractive({ useHandCursor: true });
        closeHit.on('pointerover', () => { closeSkin.setUIState('hover'); closeBtn.setColor('#ffffff'); });
        closeHit.on('pointerout', () => { closeSkin.setUIState('normal'); closeBtn.setColor(SYSTEM.TEXT_BRIGHT); });
        closeHit.on('pointerdown', closeAll);
        elements.push(closeHit);
        dim.on('pointerdown', closeAll);

        this._modalElements.push(...elements);
    }

    _showContactModal() {
        const elements = [];
        const cx = GAME_WIDTH / 2;
        const cy = GAME_HEIGHT / 2;

        const viewport = window.visualViewport;
        const viewportW = (viewport && viewport.width) || window.innerWidth || GAME_WIDTH;
        const viewportH = (viewport && viewport.height) || window.innerHeight || GAME_HEIGHT;
        const cssPerUnit = Math.max(0.01, Math.min(viewportW / GAME_WIDTH, viewportH / GAME_HEIGHT));
        const minTouchUnits = Math.ceil(44 / cssPerUnit);

        const dim = this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.8)
            .setDepth(100).setInteractive();
        elements.push(dim);

        const boxW = Math.min(GAME_WIDTH - uv(32), uv(400));
        const boxH = Math.max(uv(272), Math.min(GAME_HEIGHT - uv(32), uv(290)));
        const bx = cx - boxW / 2;
        const by = cy - boxH / 2;
        const boxFrame = UIAssets.createPanel(this, bx, by, boxW, boxH, {
            variant: 'modal',
            depth: 101,
        });
        elements.push(boxFrame);

        const title = padText(this.add.text(cx, by + uv(34), `[ ${t('contactTitle')} ]`, {
            fontSize: fs(15), fontFamily: UI_FONT_MONO, fontStyle: 'bold', color: '#ffe8ad',
            stroke: '#05030d', strokeThickness: 3,
        }).setOrigin(0.5).setDepth(102), 2, 2, 2, 2);
        this._fitText(title, boxW - uv(48), uv(28));
        elements.push(title);

        const desc = padText(this.add.text(cx, by + uv(60), t('contactDesc'), {
            fontSize: fs(12), fontFamily: UI_FONT_KR, color: '#cfc4e6',
        }).setOrigin(0.5).setDepth(102), 2, 2, 2, 2);
        this._fitText(desc, boxW - uv(48), uv(24));
        elements.push(desc);

        const mk = (y, iconKey, label, onClick) => {
            const bw = boxW - uv(64);
            const bh = Math.max(uv(44), minTouchUnits);
            const bxi = cx - bw / 2;
            const bg = UIAssets.createPanel(this, bxi, y, bw, bh, {
                variant: 'button',
                tone: 'secondary',
                depth: 101.5,
            });
            const hit = this.add.rectangle(cx, y + bh / 2, bw, bh, 0x000000, 0)
                .setDepth(103).setInteractive({ useHandCursor: true });
            const icon = this._addMenuIcon(iconKey, bxi + uv(26), y + bh / 2, Math.min(uv(22), bh * 0.56), 102, 0.96);
            const txt = padText(this.add.text(bxi + uv(50), y + bh / 2, label, {
                fontSize: fs(13), fontFamily: UI_FONT_MONO, fontStyle: 'bold', color: '#f3edff',
                stroke: '#05030d', strokeThickness: 2,
            }).setOrigin(0, 0.5).setDepth(102), 2, 2, 2, 2);
            this._fitText(txt, bw - uv(68), bh - uv(10));
            hit.on('pointerover', () => { bg.setUIState('hover'); txt.setColor('#ffffff'); });
            hit.on('pointerout', () => { bg.setUIState('normal'); txt.setColor('#f3edff'); });
            hit.on('pointerdown', onClick);
            elements.push(...[bg, hit, icon, txt].filter(Boolean));
        };

        mk(by + uv(84), 'icon_kakao', t('contactKakao'), () => window.open('https://open.kakao.com/o/pF6xil6h', '_blank'));
        mk(by + uv(140), 'icon_mail', t('contactEmail'), () => window.open('mailto:archerlab@archerlab.dev'));

        const closeW = Math.max(uv(136), minTouchUnits * 2.5);
        const closeH = Math.max(uv(40), minTouchUnits);
        const closeY = by + boxH - uv(34);
        const closeSkin = UIAssets.createPanel(this, cx - closeW / 2, closeY - closeH / 2, closeW, closeH, {
            variant: 'button',
            tone: 'secondary',
            depth: 101.5,
        });
        const closeBtn = padText(this.add.text(cx, closeY, t('close'), {
            fontSize: fs(13), fontFamily: UI_FONT_KR, fontStyle: 'bold', color: '#dcd2f2',
            stroke: '#05030d', strokeThickness: 2,
        }).setOrigin(0.5).setDepth(102), 2, 2, 2, 2);
        this._fitText(closeBtn, closeW - uv(20), closeH - uv(8));
        const closeHit = this.add.rectangle(cx, closeY, closeW, closeH, 0x000000, 0)
            .setDepth(103).setInteractive({ useHandCursor: true });
        elements.push(closeSkin, closeBtn, closeHit);
        closeHit.on('pointerover', () => { closeSkin.setUIState('hover'); closeBtn.setColor('#ffffff'); });
        closeHit.on('pointerout', () => { closeSkin.setUIState('normal'); closeBtn.setColor('#dcd2f2'); });

        this._modalElements.push(...elements);
        const closeAll = () => {
            elements.forEach(el => el.destroy());
            this._modalElements = this._modalElements.filter(el => !elements.includes(el));
        };
        closeHit.on('pointerdown', closeAll);
        dim.on('pointerdown', closeAll);
    }

    _showHallOfFame(isMobile) {
        const elements = [];
        let closed = false;
        const markClosed = () => { closed = true; };
        const isClosed = () => { var __oc38; return (
closed || ((((__oc38 = this.scene) === null || __oc38 === void 0 ? void 0 : __oc38.isActive)) && !this.scene.isActive())
); };
        this.events.once('shutdown', markClosed);

        const cx = GAME_WIDTH / 2;
        const cy = GAME_HEIGHT / 2;
        const isPortrait = GAME_HEIGHT > GAME_WIDTH;
        const depth = 200;
        const viewport = window.visualViewport;
        const viewportW = (viewport && viewport.width) || window.innerWidth || GAME_WIDTH;
        const viewportH = (viewport && viewport.height) || window.innerHeight || GAME_HEIGHT;
        const cssPerUnit = Math.max(0.01, Math.min(viewportW / GAME_WIDTH, viewportH / GAME_HEIGHT));
        const minModalTouchH = Math.ceil(44 / cssPerUnit);

        const dim = this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.84)
            .setDepth(depth).setInteractive();
        elements.push(dim);

        if (this.textures.exists('env_shadow_portal')) {
            const portal = this.add.image(cx, cy, 'env_shadow_portal')
                .setDepth(depth + 1)
                .setAlpha(0.16)
                .setScale(isPortrait ? 3.2 : 2.45)
                .setBlendMode(Phaser.BlendModes.ADD);
            elements.push(portal);
        }

        const isShortLandscape = !isPortrait && viewportH <= 540;
        const isCrampedLandscape = isShortLandscape && viewportH <= 500;
        const boxW = isPortrait
            ? Math.min(GAME_WIDTH - uv(72), uv(560))
            : Math.min(uv(isShortLandscape ? 960 : 1040), GAME_WIDTH - uv(120));
        let boxH = isPortrait
            ? Math.min(uv(860), GAME_HEIGHT - uv(150))
            : (isCrampedLandscape
                ? GAME_HEIGHT - uv(42)
                : Math.min(uv(isShortLandscape ? 660 : 720), GAME_HEIGHT - uv(82)));
        let by = cy - boxH / 2;
        const topSafeY = this._getDomTopRowSafeY();
        if (by < topSafeY) {
            const bottomGap = Math.max(uv(12), GAME_HEIGHT - (by + boxH));
            boxH = Math.max(uv(240), GAME_HEIGHT - topSafeY - bottomGap);
            by = topSafeY;
        }
        const boxCy = by + boxH / 2;
        const isCrampedPortrait = isPortrait && (
            GAME_HEIGHT / Math.max(1, GAME_WIDTH) < 1.52
            || boxH < uv(760)
            || viewportH <= 720
        );
        const bx = cx - boxW / 2;
        const safePadX = uv(isPortrait ? 56 : (isCrampedLandscape ? 78 : 112));
        const safeLeft = bx + safePadX;
        const safeRight = bx + boxW - safePadX;
        const safeW = safeRight - safeLeft;
        const safeTop = by + (isCrampedPortrait
            ? Math.min(uv(48), boxH * 0.065)
            : uv(isPortrait ? 100 : 78));
        const closeBtnH = Math.max(minModalTouchH, isCrampedPortrait
            ? Math.max(minModalTouchH, Math.min(uv(38), boxH * 0.06))
            : (isCrampedLandscape
                ? Math.max(uv(26), minModalTouchH)
                : uv(isPortrait ? 38 : 40)));
        const closeBottomPad = isCrampedPortrait
            ? Math.min(uv(36), boxH * 0.04)
            : uv(isCrampedLandscape ? 2 : (isPortrait ? 48 : 38));
        const closeBtnY = by + boxH - closeBottomPad - closeBtnH;
        const contentBottom = closeBtnY - (isCrampedPortrait
            ? Math.min(uv(18), boxH * 0.025)
            : uv(isCrampedLandscape ? 8 : (isPortrait ? 30 : 26)));
        const boxFrame = UIAssets.createPanel(this, bx, by, boxW, boxH, { variant: 'modal', depth: depth + 1 });
        elements.push(boxFrame);

        const bodyShield = this.add.rectangle(cx, boxCy, boxW, boxH, 0x000000, 0)
            .setDepth(depth + 2)
            .setInteractive();
        elements.push(bodyShield);

        const innerShadeH = Math.max(uv(160), contentBottom - safeTop);
        const innerShade = this.add.rectangle(cx, safeTop + innerShadeH / 2, safeW, innerShadeH, 0x05030d, 0.22)
            .setDepth(depth + 1.4);
        elements.push(innerShade);

        const headerY = isCrampedPortrait
            ? by + Math.min(uv(48), boxH * 0.065)
            : by + uv(isCrampedLandscape ? 40 : (isPortrait ? 104 : 82));
        const titleY = isCrampedPortrait
            ? headerY + Math.min(uv(42), boxH * 0.075)
            : by + uv(isCrampedLandscape ? 72 : (isPortrait ? 144 : 128));
        const title = this.add.text(cx, titleY, t('hallOfFame'), {
            fontSize: fs(isCrampedLandscape || isCrampedPortrait ? 22 : (isPortrait ? 28 : 34)),
            fontFamily: UI_FONT_KR, color: SYSTEM.TEXT_GOLD,
            fontStyle: 'bold',
            stroke: '#02040a',
            strokeThickness: 5,
        }).setOrigin(0.5).setDepth(depth + 4);
        this._fitText(title, safeW * 0.9, uv(isPortrait ? 48 : 56));
        elements.push(title);

        const characters = Object.values(CHARACTER_DEFS);
        const tabColumns = isPortrait ? 2 : characters.length;
        const tabRows = Math.ceil(characters.length / tabColumns);
        const tabGap = isCrampedPortrait
            ? Math.min(uv(10), boxH * 0.012)
            : uv(isPortrait ? 10 : (isCrampedLandscape ? 6 : 10));
        const tabTop = isCrampedPortrait
            ? titleY + Math.min(uv(50), boxH * 0.085)
            : by + uv(isPortrait ? 198 : (isCrampedLandscape ? 122 : 178));
        const divGap = isCrampedPortrait
            ? Math.min(uv(14), boxH * 0.02)
            : uv(isPortrait ? 16 : (isCrampedLandscape ? 8 : 12));
        const nominalTabH = Math.max(minModalTouchH, isCrampedPortrait
            ? Math.max(minModalTouchH, Math.min(uv(36), boxH * 0.055))
            : (isCrampedLandscape
                ? Math.max(uv(28), minModalTouchH)
                : uv(isPortrait ? 40 : 38)));
        const maxTabsAndRankingH = contentBottom - divGap - tabTop - tabGap * (tabRows - 1);
        const rankingReserveH = isCrampedPortrait
            ? Math.min(
                Math.min(uv(260), boxH * 0.38),
                Math.max(0, maxTabsAndRankingH - Math.min(uv(22), nominalTabH) * tabRows)
            )
            : 0;
        const availableTabRowsH = isCrampedPortrait
            ? contentBottom - rankingReserveH - divGap - tabTop - tabGap * (tabRows - 1)
            : nominalTabH * tabRows;
        const tabH = isCrampedPortrait
            ? Math.max(minModalTouchH, Math.min(nominalTabH, availableTabRowsH / Math.max(1, tabRows)))
            : nominalTabH;
        const tabAreaW = safeW;
        const tabW = Math.floor((tabAreaW - tabGap * (tabColumns - 1)) / tabColumns);
        const tabRefs = [];
        let activeCharacterId = CHARACTER_DEFS[this.selectedCharacterId] ? this.selectedCharacterId : characters[0].id;
        let requestSeq = 0;
        let contentElements = [];
        let contentTweens = [];
        const rankingDisplayLimit = 10;

        const trackContent = (el) => {
            contentElements.push(el);
            elements.push(el);
            return el;
        };
        const trackContentTween = (tween) => {
            if (tween) contentTweens.push(tween);
            return tween;
        };
        const stopContentTweens = () => {
            contentTweens.forEach((tween) => {
                if (!tween) return;
                tween.stop();
                if (typeof tween.remove === 'function') tween.remove();
            });
            contentTweens = [];
            contentElements.forEach((el) => {
                if (el) this.tweens.killTweensOf(el);
            });
        };
        const clearContent = () => {
            stopContentTweens();
            const removeSet = new Set(contentElements);
            contentElements.forEach(el => { if (el && el.destroy) el.destroy(); });
            for (let i = elements.length - 1; i >= 0; i--) {
                if (removeSet.has(elements[i])) elements.splice(i, 1);
            }
            contentElements = [];
        };
        this.events.once('shutdown', stopContentTweens);
        this.events.once('shutdown', clearContent);
        const drawTab = (ref, hover = false) => {
            const selected = ref.character.id === activeCharacterId;
            if (ref.g && ref.g.setUIState) {
                ref.g.setUIState(selected ? 'active' : (hover ? 'hover' : 'normal'));
                ref.g.setAlpha(selected || hover ? 1 : 0.9);
            }
            ref.txt.setColor(selected ? '#ffe8ad' : (hover ? '#ffffff' : '#dcd2f2'));
            ref.txt.setAlpha(selected ? 1 : (hover ? 0.98 : 0.84));
        };
        const redrawTabs = () => tabRefs.forEach(ref => drawTab(ref, false));

        characters.forEach((character, i) => {
            const characterText = getCharacterText(character);
            const col = i % tabColumns;
            const row = Math.floor(i / tabColumns);
            const rowCount = Math.min(tabColumns, characters.length - row * tabColumns);
            const rowStartX = cx - (tabW * rowCount + tabGap * (rowCount - 1)) / 2;
            const x = rowStartX + col * (tabW + tabGap);
            const y = tabTop + row * (tabH + tabGap);
            const g = UIAssets.createPanel(this, x, y, tabW, tabH, {
                variant: 'button',
                tone: 'secondary',
                activeAsset: 'ui_button_gold',
                depth: depth + 3,
            });
            const hit = this.add.rectangle(x + tabW / 2, y + tabH / 2, tabW, tabH, 0x000000, 0)
                .setDepth(depth + 5)
                .setInteractive({ useHandCursor: true });
            const tabFontSize = fs(isShortLandscape ? 11 : 12.5);
            const txt = padText(this.add.text(x + tabW / 2, y + tabH / 2, characterText.name, {
                fontSize: tabFontSize,
                fontFamily: UI_FONT_KR,
                fontStyle: 'bold',
                color: SYSTEM.TEXT_BRIGHT,
                stroke: '#02040a',
                strokeThickness: textStroke(parseFloat(tabFontSize), 0.14, 1, 4),
            }).setOrigin(0.5).setDepth(depth + 5), 2, 2, 2, 2);
            this._fitText(txt, tabW - uv(10), tabH - uv(8));

            const ref = { g, hit, txt, character, x, y, w: tabW, h: tabH };
            tabRefs.push(ref);
            hit.on('pointerover', () => drawTab(ref, true));
            hit.on('pointerout', () => drawTab(ref, false));
            hit.on('pointerdown', () => {
                if (activeCharacterId === character.id) return;
                activeCharacterId = character.id;
                redrawTabs();
                renderRanking(character.id);
            });
            elements.push(g, hit, txt);
        });
        redrawTabs();

        const divG = this.add.graphics().setDepth(depth + 2);
        const divY = tabTop + tabRows * tabH + (tabRows - 1) * tabGap + divGap;
        divG.lineStyle(1, SYSTEM.BORDER_GOLD, 0.35);
        divG.lineBetween(safeLeft, divY, safeRight, divY);
        divG.lineStyle(1, SYSTEM.BORDER_DIM, 0.26);
        divG.lineBetween(safeLeft + uv(18), divY + uv(7), safeRight - uv(18), divY + uv(7));
        elements.push(divG);

        const makeModalButton = (x, y, w, h, label, onClick) => {
            const g = UIAssets.createPanel(this, x, y, w, h, { depth: depth + 3, variant: 'button' });
            const redraw = hover => g.setUIState(hover ? 'hover' : 'normal');
            redraw(false);
            const hit = this.add.rectangle(x + w / 2, y + h / 2, w, h, 0x000000, 0)
                .setDepth(depth + 5)
                .setInteractive({ useHandCursor: true });
            const txt = this.add.text(x + w / 2, y + h / 2, label, {
                fontSize: fs(12), fontFamily: UI_FONT_KR, fontStyle: 'bold', color: SYSTEM.TEXT_BRIGHT,
                stroke: '#02040a', strokeThickness: 3,
            }).setOrigin(0.5).setDepth(depth + 5);
            this._fitText(txt, w - uv(18), h - uv(8));
            hit.on('pointerover', () => redraw(true));
            hit.on('pointerout', () => redraw(false));
            hit.on('pointerdown', onClick);
            elements.push(g, hit, txt);
        };

        const onRankingKey = (event) => { var __oc39, __oc40;
            if ((((__oc40 = (__oc39 = event.target) === null || __oc39 === void 0 ? void 0 : __oc39.closest) === null || __oc40 === void 0 ? void 0 : __oc40.call(__oc39, 'a, button, input, select, textarea, [contenteditable]')))) return;
            if (event.key === 'Escape') {
                event.preventDefault();
                closeAll();
            } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault();
                const index = characters.findIndex(character => character.id === activeCharacterId);
                activeCharacterId = characters[(index + (event.key === 'ArrowRight' ? 1 : -1) + characters.length) % characters.length].id;
                redrawTabs();
                renderRanking(activeCharacterId);
            }
        };
        const removeRankingKeys = () => document.removeEventListener('keydown', onRankingKey);
        document.addEventListener('keydown', onRankingKey);
        this.events.once('shutdown', removeRankingKeys);

        const closeAll = () => {
            if (closed) return;
            closed = true;
            this.events.off('shutdown', markClosed);
            this.events.off('shutdown', stopContentTweens);
            this.events.off('shutdown', clearContent);
            this.events.off('shutdown', removeRankingKeys);
            removeRankingKeys();
            clearContent();
            elements.forEach(el => el.destroy());
            this._modalElements = this._modalElements.filter(el => !elements.includes(el));
        };
        makeModalButton(cx - uv(74), closeBtnY, uv(148), closeBtnH, t('close'), closeAll);
        this._modalElements.push(...elements);
        dim.on('pointerdown', closeAll);

        const renderRanking = (characterId) => {
            const seq = ++requestSeq;
            clearContent();
            const contentCenterY = divY + Math.max(0, contentBottom - divY) * 0.5;
            const loadingIcon = this._addMenuIcon('icon_loading_core', cx, contentCenterY - uv(30), uv(46), depth + 4, 0.9);
            let loadingTween = null;
            if (loadingIcon) {
                loadingIcon.setBlendMode(Phaser.BlendModes.ADD);
                trackContent(loadingIcon);
                loadingTween = trackContentTween(this.tweens.add({
                    targets: loadingIcon,
                    angle: 360,
                    duration: 2600,
                    repeat: -1,
                    ease: 'Linear',
                }));
            }
            const loadingText = trackContent(this.add.text(cx, contentCenterY + uv(28), t('loading'), {
                fontSize: fs(13), fontFamily: UI_FONT_MONO, color: SYSTEM.TEXT_MUTED,
                stroke: '#02040a', strokeThickness: 2,
            }).setOrigin(0.5).setDepth(depth + 4));
            this._fitText(loadingText, boxW - uv(60), uv(30));

            const gameId = getCharacterRankingGameId(GAME_ID_SHADOW, characterId);
            fetch(`${GAME_API_URL}/rankings?game_id=${encodeURIComponent(gameId)}&limit=${rankingDisplayLimit}`)
                .then(resp => { if (!resp.ok) throw new Error('Ranking unavailable'); return resp.json(); })
                .then(data => {
                    if (isClosed() || seq !== requestSeq) return;
                    clearContent();
                    const rankings = Array.isArray(data.rankings) ? data.rankings.slice(0, rankingDisplayLimit) : [];
                    const startY = divY + uv(isCrampedLandscape ? 8 : 18);
                    trackContent(createRankingTable({
                        canvas: this.game.canvas,
                        bounds: { x: safeLeft, y: startY, width: safeW, height: contentBottom - startY,
                            gameWidth: GAME_WIDTH, gameHeight: GAME_HEIGHT },
                        rankings,
                        labels: { title: t('hallOfFame'), rank: t('rankColumn'), name: t('nameColumn'),
                            time: t('timeColumn'), empty: t('noRecords') },
                    }));
                })
                .catch(() => {
                    if (isClosed() || seq !== requestSeq) return;
                    if (loadingTween) loadingTween.stop();
                    if (((loadingIcon === null || loadingIcon === void 0 ? void 0 : loadingIcon.active)) && this.textures.exists('icon_error')) {
                        loadingIcon.setTexture('icon_error').setDisplaySize(uv(46), uv(46));
                        loadingIcon.setAngle(0);
                    }
                    if (loadingText && loadingText.active) {
                        loadingText.setText('SYSTEM - ERROR');
                        loadingText.setColor(SYSTEM.TEXT_RED);
                    }
                });
        };

        renderRanking(activeCharacterId);
    }

    update() {}
}
