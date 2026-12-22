import { COLORS, BOSS_TYPES, UI_FONT_KR, UI_FONT_MONO, fs, uv, fitText, padText } from '../utils/Constants.js?v=20261202-elite-v1&resp=20261210-v1';
import { ShadowSoldier } from '../entities/ShadowSoldier.js';
import { SpriteFactory } from '../utils/SpriteFactory.js?v=20261120-fastload-v2';

export class ShadowArmyManager {
    constructor(scene) { var __oc0;
        this.scene = scene;
        this.soldiers = [];
        this.maxSoldiers = 5;
        this.enabled = (((__oc0 = scene === null || scene === void 0 ? void 0 : scene.player) === null || __oc0 === void 0 ? void 0 : __oc0.characterId)) === 'shadowMonarch';
        this.isPerformingArise = false;
        this._ariseElements = []; // Track all created elements for cleanup
        this._ariseTimers = new Set();
        this._destroyed = false;
    }

    onBossKilled(boss) { var __oc1, __oc2, __oc3, __oc4, __oc5, __oc6, __oc7, __oc8;
        if (!this.enabled || this._destroyed) return;
        if (this.soldiers.length >= this.maxSoldiers) return;
        if (this.isPerformingArise) return;
        if (!this.scene.scene.isActive() || this.scene.isGameOver || (((__oc1 = this.scene.statusWindow) === null || __oc1 === void 0 ? void 0 : __oc1.isOpen))) return;

        // Capture boss data immediately (boss will be destroyed soon)
        const bossData = {
            x: boss.x,
            y: boss.y,
            bossKey: boss.bossKey,
            config: BOSS_TYPES[boss.bossKey],
        };

        if (!bossData.config) {
            console.warn('[ARISE] Unknown boss key:', boss.bossKey);
            return;
        }

        console.log('[ARISE] Starting shadow extraction for:', bossData.config.name);
        this.isPerformingArise = true;
        this._ariseElements = [];
        this._ariseTimers.clear();

        this._pendingRecruit = bossData;
        const camera = this.scene.cameras.main;
        this._cameraState = {
            scrollX: camera.scrollX, scrollY: camera.scrollY,
            useBounds: camera.useBounds, target: camera._follow,
            lerpX: camera.lerp.x, lerpY: camera.lerp.y,
            roundPixels: camera.roundPixels,
            bloomActive: (((__oc2 = this.scene._bloomFilter) === null || __oc2 === void 0 ? void 0 : __oc2.active)) === true,
            messageVisible: (((__oc3 = this.scene.systemMessage) === null || __oc3 === void 0 ? void 0 : __oc3.visible)) !== false,
        };
        (((__oc4 = this.scene.systemMessage) === null || __oc4 === void 0 ? void 0 : __oc4.setVisible(false)));
        (((__oc5 = this.scene._bloomFilter) === null || __oc5 === void 0 ? void 0 : __oc5.setActive(false)));
        camera.stopFollow();
        (((__oc6 = camera.shakeEffect) === null || __oc6 === void 0 ? void 0 : __oc6.reset()));
        this._focusAriseMap();
        (((__oc8 = (__oc7 = this.scene.mobileControls) === null || __oc7 === void 0 ? void 0 : __oc7._resetJoystick) === null || __oc8 === void 0 ? void 0 : __oc8.call(__oc7)));
        try {
            this.scene.scene.pause();
            this.scene.scene.launch('AriseScene', { manager: this, bossData });
        } catch (e) {
            console.error('[ARISE] Error launching presentation:', e);
            this._cleanupArise();
        }
    }

    _startArisePresentation(scene, bossData) {
        this._presentationScene = scene;
        // This timer belongs to the presentation, not the paused combat clock.
        this._ariseSafetyTimer = this._delay(12000, () => {
            if (this.isPerformingArise) {
                console.warn('[ARISE] Safety timeout - force cleanup');
                this._cleanupArise();
            }
        });

        try {
            this._performAriseSequence(bossData);
        } catch (e) {
            console.error('[ARISE] Error starting sequence:', e);
            this._cleanupArise();
        }
    }

    _cleanupArise() { var __oc9, __oc10, __oc11, __oc12, __oc13, __oc14, __oc15, __oc16, __oc17, __oc18;
        if (!this.isPerformingArise) return;
        const presentation = this._presentationScene;
        this._presentationScene = null;
        // Kill tweens then destroy all tracked elements
        const tweens = ((presentation === null || presentation === void 0 ? void 0 : presentation.tweens));
        for (const el of this._ariseElements) {
            try {
                if (tweens && el && el.active !== false) {
                    tweens.killTweensOf(el);
                }
                if (el && el.destroy) el.destroy();
            } catch (e) { /* already destroyed */ }
        }
        this._ariseElements = [];
        this.isPerformingArise = false;
        this._soldierPreview = null;

        for (const timer of this._ariseTimers) {
            try { timer.remove(false); } catch (e) { /* already removed */ }
        }
        this._ariseTimers.clear();

        if (this._ariseSafetyTimer) {
            this._ariseSafetyTimer.remove(false);
            this._ariseSafetyTimer = null;
        }
        const recruit = this._pendingRecruit;
        this._pendingRecruit = null;
        const camera = (((__oc10 = (__oc9 = this.scene) === null || __oc9 === void 0 ? void 0 : __oc9.cameras) === null || __oc10 === void 0 ? void 0 : __oc10.main));
        const previous = this._cameraState;
        this._cameraState = null;
        if (previous) (((__oc11 = this.scene.systemMessage) === null || __oc11 === void 0 ? void 0 : __oc11.setVisible(previous.messageVisible)));
        if (camera && previous) {
            if (previous.bloomActive) (((__oc12 = this.scene._bloomFilter) === null || __oc12 === void 0 ? void 0 : __oc12.setActive(true)));
            camera.useBounds = previous.useBounds;
            camera.setScroll(previous.scrollX, previous.scrollY);
            if ((((__oc13 = previous.target) === null || __oc13 === void 0 ? void 0 : __oc13.active))) {
                camera.startFollow(previous.target, previous.roundPixels, previous.lerpX, previous.lerpY);
                camera.centerOn(previous.target.x, previous.target.y);
            }
        }
        try {
            if (!this._destroyed && !(((__oc14 = this.scene) === null || __oc14 === void 0 ? void 0 : __oc14.isGameOver)) && recruit) {
                this.soldiers.push(new ShadowSoldier(this.scene, recruit.x, recruit.y, recruit.bossKey));
            }
        } finally {
            // Never leave combat suspended after either success or a VFX error.
            if (!this._destroyed && !(((__oc15 = this.scene) === null || __oc15 === void 0 ? void 0 : __oc15.isGameOver)) && (((__oc17 = (__oc16 = this.scene) === null || __oc16 === void 0 ? void 0 : __oc16.scene) === null || __oc17 === void 0 ? void 0 : __oc17.isPaused()))) this.scene.scene.resume();
            if ((((__oc18 = presentation === null || presentation === void 0 ? void 0 : presentation.scene) === null || __oc18 === void 0 ? void 0 : __oc18.isActive()))) presentation.scene.stop();
        }
    }

    _focusAriseMap() { var __oc19, __oc20;
        const camera = (((__oc20 = (__oc19 = this.scene) === null || __oc19 === void 0 ? void 0 : __oc19.cameras) === null || __oc20 === void 0 ? void 0 : __oc20.main));
        const boss = this._pendingRecruit;
        if (!camera || !boss) return;
        camera.useBounds = false; // Edge-of-map bosses must also sit in the center.
        camera.centerOn(boss.x, boss.y);
    }

    _trackElement(el) {
        if (el) this._ariseElements.push(el);
        return el;
    }

    syncScreenLayout() { var __oc21, __oc22;
        this._focusAriseMap();
        const cam = (((__oc22 = (__oc21 = this._presentationScene) === null || __oc21 === void 0 ? void 0 : __oc21.cameras) === null || __oc22 === void 0 ? void 0 : __oc22.main));
        if (!cam || !this._ariseElements) return;
        for (const el of this._ariseElements) {
            const orient = ((el === null || el === void 0 ? void 0 : el._screenOrient));
            if (!orient || !el.active) continue;
            if (orient.mode === 'fill') {
                el.setPosition(0, 0);
                el.setSize(cam.width, cam.height);
            } else if (orient.mode === 'anchor') {
                el.setPosition(cam.width * orient.ax, cam.height * orient.ay);
            }
        }
    }

    _delay(ms, callback) {
        const scene = this._presentationScene;
        if (!((scene === null || scene === void 0 ? void 0 : scene.time))) return null;
        const timer = scene.time.delayedCall(ms, () => { var __oc23, __oc24;
            this._ariseTimers.delete(timer);
            if (this._destroyed || !this.isPerformingArise || !(((__oc24 = (__oc23 = scene.scene) === null || __oc23 === void 0 ? void 0 : __oc23.isActive) === null || __oc24 === void 0 ? void 0 : __oc24.call(__oc23)))) return;
            callback();
        });
        this._ariseTimers.add(timer);
        return timer;
    }

    _performAriseSequence(bossData) {
        const scene = this._presentationScene;
        const bossX = bossData.x;
        const bossY = bossData.y;
        const bossConfig = bossData.config;
        SpriteFactory.ensureBossTexture(scene, bossData.bossKey);
        if (bossConfig && bossConfig.shadowType) {
            SpriteFactory.ensureShadowSoldierTexture(scene, bossConfig.shadowType);
        }

        // Sound
        if (scene.soundManager) scene.soundManager.play('arise');

        // Phase 1: Darken screen
        const overlay = this._trackElement(
            scene.add.rectangle(0, 0, scene.cameras.main.width, scene.cameras.main.height, 0x000000, 0)
                .setDepth(50).setScrollFactor(0).setOrigin(0, 0)
        );
        overlay._screenOrient = { mode: 'fill' };

        // Keep the body readable without changing the recruited unit's game size.
        const bossTexture = scene.textures.exists('ai_boss_' + bossData.bossKey)
            ? 'ai_boss_' + bossData.bossKey : 'boss_' + bossData.bossKey + '_0';
        const portrait = scene.textures.exists(bossTexture) ? this._trackElement(
            scene.add.image(bossX, bossY, bossTexture).setDepth(51).setAlpha(0.65).setTint(0x8877aa)
        ) : null;
        if (portrait) portrait.setScale(300 / portrait.height);

        scene.tweens.add({
            targets: overlay,
            alpha: 0.7,
            duration: 600,
        });

        // System message
        this._delay(300, () => { var __oc25;
            try {
                if (!(((__oc25 = scene.scene) === null || __oc25 === void 0 ? void 0 : __oc25.isActive()))) return;
                if (scene.systemMessage) {
                    scene.systemMessage.show('[시스템]', [
                        '그림자 추출이 가능한 대상을 감지했습니다.',
                        `대상: ${bossConfig.name}`,
                    ], { duration: 2500, type: 'arise' });
                }
            } catch (e) { console.warn('[ARISE] Phase 1 error:', e); }
        });

        // Phase 2: Rune circle + ground shadows
        this._delay(600, () => {
            try {
                if (!scene.scene.isActive()) { this._cleanupArise(); return; }

                const groundShadow = this._trackElement(
                    scene.add.ellipse(bossX, bossY + 15, 10, 5, 0x1a0033, 0.8).setDepth(50)
                );
                scene.tweens.add({
                    targets: groundShadow,
                    scaleX: 12, scaleY: 8, alpha: 0.6,
                    duration: 800, ease: 'Power2',
                });

                if (scene.textures.exists('asset_arise_smoke')) {
                    const smoke = this._trackElement(
                        scene.add.sprite(bossX, bossY + 20, 'asset_arise_smoke')
                            .setDepth(50)
                            .setAlpha(0)
                            .setScale(0.55)
                            .setBlendMode(Phaser.BlendModes.ADD)
                    );
                    scene.tweens.add({
                        targets: smoke,
                        alpha: { from: 0, to: 0.82 },
                        scaleX: 1.45,
                        scaleY: 1.05,
                        duration: 780,
                        ease: 'Power2',
                    });
                    scene.tweens.add({
                        targets: smoke,
                        alpha: 0,
                        y: smoke.y - 18,
                        delay: 860,
                        duration: 720,
                        ease: 'Quad.easeIn',
                        onComplete: () => smoke.destroy(),
                    });
                }

                const rune = this._trackElement(
                    scene.add.sprite(bossX, bossY, 'arise_rune').setDepth(51).setAlpha(0).setScale(0.2)
                );
                scene.tweens.add({
                    targets: rune,
                    alpha: 1, scaleX: 1.8, scaleY: 1.8, rotation: Math.PI * 2,
                    duration: 1200, ease: 'Power2',
                });

                // Purple particles (reduced count for performance)
                for (let i = 0; i < 12; i++) {
                    this._delay(i * 80, () => { var __oc26;
                        if (!(((__oc26 = scene.scene) === null || __oc26 === void 0 ? void 0 : __oc26.isActive()))) return;
                        try {
                            const px = bossX + Phaser.Math.Between(-50, 50);
                            const p = this._trackElement(
                                scene.add.circle(px, bossY + 20, Phaser.Math.Between(3, 7), COLORS.SHADOW_PRIMARY, 0.8)
                                    .setDepth(52)
                            );
                            scene.tweens.add({
                                targets: p,
                                y: p.y - Phaser.Math.Between(80, 160),
                                alpha: 0, scale: 0.3,
                                duration: 800,
                                onComplete: () => p.destroy(),
                            });
                        } catch (e) { /* particle error, not critical */ }
                    });
                }

                // Phase 3: Hand emerges
                this._delay(800, () => {
                    try {
                        if (!scene.scene.isActive()) { this._cleanupArise(); return; }

                        if (scene.textures.exists('asset_arise_hand')) {
                            const hand = this._trackElement(
                                scene.add.sprite(bossX, bossY + 42, 'asset_arise_hand')
                                    .setDepth(52)
                                    .setOrigin(0.5, 1)
                                    .setAlpha(0)
                                    .setScale(0.54)
                                    .setBlendMode(Phaser.BlendModes.ADD)
                            );
                            scene.tweens.add({
                                targets: hand,
                                y: bossY + 8,
                                alpha: 0.88,
                                scaleX: 0.76,
                                scaleY: 0.76,
                                duration: 520,
                                ease: 'Back.Out',
                            });
                        } else {
                            const handLine = this._trackElement(
                                scene.add.rectangle(bossX, bossY + 10, 6, 0, 0x220044, 0.8)
                                    .setDepth(52).setOrigin(0.5, 1)
                            );
                            scene.tweens.add({
                                targets: handLine,
                                displayHeight: 40,
                                duration: 500, ease: 'Power2',
                            });
                        }

                        // Command text
                        this._delay(300, () => {
                            try {
                                if (!scene.scene.isActive()) { this._cleanupArise(); return; }

                                const _lang = (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || 'ko';
                                const _commandLabel = _lang === 'en' ? '"Become my soldier."' : _lang === 'ja' ? '「我が兵となれ」' : '"나의 병사가 되어라"';
                                const commandText = this._trackElement(
                                    padText(scene.add.text(0, 0, _commandLabel, {
                                        fontSize: fs(22), fontFamily: UI_FONT_KR, fontStyle: 'bold italic',
                                        color: '#d4aaff', stroke: '#0a0020', strokeThickness: 3,
                                    }).setOrigin(0.5).setDepth(55).setScrollFactor(0).setAlpha(0), 4, 4, 4, 4)
                                );
                                fitText(commandText, scene.cameras.main.width - uv(48), 0, 0.65);
                                commandText.setPosition(
                                    scene.cameras.main.width / 2,
                                    scene.cameras.main.height * 0.25
                                );
                                commandText._screenOrient = { mode: 'anchor', ax: 0.5, ay: 0.25 };

                                scene.tweens.add({
                                    targets: commandText,
                                    alpha: 1, duration: 300,
                                });

                                // Phase 4: ARISE!
                                this._delay(600, () => {
                                    try {
                                        if (!scene.scene.isActive()) { this._cleanupArise(); return; }

                                        // Heavy camera shake (long, intense)
                                        if (!scene.reducedMotion) scene.cameras.main.shake(500, 0.006);
                                        if (portrait) scene.tweens.add({ targets: portrait, alpha: 0, duration: 500 });

                                        // Long vibration pattern (mobile)
                                        if (!scene.reducedMotion && navigator.vibrate) {
                                            navigator.vibrate([200, 50, 300, 40, 200, 30, 150, 50, 400]);
                                        }

                                        const camW = scene.cameras.main.width;
                                        const camH = scene.cameras.main.height;

                                        // Multi-flash sequence (3 bursts)
                                        for (let f = 0; f < (scene.reducedMotion ? 0 : 3); f++) {
                                            this._delay(f * 150, () => { var __oc27;
                                                if (!(((__oc27 = scene.scene) === null || __oc27 === void 0 ? void 0 : __oc27.isActive()))) return;
                                                try {
                                                    const fl = this._trackElement(scene.add.rectangle(0, 0, camW, camH,
                                                        f === 1 ? 0x7b2fff : COLORS.SHADOW_PRIMARY, 0
                                                    ).setDepth(53).setScrollFactor(0).setOrigin(0, 0));
                                                    fl._screenOrient = { mode: 'fill' };
                                                    scene.tweens.add({
                                                        targets: fl,
                                                        alpha: f === 1 ? 0.5 : 0.3,
                                                        duration: 80, yoyo: true,
                                                        onComplete: () => fl.destroy(),
                                                    });
                                                } catch (e) {}
                                            });
                                        }

                                        // Shadow energy pillar (vertical beam from ground)
                                        const pillar = this._trackElement(
                                            scene.add.rectangle(bossX, bossY, 20, 0, 0x7b2fff, 0.6)
                                                .setDepth(52).setOrigin(0.5, 1)
                                        );
                                        scene.tweens.add({
                                            targets: pillar,
                                            displayHeight: 500, displayWidth: 60, alpha: 0.8,
                                            duration: 400, ease: 'Power3',
                                        });
                                        scene.tweens.add({
                                            targets: pillar,
                                            alpha: 0, displayWidth: 10,
                                            duration: 600, delay: 500,
                                        });

                                        // Ground cracks (lines radiating outward)
                                        for (let c = 0; c < 8; c++) {
                                            const angle = (Math.PI * 2 / 8) * c;
                                            const len = 80 + Math.random() * 60;
                                            const crack = this._trackElement(scene.add.line(0, 0,
                                                bossX, bossY,
                                                bossX + Math.cos(angle) * len,
                                                bossY + Math.sin(angle) * len,
                                                0x9944ee, 0
                                            ).setDepth(51).setLineWidth(2));
                                            scene.tweens.add({
                                                targets: crack, alpha: 0.7,
                                                duration: 200, delay: c * 30,
                                                yoyo: true, hold: 300,
                                                onComplete: () => crack.destroy(),
                                            });
                                        }

                                        // Shadow particle explosion (massive burst)
                                        for (let i = 0; i < (scene.reducedMotion ? 8 : 25); i++) {
                                            this._delay(i * 30, () => { var __oc28;
                                                if (!(((__oc28 = scene.scene) === null || __oc28 === void 0 ? void 0 : __oc28.isActive()))) return;
                                                try {
                                                    const angle = Math.random() * Math.PI * 2;
                                                    const dist = 20 + Math.random() * 40;
                                                    const px = bossX + Math.cos(angle) * dist;
                                                    const py = bossY + Math.sin(angle) * dist;
                                                    const size = 4 + Math.random() * 8;
                                                    const p = this._trackElement(scene.add.circle(px, py, size,
                                                        Math.random() > 0.5 ? 0x7b2fff : COLORS.SHADOW_PRIMARY,
                                                        0.8
                                                    ).setDepth(52));
                                                    scene.tweens.add({
                                                        targets: p,
                                                        y: py - 60 - Math.random() * 100,
                                                        x: px + (Math.random() - 0.5) * 60,
                                                        alpha: 0, scale: 0.2,
                                                        duration: 600 + Math.random() * 400,
                                                        onComplete: () => p.destroy(),
                                                    });
                                                } catch (e) {}
                                            });
                                        }

                                        // Shadow ring waves (expanding outward)
                                        for (let r = 0; r < 3; r++) {
                                            this._delay(r * 200, () => { var __oc29;
                                                if (!(((__oc29 = scene.scene) === null || __oc29 === void 0 ? void 0 : __oc29.isActive()))) return;
                                                try {
                                                    const ring = this._trackElement(scene.add.circle(bossX, bossY, 10,
                                                        0x7b2fff, 0
                                                    ).setDepth(51).setStrokeStyle(3, 0x9944ee, 0.8));
                                                    scene.tweens.add({
                                                        targets: ring,
                                                        scale: 8 + r * 3, alpha: 0,
                                                        duration: 800,
                                                        onComplete: () => ring.destroy(),
                                                    });
                                                } catch (e) {}
                                            });
                                        }

                                        // "일어나라" text (epic entrance)
                                        const _ariseLang = (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || 'ko';
                                        const _ariseLabel = _ariseLang === 'en' ? 'ARISE' : _ariseLang === 'ja' ? '起きろ' : '일어나라';
                                        const ariseText = this._trackElement(
                                            padText(scene.add.text(0, 0, _ariseLabel, {
                                                fontSize: fs(74), fontFamily: UI_FONT_KR, fontStyle: 'bold',
                                                color: '#b366ff', stroke: '#0a0020', strokeThickness: 8,
                                            }).setOrigin(0.5).setDepth(56).setScrollFactor(0).setAlpha(0).setScale(0.3), 6, 6, 6, 6)
                                        );
                                        ariseText.setPosition(camW / 2, camH * 0.25);
                                        ariseText._screenOrient = { mode: 'anchor', ax: 0.5, ay: 0.25 };

                                        const ariseSubText = this._trackElement(
                                            padText(scene.add.text(0, 0, 'ARISE', {
                                                fontSize: fs(30), fontFamily: UI_FONT_MONO, fontStyle: 'bold',
                                                color: '#7b2fff',
                                            }).setOrigin(0.5).setDepth(55).setScrollFactor(0).setAlpha(0).setScale(1.5), 4, 4, 4, 4)
                                        );
                                        ariseSubText.setPosition(camW / 2, camH * 0.32);
                                        ariseSubText._screenOrient = { mode: 'anchor', ax: 0.5, ay: 0.32 };

                                        scene.tweens.add({
                                            targets: ariseText,
                                            alpha: 1, scaleX: 1.1, scaleY: 1.1,
                                            duration: 250, ease: 'Back.easeOut',
                                            onComplete: () => {
                                                // Text pulse after appearing
                                                scene.tweens.add({
                                                    targets: ariseText,
                                                    scaleX: 1.0, scaleY: 1.0,
                                                    duration: 150,
                                                });
                                            },
                                        });

                                        scene.tweens.add({
                                            targets: ariseSubText,
                                            alpha: 0.5, scaleX: 2.5, scaleY: 2.5,
                                            duration: 800,
                                        });

                                        // Phase 5: Shadow soldier rises
                                        this._delay(800, () => {
                                            try {
                                                if (!scene.scene.isActive()) { this._cleanupArise(); return; }

                                                const sourceTexture = 'asset_shadow_' + bossConfig.shadowType;
                                                const previewTexture = scene.textures.exists(sourceTexture)
                                                    ? sourceTexture : 'shadow_' + bossConfig.shadowType;
                                                const soldier = this._trackElement(
                                                    scene.add.sprite(bossX, bossY, previewTexture).setDepth(54)
                                                );
                                                this._soldierPreview = soldier;

                                                console.log(`[ARISE] Shadow soldier created: ${bossConfig.name} (${bossConfig.shadowType})`);

                                                soldier.setAlpha(0);
                                                const finalScale = 300 / soldier.height;
                                                soldier.setScale(finalScale * 0.2);
                                                scene.tweens.add({
                                                    targets: soldier,
                                                    alpha: 0.85, scaleX: finalScale, scaleY: finalScale,
                                                    y: bossY - 10,
                                                    duration: 500, ease: 'Back.easeOut',
                                                });

                                                // Success message
                                                this._delay(300, () => { var __oc30;
                                                    try {
                                                        if (!(((__oc30 = scene.scene) === null || __oc30 === void 0 ? void 0 : __oc30.isActive()))) return;
                                                        if (scene.systemMessage) {
                                                            scene.systemMessage.show('[시스템]', [
                                                                '그림자 추출에 성공했습니다.',
                                                                `${bossConfig.name}이(가) 그림자 군단에 합류했습니다.`,
                                                                `현재 그림자 병사: ${this.soldiers.length + 1}/${this.maxSoldiers}`,
                                                            ], { duration: 3000, type: 'arise' });
                                                        }
                                                    } catch (e) { console.warn('[ARISE] Message error:', e); }
                                                });

                                                // Phase 6: Cleanup (delayed)
                                                this._delay(1800, () => { var __oc31;
                                                    if (!(((__oc31 = scene.scene) === null || __oc31 === void 0 ? void 0 : __oc31.isActive()))) return;
                                                    this._cleanupArise();
                                                });
                                            } catch (e) {
                                                console.error('[ARISE] Phase 5 error:', e);
                                                this._cleanupArise();
                                            }
                                        });
                                    } catch (e) {
                                        console.error('[ARISE] Phase 4 error:', e);
                                        this._cleanupArise();
                                    }
                                });
                            } catch (e) {
                                console.error('[ARISE] Phase 3b error:', e);
                                this._cleanupArise();
                            }
                        });
                    } catch (e) {
                        console.error('[ARISE] Phase 3 error:', e);
                        this._cleanupArise();
                    }
                });
            } catch (e) {
                console.error('[ARISE] Phase 2 error:', e);
                this._cleanupArise();
            }
        });
    }

    update(time, delta) { var __oc32, __oc33;
        if (!this.enabled) return;
        const player = this.scene.player;
        const enemies = (((__oc32 = player === null || player === void 0 ? void 0 : player.getAllEnemies) === null || __oc32 === void 0 ? void 0 : __oc32.call(player))) || (((__oc33 = this.scene.enemyManager) === null || __oc33 === void 0 ? void 0 : __oc33.getActiveEnemies())) || [];

        for (let i = this.soldiers.length - 1; i >= 0; i--) {
            const soldier = this.soldiers[i];
            if (soldier.active) {
                soldier.update(time, delta, player, enemies);
            } else {
                soldier.destroy();
                this.soldiers.splice(i, 1);
            }
        }
    }

    getSoldierCount() {
        return this.enabled ? this.soldiers.length : 0;
    }

    getSoldiers() {
        return this.enabled ? this.soldiers : [];
    }

    destroy() {
        this._destroyed = true;
        this._cleanupArise();
        for (const soldier of this.soldiers) {
            soldier.destroy();
        }
        this.soldiers = [];
        this.scene = null;
    }
}
