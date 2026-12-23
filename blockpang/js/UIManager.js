class UIManager {
    constructor(game) {
        this.game = game;
        this.container = new PIXI.Container();

        this.scoreText = null;
        this.bestText = null;
        this.titleText = null;
        this.soundBtn = null;
        this.soundIconSprite = null;
        this.hudBg = null;
        this.homeIconSprite = null;
        this.gameOverOverlay = null;
        this.titleContainer = null;
        this.levelText = null;
        this.levelBarBg = null;
        this.levelBarFill = null;
        this.levelBarGlow = null;
        this._displayScore = 0;
        this._targetScore = 0;
        this._scoreAnimating = false;
        this._titleRefs = null;
        this._activeButtons = [];
        this._hudHomeBounds = null;
        this._hudSoundBounds = null;
        this._hudHomePress = null;
        this._hudSoundPress = null;
        this._titleSerial = 0;
        this._nameInputElement = null;
        this._nameInputFocusTimer = null;
        this._nameInputFocusHandler = null;
        this._nameInputBlurHandler = null;
        this._nameInputKeydownHandler = null;
        this._nameInputLoadingTicker = null;
        this._hofOverlay = null;
        this._hofAbortController = null;
        this._hofRequestToken = 0;
        this._hofPreviousActiveButtons = null;
        this._fallbackBlockedUntil = 0;
        this._archerLabLinkState = null;
        this._lastHudMetrics = null;
        this._boundSessionResize = () => {
            if (this._lastHudMetrics) {
                this.resize(...this._lastHudMetrics);
            }
            if (this.titleContainer && this.titleContainer.parent && this.showTitleScreen) {
                this.handleViewportResize();
            }
        };
        if (typeof window !== 'undefined') {
            window.addEventListener('archerlab:session', this._boundSessionResize);
        }

        this._build();
    }

    _build() {
        this.hudBg = new PIXI.Container();
        this.container.addChild(this.hudBg);

        // Small wordmark (top center)
        this.titleText = new PIXI.Text({
            text: getText('gameTitle'),
            style: {
                fontFamily: FONT_DISPLAY,
                fontSize: 22,
                fill: THEME.inkStrong,
                fontWeight: '400',
                dropShadow: { color: THEME.secondary, blur: 6, distance: 0, alpha: 0.45 },
            },
        });
        this.titleText.anchor.set(0.5, 0);
        this.container.addChild(this.titleText);

        // Score label
        this.scoreLabelText = new PIXI.Text({
            text: 'SCORE',
            style: {
                fontFamily: FONT_BODY,
                fontSize: 10,
                fill: THEME.inkMuted,
                fontWeight: '500',
                letterSpacing: 1.5,
            },
        });
        this.scoreLabelText.anchor.set(0, 0.5);
        this.container.addChild(this.scoreLabelText);

        // Score (animated)
        this.scoreText = new PIXI.Text({
            text: '0',
            style: {
                fontFamily: FONT_BODY,
                fontSize: 22,
                fill: THEME.inkStrong,
                fontWeight: '700',
                dropShadow: { color: THEME.secondary, blur: 5, distance: 0, alpha: 0.35 },
            },
        });
        this.scoreText.anchor.set(0, 0.5);
        this.container.addChild(this.scoreText);

        // Best
        this.bestText = new PIXI.Text({
            text: 'BEST 0',
            style: {
                fontFamily: FONT_BODY,
                fontSize: 12,
                fill: THEME.gold,
                fontWeight: '600',
                letterSpacing: 0.5,
            },
        });
        this.bestText.anchor.set(1, 0.5);
        this.container.addChild(this.bestText);

        // Level display
        this.levelText = new PIXI.Text({
            text: 'LV.1',
            style: {
                fontFamily: FONT_BODY,
                fontSize: 11,
                fill: THEME.inkMuted,
                fontWeight: '600',
                letterSpacing: 0.5,
            },
        });
        this.levelText.anchor.set(1, 0.5);
        this.container.addChild(this.levelText);

        this.levelBarBg = new PIXI.Graphics();
        this.container.addChild(this.levelBarBg);
        this.levelBarGlow = new PIXI.Graphics();
        this.container.addChild(this.levelBarGlow);
        this.levelBarFill = new PIXI.Graphics();
        this.container.addChild(this.levelBarFill);

        // Sound button (\u266A \u2014 bright with cyan glow for visibility against the panel)
        this.soundBtn = new PIXI.Text({
            text: '\u266A',
            style: {
                fontFamily: FONT_BODY,
                fontSize: 22,
                fill: THEME.inkStrong,
                fontWeight: '700',
                stroke: { color: THEME.secondaryDp, width: 3, alpha: 0.85 },
                dropShadow: {
                    color: THEME.secondary,
                    alpha: 0.7,
                    blur: 6,
                    distance: 0,
                },
            },
        });
        this.soundBtn.anchor.set(1, 0);
        this.soundBtn.eventMode = 'static';
        this.soundBtn.cursor = 'pointer';
        this.soundBtn.hitArea = new PIXI.Rectangle(-44, -12, 56, 56);
        this.soundBtn.on('pointerdown', () => this._getHudSoundPress()());
        this.soundBtn.on('pointerover', () => { this.soundBtn.alpha = 0.75; });
        this.soundBtn.on('pointerout',  () => this._syncHudSoundButton());
        this.container.addChild(this.soundBtn);

        // Home button (‹ chevron — bright with cyan glow, matches the neon UI palette)
        this.homeBtn = new PIXI.Text({
            text: '‹',
            style: {
                fontFamily: FONT_BODY,
                fontSize: 28,
                fill: THEME.inkStrong,
                fontWeight: '700',
                stroke: { color: THEME.secondaryDp, width: 2.5, alpha: 0.85 },
                dropShadow: {
                    color: THEME.secondary,
                    alpha: 0.7,
                    blur: 6,
                    distance: 0,
                },
            },
        });
        this.homeBtn.anchor.set(0, 0);
        this.homeBtn.eventMode = 'static';
        this.homeBtn.cursor = 'pointer';
        this.homeBtn.hitArea = new PIXI.Rectangle(-12, -12, 56, 56);
        this.homeBtn.on('pointerdown', () => this._getHudHomePress()());
        this.homeBtn.on('pointerover', () => { this.homeBtn.alpha = 0.75; });
        this.homeBtn.on('pointerout',  () => { this.homeBtn.alpha = 1; });
        this.container.addChild(this.homeBtn);

        this._buildImageHudButtons();

        this.game.app.ticker.add(this._updateScoreAnimation, this);
    }

    _buildImageHudButtons() {
        const soundTexture = getBlockpangTexture('iconSoundOn');
        if (soundTexture) {
            this.soundIconSprite = new PIXI.Sprite(soundTexture);
            this.soundIconSprite.anchor.set(1, 0);
            this.soundIconSprite.eventMode = 'static';
            this.soundIconSprite.cursor = 'pointer';
            this.soundIconSprite.hitArea = new PIXI.Rectangle(-44, -12, 56, 56);
            this.soundIconSprite.on('pointerdown', () => this._getHudSoundPress()());
            this.soundIconSprite.on('pointerover', () => { this.soundIconSprite.alpha = 0.75; });
            this.soundIconSprite.on('pointerout', () => this._syncHudSoundButton());
            this.container.addChild(this.soundIconSprite);
            this.soundBtn.visible = false;
            this.soundBtn.eventMode = 'none';
        }

        const homeTexture = getBlockpangTexture('iconHome');
        if (homeTexture) {
            this.homeIconSprite = new PIXI.Sprite(homeTexture);
            this.homeIconSprite.anchor.set(0, 0);
            this.homeIconSprite.eventMode = 'static';
            this.homeIconSprite.cursor = 'pointer';
            this.homeIconSprite.hitArea = new PIXI.Rectangle(-12, -12, 56, 56);
            this.homeIconSprite.on('pointerdown', () => this._getHudHomePress()());
            this.homeIconSprite.on('pointerover', () => { this.homeIconSprite.alpha = 0.75; });
            this.homeIconSprite.on('pointerout', () => { this.homeIconSprite.alpha = 1; });
            this.container.addChild(this.homeIconSprite);
            this.homeBtn.visible = false;
            this.homeBtn.eventMode = 'none';
        }
    }

    _debounceHudPress(action) {
        let lastFire = 0;
        return () => {
            const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
            if (now - lastFire < 260) return;
            lastFire = now;
            action();
        };
    }

    _getHudHomePress() {
        if (!this._hudHomePress) {
            this._hudHomePress = this._debounceHudPress(() => this._goHomeFromHud());
        }
        return this._hudHomePress;
    }

    _getHudSoundPress() {
        if (!this._hudSoundPress) {
            this._hudSoundPress = this._debounceHudPress(() => this._toggleHudSound());
        }
        return this._hudSoundPress;
    }

    _goHomeFromHud() {
        if (this.game.isAnimating) return;
        this.game.goToTitle();
    }

    _toggleHudSound() {
        const enabled = this.game.sound.toggle();
        if (enabled && this.game.state === 'playing') this.game.sound.startAmbient();
        this._syncHudSoundButton(enabled);
    }

    _syncHudSoundButton(enabled = this.game.sound.enabled) {
        if (this.soundBtn && !this.soundBtn.destroyed) {
            this.soundBtn.style.fill = enabled ? THEME.inkStrong : THEME.inkFaint;
            this.soundBtn.alpha = enabled ? 1 : 0.55;
        }

        if (this.soundIconSprite && !this.soundIconSprite.destroyed) {
            const tex = getBlockpangTexture(enabled ? 'iconSoundOn' : 'iconSoundOff');
            if (tex) this.soundIconSprite.texture = tex;
            this.soundIconSprite.alpha = enabled ? 1 : 0.55;
        }
    }

    _registerGameHudFallbackButtons() {
        if (!this.game || this.game.state !== 'playing') return;

        const buttons = [];
        if (this._hudHomeBounds) {
            buttons.push({
                ...this._hudHomeBounds,
                action: this._getHudHomePress(),
            });
        }
        if (this._hudSoundBounds) {
            buttons.push({
                ...this._hudSoundBounds,
                action: this._getHudSoundPress(),
            });
        }
        this._activeButtons = buttons;
    }

    destroy() {
        this.game.app.ticker.remove(this._updateScoreAnimation, this);
        this._destroyNameInputDom();
        this._closeHallOfFame();
        this._clearTitleTweens();
        this._destroyTitleRoots();
        if (this._nameInputOverlay) {
            this._destroyDynamicTree(this._nameInputOverlay);
            this._nameInputOverlay = null;
        }
        if (this.gameOverOverlay) {
            this._destroyDynamicTree(this.gameOverOverlay);
            this.gameOverOverlay = null;
        }
        if (this.container && !this.container.destroyed) {
            this.container.destroy({ children: true });
        }
    }

    _destroyNameInputDom() {
        if (this._nameInputLoadingTicker) {
            this.game.app.ticker.remove(this._nameInputLoadingTicker);
            this._nameInputLoadingTicker = null;
        }
        if (this._nameInputFocusTimer) {
            clearTimeout(this._nameInputFocusTimer);
            this._nameInputFocusTimer = null;
        }
        if (this._nameInputViewportHandler) {
            if (window.visualViewport) {
                window.visualViewport.removeEventListener('resize', this._nameInputViewportHandler);
                window.visualViewport.removeEventListener('scroll', this._nameInputViewportHandler);
            }
            window.removeEventListener('resize', this._nameInputViewportHandler);
            this._nameInputViewportHandler = null;
        }
        const input = this._nameInputElement;
        if (!input) return;
        if (this._nameInputFocusHandler) input.removeEventListener('focus', this._nameInputFocusHandler);
        if (this._nameInputBlurHandler) input.removeEventListener('blur', this._nameInputBlurHandler);
        if (this._nameInputKeydownHandler) input.removeEventListener('keydown', this._nameInputKeydownHandler);
        if (input.parentNode) input.parentNode.removeChild(input);
        this._nameInputElement = null;
        this._nameInputFocusHandler = null;
        this._nameInputBlurHandler = null;
        this._nameInputKeydownHandler = null;
    }

    _consumePointerEvent(event) {
        if (event && typeof event.stopPropagation === 'function') {
            event.stopPropagation();
        }

        const nativeEvent = event && event.nativeEvent;
        if (!nativeEvent) return;
        if (typeof nativeEvent.stopImmediatePropagation === 'function') {
            nativeEvent.stopImmediatePropagation();
        } else if (typeof nativeEvent.stopPropagation === 'function') {
            nativeEvent.stopPropagation();
        }
        if (typeof nativeEvent.preventDefault === 'function') {
            nativeEvent.preventDefault();
        }
    }

    _blockDomFallback(duration = 360) {
        this._fallbackBlockedUntil = Math.max(this._fallbackBlockedUntil, performance.now() + duration);
    }

    shouldBlockDomFallback() {
        return !!(
            this._hofOverlay ||
            this._nameInputOverlay ||
            performance.now() < this._fallbackBlockedUntil
        );
    }

    _suspendArcherLabLink() {
        const link = document.getElementById('archerlab-link');
        if (!link || this._archerLabLinkState) return;
        this._archerLabLinkState = {
            visibility: link.style.visibility,
            pointerEvents: link.style.pointerEvents,
        };
        link.style.visibility = 'hidden';
        link.style.pointerEvents = 'none';
    }

    _restoreArcherLabLink() {
        const link = document.getElementById('archerlab-link');
        if (!link || !this._archerLabLinkState) return;
        link.style.visibility = this._archerLabLinkState.visibility;
        link.style.pointerEvents = this._archerLabLinkState.pointerEvents;
        this._archerLabLinkState = null;
    }

    // ── HUD Visibility Toggle ──
    showGameHUD() {
        this.titleText.text = getText('gameTitle');
        this.hudBg.visible = true;
        this.titleText.visible = true;
        this.scoreLabelText.visible = true;
        this.scoreText.visible = true;
        this.bestText.visible = true;
        this.levelText.visible = true;
        this.levelBarBg.visible = true;
        this.levelBarFill.visible = true;
        this.levelBarGlow.visible = true;
        this.soundBtn.visible = true;
        this.homeBtn.visible = true;
        if (this.soundIconSprite) {
            this.soundBtn.visible = false;
            this.soundIconSprite.visible = true;
        }
        if (this.homeIconSprite) {
            this.homeBtn.visible = false;
            this.homeIconSprite.visible = true;
        }
        this._syncHudSoundButton();
        this._registerGameHudFallbackButtons();
    }

    hideGameHUD() {
        this.hudBg.visible = false;
        this.titleText.visible = false;
        this.scoreLabelText.visible = false;
        this.scoreText.visible = false;
        this.bestText.visible = false;
        this.levelText.visible = false;
        this.levelBarBg.visible = false;
        this.levelBarFill.visible = false;
        this.levelBarGlow.visible = false;
        this.soundBtn.visible = false;
        this.homeBtn.visible = false;
        if (this.soundIconSprite) this.soundIconSprite.visible = false;
        if (this.homeIconSprite) this.homeIconSprite.visible = false;
        this._activeButtons = [];
    }

    _getBadgeClearancePx(screenWidth, offsetX = 0, topY = 0) {
        if (typeof document === 'undefined') return 0;
        const badge = document.querySelector('archerlab-account-badge');
        const canvas = this.game && this.game.app && this.game.app.canvas;
        if (!badge || !canvas || badge.getAttribute('data-mode') !== 'floating') return 0;
        const b = badge.getBoundingClientRect();
        const c = canvas.getBoundingClientRect();
        if (!b || !c || b.width < 1 || b.height < 1) return 0;
        const panelRightVp = c.left + offsetX + screenWidth;
        const checkBottomVp = c.top + Math.max(54, topY);
        if (b.top > checkBottomVp || b.left >= panelRightVp - 4) return 0;
        return Math.max(0, Math.ceil(panelRightVp - b.left + 10));
    }

    resize(screenWidth, scoreAreaHeight, padding, offsetX = 0) {
        this._lastHudMetrics = [screenWidth, scoreAreaHeight, padding, offsetX];
        this.container.x = offsetX;
        const centerX = screenWidth / 2;

        // ── Panel geometry ──
        const hudX = padding;
        const hudY = Math.max(4, padding * 0.4);
        const hudW = Math.max(1, screenWidth - padding * 2);
        const compact = screenWidth < 520;
        const hudH = Math.max(compact ? 78 : 72, scoreAreaHeight - hudY - 4);

        // Inner padding so contents stay clear of the asset border / corner brackets
        const innerPadX = compact ? Math.max(24, hudW * 0.07) : Math.max(28, hudW * 0.075);
        const innerPadTop = Math.max(16, hudH * 0.2);
        const innerPadBottom = compact ? Math.max(5, hudH * 0.07) : Math.max(10, hudH * 0.16);
        const innerLeft = hudX + innerPadX;
        const innerRight = hudX + hudW - innerPadX;
        const innerTop = hudY + innerPadTop;
        const innerBottom = hudY + hudH - innerPadBottom;

        if (this.hudBg) {
            const oldHud = this.hudBg.removeChildren();
            oldHud.forEach(c => c.destroy({ children: true }));
            const shadow = new PIXI.Graphics();
            shadow.roundRect(hudX, hudY + 4, hudW, hudH, 18)
                  .fill({ color: THEME.shadow, alpha: 0.32 });
            this.hudBg.addChild(shadow);

            const panel = new PIXI.Graphics();
            panel.roundRect(hudX, hudY, hudW, hudH, 20)
                .fill({ color: 0x0d1c33, alpha: 0.96 });
            this.hudBg.addChild(panel);

            const line = new PIXI.Graphics();
            line.roundRect(hudX, hudY, hudW, hudH, 18)
                .stroke({ width: 1, color: 0x547f9b, alpha: 0.5 });
            line.roundRect(hudX + 10, hudY + 6, Math.max(1, hudW - 20), 3, 2)
                .fill({ color: THEME.secondary, alpha: compact ? 0.16 : 0.22 });
            this.hudBg.addChild(line);
        }

        // ── Title (top-center, inside panel) ──
        this.titleText.style.fontSize = Math.max(14, Math.min(compact ? 17 : 18, screenWidth * 0.043));
        this.titleText.position.set(centerX, innerTop);

        const titleBottom = innerTop + this.titleText.height;
        const row2Y = titleBottom + Math.max(4, hudH * 0.06);

        // ── Score block (left) ──
        const scoreX = innerLeft;
        this.scoreLabelText.style.fontSize = Math.max(8, Math.min(11, screenWidth * 0.024));
        this.scoreLabelText.position.set(scoreX, row2Y);
        this.scoreText.style.fontSize = Math.max(18, Math.min(compact ? 25 : 22, screenWidth * 0.062));
        const scoreNumberY = row2Y + this.scoreLabelText.height + 5;
        this.scoreText.position.set(scoreX, scoreNumberY);

        const badgeInset = this._getBadgeClearancePx(screenWidth, offsetX, innerTop + 36);
        const safeRight = badgeInset > 0
            ? Math.max(centerX + (this.titleText.width * 0.5) + 12, Math.min(innerRight, screenWidth - badgeInset))
            : innerRight;

        // ── Best / Level (right) ──
        this.bestText.style.fontSize = Math.max(10, Math.min(12, screenWidth * 0.03));
        this.bestText.position.set(safeRight, row2Y + this.bestText.height * 0.5);

        this.levelText.style.fontSize = Math.max(9, Math.min(11, screenWidth * 0.026));

        // ── Level bar (right, hugging the inner-bottom of panel) ──
        const barH = compact ? 4 : 3;
        const barW = Math.min(compact ? 132 : 110, hudW * 0.36);
        const barX = innerRight - barW;
        const barY = innerBottom - barH - 4;
        const levelY = barY + barH / 2;
        this.levelText.position.set(barX - 8, levelY);

        this.levelBarBg.clear();
        this.levelBarBg.roundRect(barX, barY, barW, barH, barH / 2).fill({ color: THEME.secondaryDp, alpha: 0.56 });

        this._levelBarX = barX;
        this._levelBarY = barY;
        this._levelBarW = barW;
        this._levelBarH = barH;

        // ── Sound button (top-right, clear of floating account badge) ──
        const soundButtonY = hudY + Math.max(8, innerPadTop * 0.5);
        this.soundBtn.style.fontSize = Math.max(18, Math.min(23, screenWidth * 0.052));
        this.soundBtn.position.set(safeRight, soundButtonY);

        // ── Back chevron (top-left, inside panel) ──
        const homeButtonY = hudY + Math.max(4, innerPadTop * 0.3);
        this.homeBtn.style.fontSize = Math.max(21, Math.min(27, screenWidth * 0.062));
        this.homeBtn.position.set(innerLeft, homeButtonY);

        const hudIconSize = Math.max(24, Math.min(32, screenWidth * 0.07));
        if (this.soundIconSprite) {
            this.soundIconSprite.width = hudIconSize;
            this.soundIconSprite.height = hudIconSize;
            this.soundIconSprite.position.set(safeRight, soundButtonY);
            const st = this.soundIconSprite.texture;
            const sw = (st && st.width) || 96;
            const sh = (st && st.height) || 96;
            const padX = Math.max(0, (48 - hudIconSize) / 2) / Math.max(0.05, Math.abs(this.soundIconSprite.scale.x));
            const padY = Math.max(0, (48 - hudIconSize) / 2) / Math.max(0.05, Math.abs(this.soundIconSprite.scale.y));
            this.soundIconSprite.hitArea = new PIXI.Rectangle(-sw - padX, -padY, sw + padX * 2, sh + padY * 2);
        }
        if (this.homeIconSprite) {
            this.homeIconSprite.width = hudIconSize;
            this.homeIconSprite.height = hudIconSize;
            this.homeIconSprite.position.set(innerLeft, homeButtonY);
            const ht = this.homeIconSprite.texture;
            const hw = (ht && ht.width) || 96;
            const hh = (ht && ht.height) || 96;
            const padX = Math.max(0, (48 - hudIconSize) / 2) / Math.max(0.05, Math.abs(this.homeIconSprite.scale.x));
            const padY = Math.max(0, (48 - hudIconSize) / 2) / Math.max(0.05, Math.abs(this.homeIconSprite.scale.y));
            this.homeIconSprite.hitArea = new PIXI.Rectangle(-padX, -padY, hw + padX * 2, hh + padY * 2);
        }

        const hudHitSize = Math.max(48, hudIconSize + 24);
        this._hudHomeBounds = {
            x: innerLeft - 12,
            y: homeButtonY - 12,
            w: hudHitSize,
            h: hudHitSize,
        };
        this._hudSoundBounds = {
            x: safeRight - hudHitSize + 12,
            y: soundButtonY - 12,
            w: hudHitSize,
            h: hudHitSize,
        };
        this._hudHomeBounds.x += offsetX;
        this._hudSoundBounds.x += offsetX;
        this._registerGameHudFallbackButtons();
    }

    updateScore(score, bestScore) {
        const hadIncrease = score > this._targetScore;
        this._targetScore = score;
        if (!this._scoreAnimating) {
            this._scoreAnimating = true;
        }
        this.bestText.text = `BEST ${bestScore.toLocaleString()}`;
        const status = document.getElementById('game-status');
        if (status) status.textContent = `${getText('score')} ${score.toLocaleString()}, ${getText('best')} ${bestScore.toLocaleString()}`;

        // Score pulse effect on increase
        if (hadIncrease && this.scoreText && !this.scoreText.destroyed) {
            const txt = this.scoreText;
            this.game.effects.tweens.push({
                elapsed: 0,
                duration: 300,
                update(dt) {
                    if (txt.destroyed) return true;
                    this.elapsed += dt;
                    const t = Math.min(this.elapsed / this.duration, 1);
                    const scale = 1 + Math.sin(t * Math.PI) * 0.15 * (1 - t);
                    txt.scale.set(scale);
                    return t >= 1;
                }
            });
        }
    }

    updateLevel(level, progress) {
        this.levelText.text = `LV.${level}`;

        if (this.levelBarFill && this._levelBarW) {
            this.levelBarFill.clear();
            this.levelBarGlow.clear();
            const fillW = this._levelBarW * Math.min(1, progress);
            if (fillW > 0) {
                this.levelBarGlow.roundRect(this._levelBarX - 2, this._levelBarY - 2, fillW + 4, this._levelBarH + 4, this._levelBarH + 2)
                    .fill({ color: THEME.accent, alpha: 0.16 });
                this.levelBarFill.roundRect(this._levelBarX, this._levelBarY, fillW, this._levelBarH, this._levelBarH / 2)
                    .fill({ color: THEME.accent, alpha: 1 });
            }
        }
    }

    _updateScoreAnimation() {
        if (!this._scoreAnimating) return;

        const diff = this._targetScore - this._displayScore;
        if (Math.abs(diff) < 1) {
            this._displayScore = this._targetScore;
            this._scoreAnimating = false;
        } else {
            const step = Math.max(1, Math.ceil(Math.abs(diff) * 0.12));
            this._displayScore += diff > 0 ? step : -step;
        }

        this.scoreText.text = Math.round(this._displayScore).toLocaleString();
    }

    _clearTitleTweens() {
        if (!this.game || !this.game.effects || !Array.isArray(this.game.effects.tweens)) return;

        const currentTitleRoot = this.titleContainer;
        this.game.effects.tweens = this.game.effects.tweens.filter((tween) => {
            if (!tween || !tween._isTitleTween) return true;

            const root = tween._titleRoot;
            if (root && root !== currentTitleRoot && !root.destroyed) {
                this._destroyDynamicTree(root);
            }
            return false;
        });
    }

    _destroyDynamicTree(root) {
        if (!root || root.destroyed) return;

        if (Array.isArray(root.children)) {
            [...root.children].forEach((child) => this._destroyDynamicTree(child));
        }

        const isText = typeof PIXI !== 'undefined' && PIXI.Text && root instanceof PIXI.Text;
        if (isText) {
            root.destroy({ children: false, texture: true, textureSource: true, style: true });
        } else if (typeof PIXI !== 'undefined' && PIXI.Graphics && root instanceof PIXI.Graphics) {
            root.destroy({ children: false, context: true });
        } else {
            root.destroy({ children: false });
        }
    }

    _destroyTitleRoots(except = null) {
        const candidates = new Set();
        if (this.titleContainer) candidates.add(this.titleContainer);

        const stage = this.game && this.game.app && this.game.app.stage;
        if (stage && Array.isArray(stage.children)) {
            stage.children.forEach((child) => {
                if (child && child._blockpangTitleRoot) candidates.add(child);
            });
        }

        candidates.forEach((root) => {
            if (!root || root === except || root.destroyed) return;
            this._destroyDynamicTree(root);
        });

        if (except && !except.destroyed) {
            this.titleContainer = except;
        } else if (!except || (this.titleContainer && this.titleContainer.destroyed)) {
            this.titleContainer = null;
        }
    }

    clearOrphanTitleScreens({ keepCurrent = true } = {}) {
        this._destroyTitleRoots(keepCurrent ? this.titleContainer : null);
    }

    _fitTextToWidth(text, maxWidth, minSize = 10) {
        if (!text || text.destroyed) return;
        let size = Number(text.style.fontSize) || 14;
        while (text.width > maxWidth && size > minSize) {
            size -= 1;
            text.style.fontSize = size;
        }
    }

    _drawNeonButtonFrame(g, width, height, variant = 'ghost', hovered = false) {
        g.clear();

        const radius = Math.min(17, height * 0.32);
        const isPrimary = variant === 'primary';
        const isSecondary = variant === 'secondary';
        const isGold = variant === 'gold';
        const border = isGold ? THEME.gold : (isPrimary ? 0xa3f9e2 : 0x4b7295);
        const borderAlpha = hovered ? 0.9 : 0.6;
        const base = isPrimary ? 0x299c95 : 0x0f2038;
        const mid = isPrimary ? 0x73e8cb : (isSecondary ? 0x203c56 : 0x142840);

        g.roundRect(0, 7, width, height, radius + 3)
            .fill({ color: THEME.shadow, alpha: hovered ? 0.42 : 0.32 });
        g.roundRect(0, 0, width, height, radius)
            .fill({ color: base, alpha: isPrimary ? 1 : (hovered ? 0.96 : 0.9) });
        g.roundRect(1, 1, width - 2, height - 5, radius - 1)
            .fill({ color: mid, alpha: isPrimary ? (hovered ? 1 : 0.92) : (hovered ? 0.54 : 0.36) });
        g.roundRect(7, 5, width - 14, Math.max(7, height * 0.22), Math.max(5, radius - 5))
            .fill({ color: THEME.white, alpha: isPrimary ? (hovered ? 0.22 : 0.15) : (hovered ? 0.12 : 0.08) });
        g.roundRect(0, 0, width, height, radius)
            .stroke({ width: 1, color: border, alpha: borderAlpha });
    }

    _drawButtonIcon(g, icon, x, y, size, color, alpha = 1) {
        g.clear();
        if (!icon) return;

        if (icon === 'play') {
            g.moveTo(x + size * 0.32, y + size * 0.18)
                .lineTo(x + size * 0.78, y + size * 0.5)
                .lineTo(x + size * 0.32, y + size * 0.82)
                .closePath()
                .fill({ color, alpha });
            return;
        }

        if (icon === 'continue') {
            g.roundRect(x + size * 0.24, y + size * 0.18, size * 0.16, size * 0.64, 2)
                .fill({ color, alpha });
            g.moveTo(x + size * 0.5, y + size * 0.18)
                .lineTo(x + size * 0.82, y + size * 0.5)
                .lineTo(x + size * 0.5, y + size * 0.82)
                .closePath()
                .fill({ color, alpha });
            return;
        }

        if (icon === 'rank') {
            const barW = size * 0.17;
            const baseY = y + size * 0.82;
            const gap = size * 0.08;
            [0.38, 0.62, 0.48].forEach((barH, i) => {
                const bx = x + size * 0.2 + i * (barW + gap);
                g.roundRect(bx, baseY - size * barH, barW, size * barH, 2)
                    .fill({ color, alpha: alpha * (i === 1 ? 1 : 0.72) });
            });
            g.circle(x + size * 0.5, y + size * 0.16, size * 0.11)
                .fill({ color: THEME.gold, alpha });
            return;
        }

        if (icon === 'mail') {
            const ix = x + size * 0.12;
            const iy = y + size * 0.25;
            const iw = size * 0.76;
            const ih = size * 0.5;
            g.roundRect(ix, iy, iw, ih, 2)
                .stroke({ width: 1.7, color, alpha });
            g.moveTo(ix + 2, iy + 3)
                .lineTo(ix + iw * 0.5, iy + ih * 0.58)
                .lineTo(ix + iw - 2, iy + 3)
                .moveTo(ix + 2, iy + ih - 3)
                .lineTo(ix + iw * 0.36, iy + ih * 0.45)
                .moveTo(ix + iw - 2, iy + ih - 3)
                .lineTo(ix + iw * 0.64, iy + ih * 0.45)
                .stroke({ width: 1.4, color, alpha: alpha * 0.9 });
            return;
        }

        if (icon === 'close') {
            g.moveTo(x + size * 0.28, y + size * 0.28)
                .lineTo(x + size * 0.72, y + size * 0.72)
                .moveTo(x + size * 0.72, y + size * 0.28)
                .lineTo(x + size * 0.28, y + size * 0.72)
                .stroke({ width: 2.2, color, alpha });
            return;
        }

        if (icon === 'check') {
            g.moveTo(x + size * 0.22, y + size * 0.52)
                .lineTo(x + size * 0.42, y + size * 0.72)
                .lineTo(x + size * 0.8, y + size * 0.3)
                .stroke({ width: 2.4, color, alpha });
            return;
        }

        if (icon === 'skip') {
            g.moveTo(x + size * 0.34, y + size * 0.25)
                .lineTo(x + size * 0.62, y + size * 0.5)
                .lineTo(x + size * 0.34, y + size * 0.75)
                .moveTo(x + size * 0.62, y + size * 0.25)
                .lineTo(x + size * 0.9, y + size * 0.5)
                .lineTo(x + size * 0.62, y + size * 0.75)
                .stroke({ width: 2, color, alpha });
        }
    }

    _getButtonIconTextureKey(icon) {
        return {
            play: 'iconPlay',
            continue: 'iconContinue',
            rank: 'iconRank',
            mail: 'iconMail',
            close: 'iconClose',
            check: 'iconCheck',
            skip: 'iconSkip',
        }[icon] || null;
    }

    _makeNeonButton(parent, {
        x,
        y,
        width,
        height,
        label,
        variant = 'ghost',
        icon = null,
        fontSize = 14,
        minFontSize = 10,
        onPress,
        registerActive = false,
        hitPad = null,
    }) { var __oc0;
        const resolvedHitPad = hitPad == null
            ? ((typeof window !== 'undefined' && (((__oc0 = window.matchMedia) === null || __oc0 === void 0 ? void 0 : __oc0.call(window, '(pointer: coarse)').matches))) ? 12 : 8)
            : hitPad;
        const btn = new PIXI.Container();
        btn.position.set(x, y);
        btn.eventMode = 'static';
        btn.cursor = 'pointer';
        btn.hitArea = new PIXI.Rectangle(
            -resolvedHitPad,
            -resolvedHitPad,
            width + resolvedHitPad * 2,
            height + resolvedHitPad * 2
        );

        const bg = new PIXI.Graphics();
        btn.addChild(bg);

        const iconTextureKey = this._getButtonIconTextureKey(icon);
        const iconTexture = iconTextureKey && icon !== 'play' ? getBlockpangTexture(iconTextureKey) : null;
        const iconG = icon
            ? (iconTexture ? new PIXI.Sprite(iconTexture) : new PIXI.Graphics())
            : null;
        const iconIsSprite = !!(iconG && iconTexture);
        if (iconG) {
            iconG.eventMode = 'none';
            if (iconIsSprite) iconG.anchor.set(0.5);
            btn.addChild(iconG);
        }

        const textColor = variant === 'primary' ? 0x103b42 : THEME.inkStrong;
        const txt = new PIXI.Text({
            text: label,
            style: {
                fontFamily: FONT_BODY,
                fontSize,
                fill: textColor,
                fontWeight: variant === 'ghost' ? '700' : '800',
                letterSpacing: variant === 'ghost' ? 0.2 : 0.8,
                dropShadow: {
                    color: variant === 'primary' ? THEME.shadow : THEME.secondary,
                    blur: variant === 'primary' ? 4 : 3,
                    distance: variant === 'primary' ? 1 : 0,
                    alpha: 0,
                },
            },
        });
        txt.anchor.set(0.5, 0.5);
        txt.eventMode = 'none';
        btn.addChild(txt);

        const iconSize = icon ? Math.min(height * 0.43, width < 150 ? 15 : 20) : 0;
        const iconX = icon ? Math.max(15, Math.min(28, width * 0.095)) : 0;
        const leftPad = icon ? iconX + iconSize + Math.max(8, width * 0.03) : 18;
        const rightPad = 18;
        const textMax = Math.max(40, width - leftPad - rightPad);
        txt.position.set(icon ? leftPad + textMax / 2 : width / 2, height / 2 - 1);
        this._fitTextToWidth(txt, textMax, minFontSize);

        const draw = (hovered = false) => {
            this._drawNeonButtonFrame(bg, width, height, variant, hovered);
            if (iconG) {
                const iconColor = variant === 'primary' ? 0x103b42 : (variant === 'gold' ? THEME.gold : THEME.secondary);
                const iconAlpha = hovered ? 1 : 0.88;
                if (iconIsSprite) {
                    iconG.width = iconSize * 1.28;
                    iconG.height = iconSize * 1.28;
                    iconG.position.set(iconX + iconSize * 0.5, height / 2);
                    iconG.alpha = iconAlpha;
                    iconG.tint = 0xFFFFFF;
                } else {
                    this._drawButtonIcon(
                        iconG,
                        icon,
                        iconX,
                        (height - iconSize) / 2,
                        iconSize,
                        iconColor,
                        iconAlpha
                    );
                }
            }
        };
        draw(false);

        btn.on('pointerover', () => draw(true));
        btn.on('pointerout',  () => draw(false));

        let lastFire = 0;
        let pressHandled = false;
        const fire = (event) => {
            this._consumePointerEvent(event);
            const now = performance.now();
            if (now - lastFire < 280) return;
            lastFire = now;
            if (onPress) onPress();
        };
        // pointerdown fires the action; the tap of that same press is only a
        // fallback. On slow devices pointerup can arrive after the 280 ms
        // debounce, so a handled press must not fire a second time.
        btn.on('pointerdown', (event) => {
            const before = lastFire;
            fire(event);
            pressHandled = lastFire !== before;
        });
        btn.on('pointertap', (event) => {
            if (pressHandled) {
                pressHandled = false;
                this._consumePointerEvent(event);
                return;
            }
            fire(event);
        });
        parent.addChild(btn);

        if (registerActive) {
            this._activeButtons.push({
                x: x - resolvedHitPad,
                y: y - resolvedHitPad,
                w: width + resolvedHitPad * 2,
                h: height + resolvedHitPad * 2,
                action: fire,
            });
        }

        return { btn, txt, bg, icon: iconG, width, height };
    }

    // ══════════════════════════════════════
    // ══  TITLE SCREEN
    // ══════════════════════════════════════
    showTitleScreen() { var __oc1, __oc2, __oc3, __oc4;
        // Resize rebuilds this screen on top of the stage. Mobile browser chrome
        // often resizes on the same tap that opens rankings, which buried the
        // overlay and then ignored every later tap.
        const rankingWasOpen = !!(this._hofOverlay && !this._hofOverlay.destroyed);
        if (rankingWasOpen) this._closeHallOfFame();

        this._clearTitleTweens();
        this._destroyTitleRoots();
        this._titleRefs = null;

        const container = new PIXI.Container();
        container._blockpangTitleRoot = true;
        container._blockpangTitleSerial = ++this._titleSerial;
        container.eventMode = 'static';
        const w = this.game.app.screen.width;
        const h = this.game.app.screen.height;
        container.hitArea = new PIXI.Rectangle(0, 0, w, h);

        const titleBase = new PIXI.Graphics();
        titleBase.rect(0, 0, w, h).fill({ color: 0x080e25 });
        container.addChild(titleBase);

        const splitTitle = w >= 480 && w > h * 1.12;
        const compositionW = Math.min(w - 64, 1120);
        const compositionLeft = (w - compositionW) / 2;
        const centerX = splitTitle ? compositionLeft + compositionW * 0.23 : w / 2;
        const isSmall = w < 380;
        const isLandscape = w > h * 1.08;
        const isShort = h < 640;
        const sc = isSmall ? 0.9 : 1;
        const uiScale = isLandscape
            ? Math.min(1.45, Math.max(1, Math.min(w / 1280, h / 720)))
            : Math.min(1.22, Math.max(1, w / 430));

        const splashTexture = getBlockpangTexture('titleBackdropClean');
        if (splashTexture) {
            const splash = new PIXI.Sprite(splashTexture);
            const tw = splashTexture.width || (((__oc1 = splashTexture.orig) === null || __oc1 === void 0 ? void 0 : __oc1.width)) || 1;
            const th = splashTexture.height || (((__oc2 = splashTexture.orig) === null || __oc2 === void 0 ? void 0 : __oc2.height)) || 1;
            const scale = Math.max(w / tw, h / th);
            splash.anchor.set(0.5);
            splash.scale.set(scale);
            splash.position.set(w / 2, h * 0.5);
            splash.alpha = 0.42;
            container.addChild(splash);
        }

        const artGrade = new PIXI.Graphics();
        artGrade.rect(0, 0, w, h).fill({ color: THEME.bgDeep, alpha: splashTexture ? 0.1 : 0.24 });
        // A continuous tint avoids visible horizontal bands behind the artwork.
        artGrade.rect(0, 0, w, h).fill({ color: 0x080e25, alpha: 0.36 });
        for (let x = 36; x < w; x += 42) {
            for (let y = 36; y < h; y += 42) {
                artGrade.circle(x, y, 0.7).fill({ color: THEME.inkMuted, alpha: 0.13 });
            }
        }
        container.addChild(artGrade);

        const cinematicFrame = new PIXI.Graphics();
        const framePad = Math.max(10, Math.min(18, w * 0.018));
        const frameCorner = Math.max(18, Math.min(34, w * 0.035));
        cinematicFrame.rect(framePad, framePad, w - framePad * 2, h - framePad * 2)
            .stroke({ width: 1, color: THEME.secondary, alpha: 0.14 });
        [
            [framePad, framePad, 1, 1],
            [w - framePad, framePad, -1, 1],
            [framePad, h - framePad, 1, -1],
            [w - framePad, h - framePad, -1, -1],
        ].forEach(([x, y, sx, sy]) => {
            cinematicFrame.moveTo(x, y + sy * frameCorner)
                .lineTo(x, y)
                .lineTo(x + sx * frameCorner, y)
                .stroke({ width: 2, color: THEME.secondary, alpha: 0.64 });
        });
        container.addChild(cinematicFrame);

        // ── Small decorative block pictogram (a few stacked pieces above logo) ──
        const deco = new PIXI.Graphics();
        const dcs = Math.max(10, Math.min(14, w * 0.03));   // deco-cell size
        const dcGap = 2;
        // Layout: three small pieces side by side, each a 2x2, 1x2, 2x1
        const decoColors = [THEME.secondary, THEME.gold, THEME.accent];
        const pieces = [
            [[1,1],[1,0]],
            [[1],[1],[1]],
            [[1,1],[0,1]],
        ];
        let dx = 0;
        const pieceGap = dcs * 0.8;
        pieces.forEach((shape, pi) => {
            const pw = shape[0].length * (dcs + dcGap);
            shape.forEach((row, ri) => {
                row.forEach((v, ci) => {
                    if (!v) return;
                    deco.roundRect(dx + ci * (dcs + dcGap), ri * (dcs + dcGap), dcs, dcs, 3)
                        .fill({ color: decoColors[pi], alpha: 0.9 });
                });
            });
            dx += pw + pieceGap;
        });
        // total deco width for centering
        const decoW = dx - pieceGap;
        const decoY = h * (isLandscape ? 0.13 : 0.145) - dcs;
        deco.position.set(centerX - decoW / 2, decoY);
        deco.visible = false;
        container.addChild(deco);

        // ── Logo: "블럭팡" / 한글/영문 반응 ──
        const logoFontSize = splitTitle
            ? Math.min(104, compositionW * 0.11, h * (h < 560 ? 0.14 : 0.19))
            : Math.min(78, w * 0.18, h * 0.105);
        const logo = new PIXI.Text({
            text: getText('gameTitle'),
            style: {
                fontFamily: FONT_BODY,
                fontSize: logoFontSize,
                fill: THEME.inkStrong,
                fontWeight: '900',
                letterSpacing: -1,
                stroke: { color: 0x18345b, width: Math.max(2, logoFontSize * 0.025) },
                dropShadow: { color: THEME.secondaryDp, blur: 0, distance: 4, angle: Math.PI / 2, alpha: 0.65 },
            },
        });
        logo.anchor.set(0.5, 0.5);
        logo.position.set(centerX, splitTitle ? Math.max(78, h * (h < 560 ? 0.25 : 0.32)) : Math.max(106, h * 0.17));
        this._fitTextToWidth(logo, splitTitle ? compositionW * 0.45 : w * 0.88, 28);

        const logoPlateW = Math.min(w * 0.86, Math.max(250, logo.width + 76));
        const logoPlateH = Math.max(70, logo.height + 26);
        const logoPlate = new PIXI.Graphics();
        logoPlate.roundRect(centerX - logoPlateW / 2, logo.y - logoPlateH / 2 + 5, logoPlateW, logoPlateH, 22)
            .fill({ color: THEME.shadow, alpha: 0.34 });
        logoPlate.roundRect(centerX - logoPlateW / 2, logo.y - logoPlateH / 2, logoPlateW, logoPlateH, 22)
            .fill({ color: THEME.surface, alpha: 0.52 });
        logoPlate.roundRect(centerX - logoPlateW / 2 + 6, logo.y - logoPlateH / 2 + 5, logoPlateW - 12, Math.max(12, logoPlateH * 0.24), 16)
            .fill({ color: THEME.white, alpha: 0.08 });
        logoPlate.roundRect(centerX - logoPlateW / 2, logo.y - logoPlateH / 2, logoPlateW, logoPlateH, 22)
            .stroke({ width: 1.8, color: THEME.secondary, alpha: 0.74 });
        logoPlate.visible = false;
        container.addChild(logoPlate);
        container.addChild(logo);

        // ── Subtitle ──
        const subtitle = new PIXI.Text({
            text: getText('blockPuzzle'),
            style: {
                fontFamily: FONT_BODY,
                fontSize: Math.min(13 * uiScale, w * 0.031) * sc,
                fill: THEME.goldSoft,
                fontWeight: '800',
                letterSpacing: 1.4,
                dropShadow: { color: THEME.shadow, blur: 4, distance: 1, alpha: 0.45 },
            },
        });
        subtitle.anchor.set(0.5, 0);
        subtitle.position.set(centerX, logo.y + logo.height * 0.5 + 8);
        container.addChild(subtitle);

        const edition = new PIXI.Text({
            text: 'THE BLOCK ARCADE',
            style: { fontFamily: FONT_BODY, fontSize: splitTitle ? 11 : 9, fill: THEME.secondary, fontWeight: '700', letterSpacing: 3 },
        });
        edition.anchor.set(0.5, 1);
        edition.position.set(centerX, logo.y - logo.height * 0.5 - 14);
        edition.visible = h >= 640;
        container.addChild(edition);

        const titleTagline = new PIXI.Text({
            text: getText('titleTagline'),
            style: { fontFamily: FONT_BODY, fontSize: splitTitle ? Math.min(16, h * 0.035) : 13,
                fill: THEME.inkMuted, fontWeight: '500', align: 'center', lineHeight: splitTitle ? 25 : 21 },
        });
        titleTagline.anchor.set(0.5, 0);
        titleTagline.position.set(centerX, subtitle.y + subtitle.height + 16);
        this._fitTextToWidth(titleTagline, splitTitle ? compositionW * 0.42 : w * 0.86, 10);
        container.addChild(titleTagline);
        if (splitTitle && h < 560) titleTagline.visible = false;
        if (splitTitle && h < 350) subtitle.visible = false;

        // ── Best Score pill ──
        const bestScore = this.game.scoreManager.bestScore;
        let bestText = null;
        if (bestScore > 0 && !(splitTitle && h < 560)) {
            const bestLabel = `${getText('best')}  ${bestScore.toLocaleString()}`;
            bestText = new PIXI.Text({
                text: bestLabel,
                style: {
                    fontFamily: FONT_BODY,
                    fontSize: Math.min(13 * uiScale, w * 0.033) * sc,
                    fill: THEME.gold,
                    fontWeight: '600',
                    letterSpacing: 1,
                },
            });
            bestText.anchor.set(0.5, 0);

            // Pill background (draw first, measure after)
            const padX = 14, padY = 6;
            const pillW = bestText.width + padX * 2;
            const pillH = bestText.height + padY * 2;
            const pillY = titleTagline.y + titleTagline.height + 12;
            const pill = new PIXI.Graphics();
            pill.roundRect(centerX - pillW / 2, pillY, pillW, pillH, pillH / 2)
                .fill({ color: THEME.surface });
            pill.roundRect(centerX - pillW / 2, pillY, pillW, pillH, pillH / 2)
                .stroke({ width: 1, color: THEME.goldSoft, alpha: 1 });
            container.addChild(pill);

            bestText.position.set(centerX, pillY + padY);
            container.addChild(bestText);
        }

        // ── Buttons ──
        const hasSave = Game.hasSavedGame();
        const btnW = splitTitle ? Math.min(360, compositionW * 0.42) : Math.min(w * 0.82, 360);
        const btnH = Math.min(60, Math.max(46, h * 0.067));
        const actionGap = Math.max(12, Math.min(18, h * 0.022));
        const smallBtnH = 44;
        const safeBottom = Math.max(18, Math.min(32, h * 0.03));
        const actionStackH = hasSave
            ? btnH * 2 + actionGap + smallBtnH + 32
            : btnH + smallBtnH + 52;
        const actionTop = splitTitle
            ? Math.min(h - safeBottom - actionStackH, h * 0.58)
            : h - safeBottom - actionStackH;
        const startBtnY = hasSave ? actionTop + btnH + actionGap : actionTop + 18;
        const btnX = centerX - btnW / 2;

        // ── Playable concept preview: the real board frame and block tiles ──
        // It occupies only the measured gap between the title and first action,
        // so saved-game layouts and short screens cannot overlap it.
        let heroArt = null;
        const firstActionY = hasSave ? startBtnY - btnH - actionGap : startBtnY;
        const titleContentBottom = bestText
            ? bestText.y + bestText.height + 12
            : titleTagline.y + titleTagline.height + 10;
        const heroAvailableH = firstActionY - titleContentBottom - 24;
        const isShortLandscape = isLandscape && h < 500;
        if (splitTitle || (!isShortLandscape && heroAvailableH >= 92)) {
            const heroMaxByViewport = isLandscape
                ? Math.min(w * 0.2, h * 0.3, 286 * uiScale)
                : Math.min(w * 0.55, h * 0.3, 308 * uiScale);
            const heroSize = splitTitle
                ? Math.min(compositionW * 0.49, h * 0.70, 520)
                : Math.max(92, Math.min(w * 0.65, heroAvailableH, 350));
            heroArt = new PIXI.Container();
            heroArt._blockpangTitleHero = true;
            heroArt._blockpangTitleHeroSize = heroSize;
            heroArt.position.set(splitTitle ? compositionLeft + compositionW * 0.75 : centerX,
                splitTitle ? h * 0.52 : titleContentBottom + 12 + heroAvailableH / 2);
            heroArt.eventMode = 'none';

            const heroGlow = new PIXI.Graphics();
            heroGlow.circle(0, 0, heroSize * 0.46)
                .fill({ color: THEME.secondary, alpha: 0.09 });
            heroGlow.circle(0, 0, heroSize * 0.38)
                .fill({ color: THEME.accent, alpha: 0.045 });
            heroArt.addChild(heroGlow);

            const boardTexture = getBlockpangTexture('boardPanel');
            if (boardTexture) {
                const board = new PIXI.Sprite(boardTexture);
                board.anchor.set(0.5);
                board.width = heroSize;
                board.height = heroSize;
                board.alpha = 0.92;
                heroArt.addChild(board);
                const boardMask = new PIXI.Graphics();
                const edge = heroSize * 0.025;
                boardMask.roundRect(-heroSize / 2 + edge, -heroSize / 2 + edge,
                    heroSize - edge * 2, heroSize - edge * 2, heroSize * 0.06).fill(0xffffff);
                heroArt.addChild(boardMask);
                board.mask = boardMask;
            } else {
                const board = new PIXI.Graphics();
                board.roundRect(-heroSize / 2, -heroSize / 2, heroSize, heroSize, heroSize * 0.08)
                    .fill({ color: THEME.surface, alpha: 0.86 });
                board.roundRect(-heroSize / 2, -heroSize / 2, heroSize, heroSize, heroSize * 0.08)
                    .stroke({ width: 3, color: THEME.secondary, alpha: 0.72 });
                heroArt.addChild(board);
            }

            const tileSize = Math.max(14, heroSize * 0.125);
            const tileStep = tileSize * 1.04;
            const tileSpecs = [
                ['blockTile0', -2.0, -1.7], ['blockTile0', -1.2, -1.7], ['blockTile0', -2.0, -0.9],
                ['blockTile7', -0.35, -0.2], ['blockTile7', 0.45, -0.2], ['blockTile7', 1.25, -0.2], ['blockTile7', 0.45, 0.6],
                ['blockTile3', 1.15, 1.45], ['blockTile3', 1.95, 1.45], ['blockTile3', 1.95, 0.65],
            ];
            tileSpecs.forEach(([textureKey, gridX, gridY], index) => {
                const texture = getBlockpangTexture(textureKey);
                if (!texture) return;
                const tile = new PIXI.Sprite(texture);
                tile.anchor.set(0.5);
                tile.width = tileSize;
                tile.height = tileSize;
                tile.position.set(gridX * tileStep, gridY * tileStep);
                tile.alpha = 0.94;
                tile.rotation = index % 3 === 0 ? -0.012 : (index % 3 === 1 ? 0.01 : 0);
                heroArt.addChild(tile);
            });

            const sparkleTexture = getBlockpangTexture('effectStar') || getBlockpangTexture('effectSparkle');
            if (sparkleTexture) {
                [[-0.34, 0.28, 0.075], [0.32, -0.31, 0.055], [0.1, 0.36, 0.045]].forEach(([x, y, size]) => {
                    const sparkle = new PIXI.Sprite(sparkleTexture);
                    sparkle.anchor.set(0.5);
                    sparkle.position.set(heroSize * x, heroSize * y);
                    sparkle.width = heroSize * size;
                    sparkle.height = heroSize * size;
                    sparkle.alpha = 0.8;
                    heroArt.addChild(sparkle);
                });
            }
            container.addChild(heroArt);
        }

        this._activeButtons = [];

        const makeTitleButton = (x, y, width, height, label, variant, action, icon = null) => {
            return this._makeNeonButton(container, {
                x,
                y,
                width,
                height,
                label,
                variant,
                icon,
                fontSize: variant === 'ghost'
                    ? Math.min(13 * uiScale, width * 0.09) * sc
                    : Math.min(22 * uiScale, width * 0.064),
                minFontSize: variant === 'ghost' ? 10 : 13,
                onPress: action,
                registerActive: true,
            });
        };

        // Continue (if saved)
        let resumeBtn = null, resumeBtnText = null;
        if (hasSave) {
            const savedScore = Game.getSavedScore();
            const resumeBtnY = startBtnY - btnH - actionGap;
            const resumeLabel = savedScore > 0
                ? `${getText('continueGame')}  -  ${savedScore.toLocaleString()}`
                : getText('continueGame');
            const r = makeTitleButton(
                btnX, resumeBtnY, btnW, btnH, resumeLabel, 'secondary',
                () => { this.game.sound.ensureContext(); this.game.startGame(true); },
                'continue'
            );
            resumeBtn = r.btn; resumeBtnText = r.txt;
        }

        // Start (primary)
        const s = makeTitleButton(
            btnX, startBtnY, btnW, btnH, getText('gameStart'), 'primary',
            () => { this.game.sound.ensureContext(); this.game.startGame(false); },
            'play'
        );
        const startBtn = s.btn, startBtnText = s.txt;

        // ── Bottom Row: Hall of Fame + Contact (ghost buttons) ──
        const gap = 12;
        const bottomY = startBtnY + btnH + Math.max(18, h * 0.024);
        const smallBtnW = (btnW - gap) / 2;

        const hofBtn = makeTitleButton(btnX, bottomY, smallBtnW, smallBtnH, getText('hallOfFame'), 'ghost',
            () => this.showHallOfFame(), 'rank');
        const contactBtn = makeTitleButton(btnX + smallBtnW + gap, bottomY, smallBtnW, smallBtnH, getText('contact'), 'ghost',
            () => window.open('mailto:contact@archerlab.dev', '_blank'), 'mail');

        const panelPadX = Math.max(16, btnW * 0.06);
        const panelPadTop = hasSave ? 14 : 12;
        const panelX = btnX - panelPadX;
        const panelY = (resumeBtn ? resumeBtn.y : startBtn.y) - panelPadTop;
        const panelW = btnW + panelPadX * 2;
        const panelH = bottomY + smallBtnH - panelY + 18;
        const actionPanel = new PIXI.Graphics();
        actionPanel.roundRect(panelX, panelY + 8, panelW, panelH, 24)
            .fill({ color: THEME.shadow, alpha: 0.34 });
        actionPanel.roundRect(panelX, panelY, panelW, panelH, 24)
            .fill({ color: THEME.surface, alpha: 0.46 });
        actionPanel.roundRect(panelX + 8, panelY + 7, panelW - 16, Math.max(16, panelH * 0.24), 18)
            .fill({ color: THEME.white, alpha: 0.055 });
        actionPanel.roundRect(panelX, panelY, panelW, panelH, 24)
            .stroke({ width: 1, color: THEME.inkMuted, alpha: 0.22 });
        container.addChild(actionPanel);
        container.setChildIndex(actionPanel, Math.max(0, container.children.indexOf(resumeBtn || startBtn)));

        // ── Language chip (top-left pill) ──
        // ArcherLab HTML 링크(상단 중앙)와 세로 중앙선을 정확히 맞추기 위해
        // 링크의 실제 getBoundingClientRect()를 읽어 그대로 반영한다.
        // 하드코딩 픽셀값은 폰트/DPI/뷰포트에 따라 1-2px씩 어긋나 시각적 misalignment 발생.
        const SHORT_LANG_LABELS = { ko: 'KO', en: 'EN', ja: 'JA' };
        const archLinkEl = document.getElementById('archerlab-link');
        const archRect = archLinkEl ? archLinkEl.getBoundingClientRect() : null;
        const cRect = this.game && this.game.app && this.game.app.canvas ? this.game.app.canvas.getBoundingClientRect() : null;
        const canvasTop = cRect ? cRect.top : 0;
        const canvasLeft = cRect ? cRect.left : 0;
        const compactTopBar = w <= 420;
        const langLabel = compactTopBar
            ? (SHORT_LANG_LABELS[currentLang] || 'KO')
            : (LANG_LABELS[currentLang] || '한국어');
        const langBtnH = Math.round(archRect ? Math.max(34, Math.min(44, archRect.height)) : (w <= 520 ? 36 : 40));
        const langFontSize = compactTopBar ? 11 : Math.max(11, Math.min(12, w * 0.03)) * sc;
        const langY = archRect ? Math.max(8, Math.round(archRect.top - canvasTop)) : 12;
        const langX = archRect && archRect.width > 1
            ? Math.round((archRect.right - canvasLeft) + (w <= 400 ? 6 : 10))
            : (w <= 400 ? 96 : 126);
        const rightClear = this._getBadgeClearancePx(w, 0, langY + langBtnH + 12) || 12;
        const soundSize = langBtnH;
        const maxLangW = Math.max(58, (w - rightClear - soundSize - 8) - langX);
        const langBtnW = Math.min(compactTopBar ? 68 : 110, maxLangW);
        const showLangIcon = !compactTopBar && langBtnW >= 96;

        // 작은 화면에서 언어 버튼과 겹치면 로고 위 문구 숨김
        const editionHalfW = edition.width / 2;
        const editionTouchesLang = edition.y - edition.height < langY + langBtnH + 4
            && edition.x - editionHalfW < langX + langBtnW + 4
            && edition.x + editionHalfW > langX - 4;
        if (editionTouchesLang) edition.visible = false;

        const langTrigger = new PIXI.Graphics();
        langTrigger.roundRect(0, 3, langBtnW, langBtnH, langBtnH / 2)
                   .fill({ color: THEME.shadow, alpha: 0.22 });
        langTrigger.roundRect(0, 0, langBtnW, langBtnH, langBtnH / 2)
                   .fill({ color: THEME.surface, alpha: 0.82 });
        langTrigger.roundRect(2, 2, langBtnW - 4, langBtnH - 5, Math.max(8, langBtnH / 2 - 2))
                   .fill({ color: THEME.surfaceAlt, alpha: 0.28 });
        langTrigger.roundRect(0, 0, langBtnW, langBtnH, langBtnH / 2)
                   .stroke({ width: 1.5, color: THEME.secondary, alpha: 0.76 });
        langTrigger.position.set(langX, langY);
        langTrigger.eventMode = 'static';
        langTrigger.cursor = 'pointer';
        langTrigger.hitArea = new PIXI.Rectangle(-4, -4, langBtnW + 8, langBtnH + 8);
        container.addChild(langTrigger);

        const langTriggerText = new PIXI.Text({
            text: `${langLabel}  ▾`,
            style: {
                fontFamily: FONT_BODY,
                fontSize: langFontSize,
                fill: THEME.inkStrong,
                fontWeight: '700',
            },
        });
        langTriggerText.anchor.set(0.5, 0.5);
        langTriggerText.position.set(langBtnW / 2, langBtnH / 2);
        langTrigger.addChild(langTriggerText);
        const langIconTexture = showLangIcon ? getBlockpangTexture('iconLanguage') : null;
        if (langIconTexture) {
            const langIcon = new PIXI.Sprite(langIconTexture);
            langIcon.anchor.set(0.5);
            langIcon.eventMode = 'none';
            langIcon.width = 19;
            langIcon.height = 19;
            langIcon.position.set(20, langBtnH / 2);
            langTrigger.addChild(langIcon);
            langTriggerText.position.set(langBtnW / 2 + 10, langBtnH / 2);
        }

        // Dropdown items
        const dropdownContainer = new PIXI.Container();
        dropdownContainer.visible = false;
        container.addChild(dropdownContainer);

        const dismissBg = new PIXI.Graphics();
        dismissBg.rect(0, 0, w, h).fill({ color: 0x000000, alpha: 0.01 });
        dismissBg.eventMode = 'static';
        dropdownContainer.addChild(dismissBg);

        let dropdownOpen = false;
        const langItems = [
            { code: 'ko', label: '한국어' },
            { code: 'en', label: 'English' },
            { code: 'ja', label: '日本語' },
        ];

        langItems.forEach((lang, i) => {
            const iy = langY + langBtnH + 4 + i * (langBtnH + 3);
            const isActive = lang.code === currentLang;

            const itemBg = new PIXI.Graphics();
            itemBg.roundRect(0, 2, langBtnW, langBtnH, langBtnH / 2)
                  .fill({ color: THEME.shadow, alpha: 0.2 });
            itemBg.roundRect(0, 0, langBtnW, langBtnH, langBtnH / 2)
                  .fill({ color: isActive ? THEME.accent : THEME.surface, alpha: isActive ? 0.96 : 0.88 });
            itemBg.roundRect(0, 0, langBtnW, langBtnH, langBtnH / 2)
                  .stroke({ width: 1.5, color: isActive ? THEME.secondary : THEME.secondary, alpha: isActive ? 0.78 : 0.62 });
            itemBg.position.set(langX, iy);
            itemBg.eventMode = 'static';
            itemBg.cursor = 'pointer';
            dropdownContainer.addChild(itemBg);

            const itemText = new PIXI.Text({
                text: lang.label,
                style: {
                    fontFamily: FONT_BODY,
                    fontSize: langFontSize,
                    fill: isActive ? THEME.white : THEME.inkStrong,
                    fontWeight: '700',
                },
            });
            itemText.anchor.set(0.5, 0.5);
            itemText.position.set(langBtnW / 2, langBtnH / 2);
            itemBg.addChild(itemText);

            itemBg.on('pointerover', () => { if (!isActive) itemBg.alpha = 0.85; });
            itemBg.on('pointerout',  () => { itemBg.alpha = 1; });
            itemBg.on('pointerdown', () => {
                if (lang.code !== currentLang) {
                    setLanguage(lang.code);
                    this.showTitleScreen();
                } else {
                    closeDropdown();
                }
            });
        });

        const openDropdown  = () => { dropdownOpen = true;  dropdownContainer.visible = true; };
        const closeDropdown = () => { dropdownOpen = false; dropdownContainer.visible = false; };

        langTrigger.on('pointerover', () => { langTrigger.alpha = 0.85; });
        langTrigger.on('pointerout',  () => { langTrigger.alpha = 1; });
        langTrigger.on('pointerdown', () => { dropdownOpen ? closeDropdown() : openDropdown(); });
        dismissBg.on('pointerdown', closeDropdown);

        const langBtn = { btn: langTrigger, txt: langTriggerText };

        // ── Top-right sound toggle (row-aligned with ArcherLab link, language selector, and account badge) ──
        const titleSoundBtn = new PIXI.Container();
        const titleSoundY = langY;
        const titleSoundX = Math.max(langX + langBtnW + 6, w - rightClear - soundSize);
        titleSoundBtn.position.set(titleSoundX, titleSoundY);
        titleSoundBtn.eventMode = 'static';
        titleSoundBtn.cursor = 'pointer';
        titleSoundBtn.hitArea = new PIXI.Rectangle(-4, -4, soundSize + 8, soundSize + 8);

        const soundBg = new PIXI.Graphics();
        titleSoundBtn.addChild(soundBg);
        const drawSoundBtn = (hovered = false) => {
            soundBg.clear();
            soundBg.roundRect(0, 3, soundSize, soundSize, soundSize / 2)
                   .fill({ color: THEME.shadow, alpha: hovered ? 0.3 : 0.22 });
            soundBg.roundRect(0, 0, soundSize, soundSize, soundSize / 2)
                   .fill({ color: THEME.surface, alpha: hovered ? 0.92 : 0.82 });
            soundBg.roundRect(2, 2, soundSize - 4, soundSize - 5, Math.max(8, soundSize / 2 - 2))
                   .fill({ color: THEME.surfaceAlt, alpha: hovered ? 0.42 : 0.28 });
            soundBg.roundRect(0, 0, soundSize, soundSize, soundSize / 2)
                   .stroke({ width: 1.5, color: THEME.secondary, alpha: hovered ? 0.9 : 0.76 });
        };
        drawSoundBtn(false);

        const titleSoundTexture = getBlockpangTexture(this.game.sound.enabled ? 'iconSoundOn' : 'iconSoundOff');
        const titleSoundIcon = titleSoundTexture
            ? new PIXI.Sprite(titleSoundTexture)
            : new PIXI.Text({
                text: '\u266A',
                style: {
                    fontFamily: FONT_BODY,
                    fontSize: Math.max(15, Math.min(18, w * 0.043)),
                    fill: this.game.sound.enabled ? THEME.inkStrong : THEME.inkFaint,
                    fontWeight: '700',
                },
            });
        titleSoundIcon.anchor.set(0.5, 0.5);
        titleSoundIcon.position.set(soundSize / 2, soundSize / 2 - 1);
        titleSoundIcon.eventMode = 'none';
        if (titleSoundTexture) {
            titleSoundIcon.width = soundSize * 0.76;
            titleSoundIcon.height = soundSize * 0.76;
            titleSoundIcon.alpha = this.game.sound.enabled ? 1 : 0.55;
        }
        titleSoundBtn.addChild(titleSoundIcon);

        titleSoundBtn.on('pointerdown', () => {
            const enabled = this.game.sound.toggle();
            if (enabled && this.game.state === 'playing') this.game.sound.startAmbient();
            const nextTexture = getBlockpangTexture(enabled ? 'iconSoundOn' : 'iconSoundOff');
            if (nextTexture && titleSoundIcon instanceof PIXI.Sprite) {
                titleSoundIcon.texture = nextTexture;
                titleSoundIcon.alpha = enabled ? 1 : 0.55;
            } else if (titleSoundIcon.style) {
                titleSoundIcon.style.fill = enabled ? THEME.inkStrong : THEME.inkFaint;
            }
        });
        titleSoundBtn.on('pointerover', () => drawSoundBtn(true));
        titleSoundBtn.on('pointerout',  () => drawSoundBtn(false));
        container.addChild(titleSoundBtn);

        // ── Version text (footer) ──
        const versionText = new PIXI.Text({
            text: '10 × 10  /  ENDLESS POSSIBILITIES',
            style: {
                fontFamily: FONT_BODY,
                fontSize: Math.min(10, w * 0.025),
                fill: THEME.inkFaint,
                fontWeight: '500',
                letterSpacing: 0.5,
            },
        });
        versionText.anchor.set(0.5, 1);
        versionText.position.set(w / 2, h - 12);
        container.addChild(versionText);

        this._titleRefs = { logo, subtitle, startBtnText, langBtn, contactBtn, hofBtn, bestText, resumeBtnText };

        // ── Entrance Animation ── (fade + gentle lift, no pop-scaling)
        container.alpha = 0;
        const liftTargets = [logo, subtitle, heroArt, actionPanel, startBtn, hofBtn.btn, contactBtn.btn, langTrigger, titleSoundBtn]
            .filter(Boolean);
        if (resumeBtn) liftTargets.push(resumeBtn);
        const reduceMotion = typeof window !== 'undefined'
            && (((__oc4 = window.matchMedia) === null || __oc4 === void 0 ? void 0 : __oc4.call(window, '(prefers-reduced-motion: reduce)').matches));
        if (reduceMotion) {
            container.alpha = 1;
        } else {
            liftTargets.forEach(el => { el._liftBaseY = el.y; el.y = el._liftBaseY + 16; el.alpha = 0; });

            this.game.effects.tweens.push({
                elapsed: 0,
                duration: 700,
                _isTitleTween: true,
                _titleRoot: container,
                update(dt) {
                    if (!container || container.destroyed) return true;
                    this.elapsed += dt;
                    const t = Math.min(this.elapsed / this.duration, 1);
                    container.alpha = easeOutCubic(Math.min(t / 0.4, 1));

                    liftTargets.forEach((el, i) => {
                        if (!el || el.destroyed) return;
                        const stagger = i * 0.04;
                        if (t < stagger) { el.alpha = 0; el.y = el._liftBaseY + 16; return; }
                        const lt = Math.min((t - stagger) / (1 - stagger), 1);
                        const e = easeOutCubic(lt);
                        el.alpha = e;
                        el.y = el._liftBaseY + 16 * (1 - e);
                    });
                    return t >= 1;
                }
            });

            if (heroArt) {
                this.game.effects.tweens.push({
                    elapsed: 0,
                    _isTitleTween: true,
                    _titleRoot: container,
                    update(dt) {
                        if (!heroArt || heroArt.destroyed || !container || container.destroyed) return true;
                        this.elapsed += dt;
                        const phase = this.elapsed / 2600;
                        const breathe = 1 + Math.sin(phase) * 0.006;
                        heroArt.scale.set(breathe);
                        heroArt.rotation = Math.sin(phase * 0.72) * 0.0025;
                        return false;
                    }
                });
            }
        }

        this.titleContainer = container;
        this.game.app.stage.addChild(container);
        if (rankingWasOpen) this.showHallOfFame();
    }

    hideTitleScreen(onComplete) { var __oc5;
        this._activeButtons = [];
        this._clearTitleTweens();
        if (!this.titleContainer || this.titleContainer.destroyed) {
            this.titleContainer = null;
            this._destroyTitleRoots();
            if (onComplete) onComplete();
            return;
        }

        const container = this.titleContainer;
        container._blockpangTitleHiding = true;
        this._titleRefs = null;
        const ui = this;
        let completed = false;
        const finish = () => {
            if (completed) return;
            completed = true;
            if (ui.titleContainer === container) {
                ui.titleContainer = null;
                ui._titleRefs = null;
            }
            if (onComplete) onComplete();
        };

        if (typeof window !== 'undefined'
            && (((__oc5 = window.matchMedia) === null || __oc5 === void 0 ? void 0 : __oc5.call(window, '(prefers-reduced-motion: reduce)').matches))) {
            this._destroyDynamicTree(container);
            finish();
            return;
        }

        this.game.effects.tweens.push({
            elapsed: 0,
            duration: 400,
            _isTitleTween: true,
            _titleRoot: container,
            update(dt) {
                if (!container || container.destroyed) {
                    finish();
                    return true;
                }
                this.elapsed = advanceTransitionElapsed(this, dt);
                const t = Math.min(this.elapsed / this.duration, 1);
                container.alpha = 1 - easeOutCubic(t);
                if (t >= 1) {
                    ui._destroyDynamicTree(container);
                    finish();
                    return true;
                }
                return false;
            }
        });
    }

    _refreshTitleTexts() {
        if (!this._titleRefs) return;
        const { subtitle, startBtnText, langBtn, contactBtn, hofBtn } = this._titleRefs;
        if (subtitle && !subtitle.destroyed) subtitle.text = getText('blockPuzzle');
        if (startBtnText && !startBtnText.destroyed) startBtnText.text = getText('gameStart');
        if (langBtn && langBtn.txt && !langBtn.txt.destroyed) langBtn.txt.text = `${LANG_LABELS[currentLang] || '한국어'}  ▾`;
        if (contactBtn && contactBtn.txt && !contactBtn.txt.destroyed) contactBtn.txt.text = getText('contact');
        if (hofBtn && hofBtn.txt && !hofBtn.txt.destroyed) hofBtn.txt.text = getText('hallOfFame');
    }

    // ══════════════════════════════════════
    // ══  GAME OVER OVERLAY
    // ══════════════════════════════════════
    showGameOver(score, bestScore, isNewBest) {
        if (this.gameOverOverlay) {
            this._destroyDynamicTree(this.gameOverOverlay);
        }

        const overlay = new PIXI.Container();
        overlay.eventMode = 'static';
        const w = this.game.app.screen.width;
        const h = this.game.app.screen.height;
        overlay.hitArea = new PIXI.Rectangle(0, 0, w, h);

        // Warm scrim (paper, not dark)
        const bg = new PIXI.Graphics();
        bg.rect(0, 0, w, h).fill({ color: THEME.bgDeep, alpha: 0.75 });
        overlay.addChild(bg);

        // Panel
        const splitResult = w > h * 1.15 && h < 500;
        const panelW = Math.min(w * 0.9, splitResult ? 660 : 390);
        const panelH = Math.min(h - 32, splitResult ? 340 : 500);
        const panelX = (w - panelW) / 2;
        const panelY = (h - panelH) / 2;
        // The ornate ranking frame is portrait artwork; stretching it into this
        // landscape result panel distorts the border and typography area.
        const resultFrameTexture = null;

        let panel;
        if (resultFrameTexture) {
            panel = new PIXI.Sprite(resultFrameTexture);
            panel.anchor.set(0.5);
            panel.position.set(w / 2, panelY + panelH / 2);
            panel.width = panelW + 30;
            panel.height = panelH + 38;
            panel.alpha = 0.98;
            panel.eventMode = 'static';
        } else {
            panel = new PIXI.Graphics();
            panel.roundRect(panelX + 2, panelY + 6, panelW, panelH, 20)
                 .fill({ color: THEME.shadow, alpha: 0.12 });
            panel.roundRect(panelX, panelY, panelW, panelH, 20)
                 .fill({ color: THEME.surface });
            panel.roundRect(panelX, panelY, panelW, panelH, 20)
                 .stroke({ width: 1, color: THEME.divider, alpha: 1 });
        }
        overlay.addChild(panel);

        if (resultFrameTexture) {
            const readable = new PIXI.Graphics();
            readable.roundRect(panelX + 30, panelY + 70, panelW - 60, panelH - 150, 16)
                .fill({ color: THEME.bgDeep, alpha: 0.28 });
            readable.roundRect(panelX + 32, panelY + 72, panelW - 64, panelH - 154, 14)
                .stroke({ width: 1, color: THEME.secondary, alpha: 0.18 });
            overlay.addChild(readable);
        }

        const centerX = splitResult ? panelX + panelW * 0.26 : w / 2;
        let yOff = panelY + (splitResult ? 18 : 28);

        // Game Over title
        const title = new PIXI.Text({
            text: getText('gameOver'),
            style: {
                fontFamily: FONT_DISPLAY,
                fontSize: Math.min(30, panelW * 0.085),
                fill: THEME.rose,
                fontWeight: '800',
                letterSpacing: 1,
            },
        });
        title.anchor.set(0.5, 0);
        title.position.set(centerX, yOff);
        overlay.addChild(title);
        yOff += title.height + 22;

        // Divider
        const divider = new PIXI.Graphics();
        divider.moveTo(panelX + 36, yOff).lineTo(splitResult ? panelX + panelW * 0.48 : panelX + panelW - 36, yOff)
               .stroke({ width: 1, color: THEME.divider, alpha: 1 });
        overlay.addChild(divider);
        yOff += 20;

        // Score label
        const scoreLabel = new PIXI.Text({
            text: getText('score'),
            style: {
                fontFamily: FONT_BODY,
                fontSize: Math.min(11, panelW * 0.032),
                fill: THEME.inkMuted,
                fontWeight: '500',
                letterSpacing: 2,
            },
        });
        scoreLabel.anchor.set(0.5, 0);
        scoreLabel.position.set(centerX, yOff);
        overlay.addChild(scoreLabel);
        yOff += scoreLabel.height + 6;

        // Score value
        const scoreVal = new PIXI.Text({
            text: '0',
            style: {
                fontFamily: FONT_BODY,
                fontSize: Math.min(40, panelW * 0.11),
                fill: THEME.inkStrong,
                fontWeight: '700',
            },
        });
        scoreVal.anchor.set(0.5, 0);
        scoreVal.position.set(centerX, yOff);
        overlay.addChild(scoreVal);

        // Score count-up animation
        const finalScore = score;
        this.game.effects.tweens.push({
            elapsed: 0,
            duration: 1200,
            _delay: 400,
            update(dt) {
                if (scoreVal.destroyed) return true;
                if (this._delay > 0) { this._delay -= dt; return false; }
                this.elapsed += dt;
                const t = Math.min(this.elapsed / this.duration, 1);
                const eased = easeOutCubic(t);
                const displayScore = Math.round(finalScore * eased);
                scoreVal.text = displayScore.toLocaleString();

                // Pulse scale during counting
                if (t < 1) {
                    const pulse = 1 + Math.sin(t * Math.PI * 8) * 0.03 * (1 - t);
                    scoreVal.scale.set(pulse);
                } else {
                    scoreVal.scale.set(1);
                }
                return t >= 1;
            }
        });

        yOff += scoreVal.height + 10;

        // New best indicator — dark ink on honey-gold pill for crisp readability
        if (isNewBest) {
            const newBest = new PIXI.Text({
                text: getText('newRecord'),
                style: {
                    fontFamily: FONT_BODY,
                    fontSize: Math.min(13, panelW * 0.038),
                    fill: 0x160E00,
                    fontWeight: '800',
                    letterSpacing: 1.5,
                },
            });
            newBest.anchor.set(0.5, 0);

            const padX = 14, padY = 6;
            const pillW = newBest.width + padX * 2;
            const pillH = newBest.height + padY * 2;
            const pill = new PIXI.Graphics();
            pill.roundRect(centerX - pillW / 2, yOff, pillW, pillH, pillH / 2)
                .fill({ color: THEME.gold });
            overlay.addChild(pill);

            newBest.position.set(centerX, yOff + padY);
            overlay.addChild(newBest);

            yOff += pillH + 10;
        }

        // Best score
        const bestLabel = new PIXI.Text({
            text: `${getText('best')}  ${bestScore.toLocaleString()}`,
            style: {
                fontFamily: FONT_BODY,
                fontSize: Math.min(13, panelW * 0.036),
                fill: THEME.gold,
                fontWeight: '600',
                letterSpacing: 0.5,
            },
        });
        bestLabel.anchor.set(0.5, 0);
        bestLabel.position.set(centerX, yOff);
        overlay.addChild(bestLabel);
        yOff += bestLabel.height + 6;

        // Level & Lines
        const levelLabel = new PIXI.Text({
            text: `${getText('level')} ${this.game.scoreManager.level}  ·  ${getText('lines')} ${this.game.scoreManager.linesCleared}`,
            style: {
                fontFamily: FONT_BODY,
                fontSize: Math.min(11, panelW * 0.03),
                fill: THEME.inkMuted,
                fontWeight: '500',
                letterSpacing: 0.5,
            },
        });
        levelLabel.anchor.set(0.5, 0);
        levelLabel.position.set(centerX, yOff);
        overlay.addChild(levelLabel);
        yOff += levelLabel.height + 24;

        // ── Play Again button ──
        const btnW = panelW * (splitResult ? 0.38 : 0.7);
        const btnH = 48;
        const buttonCenterX = splitResult ? panelX + panelW * 0.75 : centerX;
        const btnX = buttonCenterX - btnW / 2;
        const btnY = splitResult ? h / 2 - 54 : Math.max(yOff, panelY + panelH - 130);

        const btn = new PIXI.Graphics();
        btn.roundRect(btnX, btnY + 3, btnW, btnH, btnH / 2)
           .fill({ color: THEME.shadow, alpha: 0.12 });
        btn.roundRect(btnX, btnY, btnW, btnH, btnH / 2)
           .fill({ color: THEME.accent });

        btn.eventMode = 'static';
        btn.cursor = 'pointer';
        btn.hitArea = new PIXI.Rectangle(btnX - 10, btnY - 10, btnW + 20, btnH + 20);
        btn.on('pointerover', () => { btn.alpha = 0.92; });
        btn.on('pointerout',  () => { btn.alpha = 1; });
        let restartTriggered = false;
        const doRestart = () => {
            if (restartTriggered) return;
            restartTriggered = true;
            this.hideGameOver();
            this.game.restart();
        };
        btn.on('pointerdown', doRestart);
        btn.on('pointertap', doRestart);
        overlay.addChild(btn);

        this._activeButtons = [{
            x: btnX - 10, y: btnY - 10,
            w: btnW + 20, h: btnH + 20,
            action: doRestart
        }];

        const btnText = new PIXI.Text({
            text: getText('playAgain'),
            style: {
                fontFamily: FONT_BODY,
                fontSize: Math.min(16, panelW * 0.046),
                fill: THEME.white,
                fontWeight: '700',
                letterSpacing: 1.5,
            },
        });
        btnText.anchor.set(0.5, 0.5);
        btnText.position.set(buttonCenterX, btnY + btnH / 2);
        btnText.eventMode = 'none';
        btn.addChild(btnText);

        // ── Back to Title button (ghost) ──
        const titleBtnH = 44;
        const titleBtnY = btnY + btnH + 14;
        const titleBtn = new PIXI.Graphics();
        titleBtn.roundRect(btnX, titleBtnY, btnW, titleBtnH, titleBtnH / 2)
                .fill({ color: THEME.surface });
        titleBtn.roundRect(btnX, titleBtnY, btnW, titleBtnH, titleBtnH / 2)
                .stroke({ width: 1, color: THEME.divider, alpha: 1 });

        titleBtn.eventMode = 'static';
        titleBtn.cursor = 'pointer';
        titleBtn.hitArea = new PIXI.Rectangle(btnX - 10, titleBtnY - 10, btnW + 20, titleBtnH + 20);
        titleBtn.on('pointerover', () => { titleBtn.alpha = 0.85; });
        titleBtn.on('pointerout',  () => { titleBtn.alpha = 1; });
        let titleTriggered = false;
        const doTitle = () => {
            if (titleTriggered) return;
            titleTriggered = true;
            this.game.goToTitle();
        };
        titleBtn.on('pointerdown', doTitle);
        titleBtn.on('pointertap', doTitle);
        overlay.addChild(titleBtn);

        this._activeButtons.push({
            x: btnX - 10, y: titleBtnY - 10,
            w: btnW + 20, h: titleBtnH + 20,
            action: doTitle
        });

        const titleBtnText = new PIXI.Text({
            text: getText('backToTitle'),
            style: {
                fontFamily: FONT_BODY,
                fontSize: Math.min(13, panelW * 0.038),
                fill: THEME.ink,
                fontWeight: '600',
                letterSpacing: 0.5,
            },
        });
        titleBtnText.anchor.set(0.5, 0.5);
        titleBtnText.position.set(buttonCenterX, titleBtnY + titleBtnH / 2);
        titleBtnText.eventMode = 'none';
        titleBtn.addChild(titleBtnText);

        // ── Animate overlay in ──
        overlay.alpha = 0;
        const panelOffset = 30;
        const slideElements = [panel, title, divider, scoreLabel, scoreVal, bestLabel, levelLabel, btn, titleBtn];

        // Find and add newBest element if exists
        overlay.children.forEach(c => {
            if (c instanceof PIXI.Text && c.text === getText('newRecord')) {
                slideElements.push(c);
            }
        });

        slideElements.forEach(el => { el.y += panelOffset; });

        this.game.effects.tweens.push({
            elapsed: 0,
            duration: 500,
            _lastSlide: 0,
            update(dt) {
                this.elapsed += dt;
                const t = Math.min(this.elapsed / this.duration, 1);
                overlay.alpha = easeOutCubic(t);
                const slide = easeOutCubic(t) * panelOffset;
                const delta = slide - this._lastSlide;
                slideElements.forEach(el => {
                    if (!el.destroyed) el.y -= delta;
                });
                this._lastSlide = slide;
                return t >= 1;
            }
        });

        this.gameOverOverlay = overlay;
        this.game.app.stage.addChild(overlay);
    }

    hideGameOver() {
        this._activeButtons = [];
        if (this.gameOverOverlay) {
            this._destroyDynamicTree(this.gameOverOverlay);
            this.gameOverOverlay = null;
        }
    }

    // ══════════════════════════════════════
    // ══  HALL OF FAME (명예의 전당)
    // ══════════════════════════════════════

    showHallOfFame() {
        this._blockDomFallback();
        if (this._hofOverlay && !this._hofOverlay.destroyed) {
            if (this._hofOverlay.parent) this._hofOverlay.parent.addChild(this._hofOverlay);
            return;
        }

        this._hofPreviousActiveButtons = this._activeButtons ? [...this._activeButtons] : [];
        this._activeButtons = [];
        this._suspendArcherLabLink();

        if (this._hofAbortController) {
            this._hofAbortController.abort();
            this._hofAbortController = null;
        }

        const overlay = new PIXI.Container();
        overlay.eventMode = 'static';
        const w = this.game.app.screen.width;
        const h = this.game.app.screen.height;
        overlay.hitArea = new PIXI.Rectangle(0, 0, w, h);
        overlay.on('pointerdown', (event) => {
            this._consumePointerEvent(event);
            this._blockDomFallback();
        });
        overlay.on('pointerup', (event) => {
            this._consumePointerEvent(event);
            this._blockDomFallback();
        });
        overlay.on('pointertap', (event) => {
            this._consumePointerEvent(event);
            this._blockDomFallback();
        });

        // Dark glass scrim
        const bg = new PIXI.Graphics();
        bg.rect(0, 0, w, h).fill({ color: THEME.bgDeep, alpha: 0.76 });
        bg.rect(0, 0, w, h).fill({ color: THEME.shadow, alpha: 0.22 });
        bg.eventMode = 'static';
        bg.on('pointerdown', (event) => {
            this._consumePointerEvent(event);
            this._blockDomFallback();
        });
        bg.on('pointertap', (event) => {
            this._consumePointerEvent(event);
            this._blockDomFallback();
        });
        overlay.addChild(bg);

        // Panel
        const panelW = Math.min(w * 0.9, 400);
        const panelH = Math.min(h * 0.85, 600);
        const panelX = (w - panelW) / 2;
        const panelY = (h - panelH) / 2;
        const centerX = w / 2;
        const rankFrameTexture = getBlockpangTexture('rankPopupFrame');

        if (rankFrameTexture) {
            const panelArtW = panelW + 26;
            const panelArtH = panelH + 34;
            const panelArt = new PIXI.Sprite(rankFrameTexture);
            panelArt.anchor.set(0.5);
            panelArt.position.set(centerX, panelY + panelH / 2);
            panelArt.width = panelArtW;
            panelArt.height = panelArtH;
            panelArt.alpha = 0.98;
            panelArt.eventMode = 'static';
            panelArt.hitArea = new PIXI.Rectangle(-panelArtW / 2, -panelArtH / 2, panelArtW, panelArtH);
            overlay.addChild(panelArt);

            const readable = new PIXI.Graphics();
            const innerPadX = Math.max(22, panelW * 0.06);
            const innerY = panelY + Math.max(82, panelH * 0.15);
            const innerBottom = panelY + panelH - 66;
            const innerH = Math.max(140, innerBottom - innerY - 16);
            readable.roundRect(panelX + innerPadX, innerY, panelW - innerPadX * 2, innerH, 16)
                .fill({ color: THEME.bgDeep, alpha: 0.36 });
            readable.roundRect(panelX + innerPadX + 2, innerY + 2, panelW - innerPadX * 2 - 4, innerH - 4, 14)
                .stroke({ width: 1.2, color: THEME.secondary, alpha: 0.2 });
            overlay.addChild(readable);
        } else {
            const panel = new PIXI.Graphics();
            panel.roundRect(panelX + 4, panelY + 10, panelW, panelH, 18)
                 .fill({ color: THEME.shadow, alpha: 0.42 });
            panel.roundRect(panelX - 2, panelY - 2, panelW + 4, panelH + 4, 20)
                 .stroke({ width: 2, color: THEME.secondary, alpha: 0.22 });
            panel.roundRect(panelX, panelY, panelW, panelH, 18)
                 .fill({ color: THEME.surface, alpha: 0.94 });
            panel.roundRect(panelX + 4, panelY + 4, panelW - 8, Math.max(48, panelH * 0.13), 14)
                 .fill({ color: THEME.surfaceAlt, alpha: 0.46 });
            panel.roundRect(panelX + 10, panelY + 8, panelW - 20, 4, 3)
                 .fill({ color: THEME.secondary, alpha: 0.28 });
            panel.roundRect(panelX, panelY, panelW, panelH, 18)
                 .stroke({ width: 1.6, color: THEME.secondary, alpha: 0.72 });
            const bracket = Math.min(36, panelW * 0.12);
            const inset = 10;
            panel.moveTo(panelX + inset, panelY + inset + 16)
                 .lineTo(panelX + inset, panelY + inset)
                 .lineTo(panelX + inset + bracket, panelY + inset)
                 .moveTo(panelX + panelW - inset - bracket, panelY + inset)
                 .lineTo(panelX + panelW - inset, panelY + inset)
                 .lineTo(panelX + panelW - inset, panelY + inset + 16)
                 .moveTo(panelX + inset, panelY + panelH - inset - 16)
                 .lineTo(panelX + inset, panelY + panelH - inset)
                 .lineTo(panelX + inset + bracket, panelY + panelH - inset)
                 .moveTo(panelX + panelW - inset - bracket, panelY + panelH - inset)
                 .lineTo(panelX + panelW - inset, panelY + panelH - inset)
                 .lineTo(panelX + panelW - inset, panelY + panelH - inset - 16)
                 .stroke({ width: 2.2, color: THEME.gold, alpha: 0.7 });
            panel.eventMode = 'static';
            overlay.addChild(panel);
        }

        let yOff = panelY + (rankFrameTexture ? 32 : 26);

        // Title
        const title = new PIXI.Text({
            text: getText('hallOfFame'),
            style: {
                fontFamily: FONT_BODY,
                fontSize: Math.min(24, panelW * 0.064),
                fill: THEME.goldSoft,
                fontWeight: '900',
                letterSpacing: 1.4,
                stroke: { color: THEME.secondaryDp, width: 2, alpha: 0.62 },
                dropShadow: { color: THEME.secondary, blur: 7, distance: 0, alpha: 0.38 },
            },
        });
        title.anchor.set(0.5, 0);
        title.position.set(centerX, yOff);
        overlay.addChild(title);
        yOff += title.height + 14;

        // Divider
        const divider = new PIXI.Graphics();
        divider.roundRect(panelX + 28, yOff, panelW - 56, 3, 2)
               .fill({ color: THEME.secondary, alpha: 0.3 });
        divider.roundRect(panelX + panelW * 0.37, yOff - 1, panelW * 0.26, 5, 3)
               .fill({ color: THEME.gold, alpha: 0.52 });
        overlay.addChild(divider);
        yOff += 15;

        // Loading text
        const loadingText = new PIXI.Text({
            text: getText('loading'),
            style: {
                fontFamily: FONT_BODY,
                fontSize: 13,
                fill: THEME.inkMuted,
                fontWeight: '500',
            },
        });
        loadingText.anchor.set(0.5, 0);
        loadingText.position.set(centerX, yOff + 40);
        overlay.addChild(loadingText);

        // Close button
        const closeBtnY = panelY + panelH - 56;
        const closeBtnW = Math.min(panelW * 0.48, 176);
        const closeBtnH = 44;
        const closeBtnX = centerX - closeBtnW / 2;

        this._makeNeonButton(overlay, {
            x: closeBtnX,
            y: closeBtnY,
            width: closeBtnW,
            height: closeBtnH,
            label: getText('close'),
            variant: 'secondary',
            icon: 'close',
            fontSize: 14,
            minFontSize: 11,
            onPress: () => this._closeHallOfFame(),
        });

        this._hofOverlay = overlay;
        this.game.app.stage.addChild(overlay);

        // Fetch rankings
        const requestToken = ++this._hofRequestToken;
        this._hofAbortController = window.AbortController ? new window.AbortController() : null;
        this._fetchRankings(
            overlay,
            centerX,
            yOff,
            panelX,
            panelW,
            closeBtnY - yOff - 10,
            loadingText,
            requestToken,
            this._hofAbortController ? this._hofAbortController.signal : undefined
        );
    }

    async _fetchRankings(overlay, centerX, startY, panelX, panelW, maxHeight, loadingText, requestToken, signal) {
        const requestUrl = `${GAME_API_URL}/rankings?game_id=${GAME_ID_BLOCKPANG}&limit=20`;
        try {
            const resp = await fetch(requestUrl, signal ? { signal } : undefined);
            if (!resp.ok) {
                throw new Error(`Ranking request failed: ${resp.status}`);
            }
            const data = await resp.json();
            if (!this._isHallOfFameRequestCurrent(overlay, requestToken)) return;

            if (loadingText && !loadingText.destroyed) loadingText.visible = false;

            const rankings = data.rankings || [];
            if (rankings.length === 0) {
                const emptyPanel = new PIXI.Graphics();
                emptyPanel.roundRect(panelX + 26, startY + 26, panelW - 52, 76, 12)
                    .fill({ color: THEME.bgDim, alpha: 0.72 });
                emptyPanel.roundRect(panelX + 26, startY + 26, panelW - 52, 76, 12)
                    .stroke({ width: 1.2, color: THEME.secondary, alpha: 0.36 });
                overlay.addChild(emptyPanel);

                const noData = new PIXI.Text({
                    text: getText('noRecords'),
                    style: {
                        fontFamily: FONT_BODY,
                        fontSize: 14,
                        fill: THEME.inkMuted,
                        fontWeight: '500',
                    },
                });
                noData.anchor.set(0.5, 0);
                noData.position.set(centerX, startY + 52);
                overlay.addChild(noData);
                return;
            }

            const headerH = Math.min(26, Math.max(20, maxHeight * 0.08));
            const rowH = Math.max(30, Math.min(34, (maxHeight - headerH - 8) / 8));
            let y = startY;

            // Header
            const headerStyle = {
                fontFamily: FONT_BODY,
                fontSize: Math.max(9, Math.min(10, rowH * 0.46)),
                fill: THEME.inkMuted,
                fontWeight: '700',
                letterSpacing: 1.5,
            };
            const hRank = new PIXI.Text({ text: '#', style: headerStyle });
            hRank.anchor.set(0.5, 0);
            hRank.position.set(panelX + 38, y);
            overlay.addChild(hRank);
            const hName = new PIXI.Text({ text: 'NAME', style: headerStyle });
            hName.position.set(panelX + 66, y);
            overlay.addChild(hName);
            const hScore = new PIXI.Text({ text: 'SCORE', style: headerStyle });
            hScore.anchor.set(1, 0);
            hScore.position.set(panelX + panelW - 28, y);
            overlay.addChild(hScore);
            y += rowH;

            // Divider
            const hDiv = new PIXI.Graphics();
            hDiv.roundRect(panelX + 22, y - 2, panelW - 44, 2, 1)
                .fill({ color: THEME.secondary, alpha: 0.24 });
            overlay.addChild(hDiv);
            y += 5;

            const medalStyles = [
                {
                    row: 0x4D2D12,
                    metal: 0xFFD66D,
                    light: 0xFFF1A8,
                    dark: 0x9A641F,
                    ribbon: 0xFFB347,
                    text: THEME.goldSoft,
                    ink: 0x3A2508,
                },
                {
                    row: 0x253454,
                    metal: 0xDDE9F6,
                    light: 0xFFFFFF,
                    dark: 0x7788A0,
                    ribbon: 0x9EB5D2,
                    text: 0xEAF4FF,
                    ink: 0x182033,
                },
                {
                    row: 0x4A2A25,
                    metal: 0xD9894D,
                    light: 0xFFD0A3,
                    dark: 0x81472B,
                    ribbon: 0xB86238,
                    text: 0xFFD0A3,
                    ink: 0x2E180F,
                },
            ];

            const listTop = y;
            const listH = Math.max(60, startY + maxHeight - listTop);
            const rowsCont = new PIXI.Container();
            overlay.addChild(rowsCont);

            const listMask = new PIXI.Graphics();
            listMask.rect(panelX + 12, listTop, panelW - 24, listH).fill({ color: 0xFFFFFF });
            overlay.addChild(listMask);
            rowsCont.mask = listMask;

            let rowY = listTop;
            rankings.forEach((entry, i) => {

                const isTop = i < 3;
                const medal = isTop ? medalStyles[i] : null;
                const color = medal ? medal.text : THEME.ink;
                const rankLabel = `${i + 1}`;

                const rowX = panelX + 18;
                const rowW = panelW - 36;
                const rowBg = new PIXI.Graphics();
                rowBg.roundRect(rowX, y - 1, rowW, rowH - 4, 8)
                    .fill({ color: medal ? medal.row : THEME.bgDim, alpha: medal ? 0.78 : 0.44 });
                rowBg.roundRect(rowX, y - 1, rowW, rowH - 4, 8)
                    .stroke({ width: 1.1, color: medal ? medal.metal : THEME.secondary, alpha: medal ? 0.58 : 0.2 });
                if (medal) {
                    rowBg.roundRect(rowX + 3, y + 2, rowW - 6, Math.max(4, rowH * 0.18), 6)
                        .fill({ color: medal.light, alpha: 0.08 });
                    rowBg.roundRect(rowX + 4, y + 3, 3, rowH - 12, 2)
                        .fill({ color: medal.metal, alpha: 0.78 });
                }
                rowBg.y = rowY - y;
                rowsCont.addChild(rowBg);

                const badgeW = isTop ? Math.min(30, rowH + 5) : Math.min(28, rowH + 3);
                const badgeH = Math.max(16, rowH - 9);
                const badge = new PIXI.Graphics();
                const badgeCx = panelX + 25 + badgeW / 2;
                const badgeCy = rowY + rowH / 2 - 2;
                if (medal) {
                    const r = Math.min(rowH * 0.42, 12.5);
                    badge.poly([
                        badgeCx - r * 0.64, badgeCy + r * 0.38,
                        badgeCx - r * 0.24, badgeCy + r * 1.08,
                        badgeCx + r * 0.02, badgeCy + r * 0.45,
                    ], true).fill({ color: medal.ribbon, alpha: 0.76 });
                    badge.poly([
                        badgeCx + r * 0.64, badgeCy + r * 0.38,
                        badgeCx + r * 0.24, badgeCy + r * 1.08,
                        badgeCx - r * 0.02, badgeCy + r * 0.45,
                    ], true).fill({ color: medal.dark, alpha: 0.78 });
                    badge.circle(badgeCx, badgeCy + 1, r + 2)
                        .fill({ color: THEME.shadow, alpha: 0.28 });
                    badge.circle(badgeCx, badgeCy, r)
                        .fill({ color: medal.dark, alpha: 1 });
                    badge.circle(badgeCx, badgeCy, r * 0.82)
                        .fill({ color: medal.metal, alpha: 1 });
                    badge.circle(badgeCx - r * 0.28, badgeCy - r * 0.28, r * 0.23)
                        .fill({ color: medal.light, alpha: 0.7 });
                    badge.circle(badgeCx, badgeCy, r)
                        .stroke({ width: 1.2, color: medal.light, alpha: 0.58 });
                } else {
                    badge.roundRect(panelX + 25, y + (rowH - badgeH) / 2 - 2, badgeW, badgeH, badgeH / 2)
                        .fill({ color: THEME.surfaceAlt, alpha: 0.78 });
                    badge.roundRect(panelX + 25, y + (rowH - badgeH) / 2 - 2, badgeW, badgeH, badgeH / 2)
                        .stroke({ width: 1, color: THEME.secondary, alpha: 0.34 });
                }
                rowsCont.addChild(badge);

                const rowStyle = {
                    fontFamily: FONT_BODY,
                    fontSize: Math.max(10, Math.min(13, rowH * 0.58)),
                    fill: color,
                    fontWeight: medal ? '800' : '500',
                };

                const rankText = new PIXI.Text({
                    text: rankLabel,
                    style: {
                        ...rowStyle,
                        fontSize: Math.max(11, Math.min(14, rowH * 0.6)),
                        fill: medal ? medal.ink : THEME.inkStrong,
                        fontWeight: medal ? '900' : '700',
                        stroke: medal ? { color: medal.light, width: 1, alpha: 0.28 } : undefined,
                    },
                });
                rankText.anchor.set(0.5, 0.5);
                rankText.position.set(badgeCx, badgeCy);
                rowsCont.addChild(rankText);

                const nameText = new PIXI.Text({ text: entry.player_name, style: rowStyle });
                const scoreText = new PIXI.Text({
                    text: entry.score.toLocaleString(),
                    style: { ...rowStyle },
                });
                scoreText.anchor.set(1, 0.5);
                scoreText.position.set(panelX + panelW - 28, rowY + rowH / 2 - 2);
                rowsCont.addChild(scoreText);

                nameText.anchor.set(0, 0.5);
                nameText.position.set(panelX + 66, rowY + rowH / 2 - 2);
                this._fitTextToWidth(nameText, panelW - 168, 9);
                rowsCont.addChild(nameText);

                rowY += rowH;
            });

            const totalRowsH = rowY - listTop;
            const maxScroll = Math.max(0, totalRowsH - listH);
            if (maxScroll > 0) {
                let scrollOffset = 0;
                const applyScroll = (next) => {
                    scrollOffset = Math.max(0, Math.min(maxScroll, next));
                    rowsCont.y = -scrollOffset;
                };
                const scrollZone = new PIXI.Graphics();
                scrollZone.rect(panelX + 12, listTop, panelW - 24, listH).fill({ color: 0x000000, alpha: 0.001 });
                scrollZone.eventMode = 'static';
                let dragStartY = 0;
                let dragStartOffset = 0;
                let draggingList = false;
                scrollZone.on('pointerdown', (e) => {
                    draggingList = true;
                    dragStartY = e.global.y;
                    dragStartOffset = scrollOffset;
                });
                scrollZone.on('pointermove', (e) => {
                    if (!draggingList) return;
                    applyScroll(dragStartOffset - (e.global.y - dragStartY));
                });
                const endDrag = () => { draggingList = false; };
                scrollZone.on('pointerup', endDrag);
                scrollZone.on('pointerupoutside', endDrag);
                scrollZone.on('pointercancel', endDrag);
                overlay.addChildAt(scrollZone, Math.max(0, overlay.children.indexOf(rowsCont)));

                this._hofWheelHandler = (ev) => {
                    if (!this._hofOverlay || this._hofOverlay.destroyed) return;
                    applyScroll(scrollOffset + (ev.deltaY || 0) * 0.55);
                };
                window.addEventListener('wheel', this._hofWheelHandler, { passive: true });
            }

        } catch (e) {
            if (e && e.name === 'AbortError') return;
            if (!this._isHallOfFameRequestCurrent(overlay, requestToken)) return;
            if (window._sendGameError) {
                window._sendGameError(
                    'RankingError',
                    e.message || String(e),
                    e.stack || '',
                    'UIManager.js:showHallOfFame',
                    this.game.getErrorMetadata('rankings-fetch', { requestUrl })
                );
            }
            if (loadingText && !loadingText.destroyed) {
                loadingText.text = 'Error loading rankings';
                loadingText.style.fill = THEME.rose;
            }
        }
    }

    _isHallOfFameRequestCurrent(overlay, requestToken) {
        return !!(
            overlay &&
            !overlay.destroyed &&
            this._hofOverlay === overlay &&
            this._hofRequestToken === requestToken
        );
    }

    _closeHallOfFame() {
        this._blockDomFallback();
        this._hofRequestToken++;
        if (this._hofAbortController) {
            this._hofAbortController.abort();
            this._hofAbortController = null;
        }
        if (this._hofWheelHandler) {
            window.removeEventListener('wheel', this._hofWheelHandler);
            this._hofWheelHandler = null;
        }
        if (this._hofOverlay) {
            this._destroyDynamicTree(this._hofOverlay);
            this._hofOverlay = null;
        }
        this._restoreArcherLabLink();
        const previousButtons = this._hofPreviousActiveButtons;
        this._hofPreviousActiveButtons = null;
        if (this.game && this.game.state === 'title' && previousButtons) {
            this._activeButtons = previousButtons;
        } else if (this.game && this.game.state !== 'playing') {
            this._activeButtons = [];
        }
    }

    // ══════════════════════════════════════
    // ══  NAME INPUT POPUP (Game Over)
    // ══════════════════════════════════════

    showNameInput(score, onComplete) { var __oc6, __oc7;
        this._destroyNameInputDom();
        if (this._nameInputLoadingTicker) {
            this.game.app.ticker.remove(this._nameInputLoadingTicker);
            this._nameInputLoadingTicker = null;
        }
        if (this._nameInputOverlay) {
            this._destroyDynamicTree(this._nameInputOverlay);
            this._nameInputOverlay = null;
        }

        const w = this.game.app.screen.width;
        const h = this.game.app.screen.height;
        const overlay = new PIXI.Container();
        overlay.eventMode = 'static';
        overlay.hitArea = new PIXI.Rectangle(0, 0, w, h);

        // Dark glass scrim
        const bg = new PIXI.Graphics();
        bg.rect(0, 0, w, h).fill({ color: THEME.bgDeep, alpha: 0.78 });
        bg.rect(0, 0, w, h).fill({ color: THEME.shadow, alpha: 0.22 });
        overlay.addChild(bg);

        // Panel
        const panelW = Math.min(w * 0.86, 360);
        const panelH = Math.min(260, h - 24);
        const panelX = (w - panelW) / 2;
        const panelY = (h - panelH) / 2;
        // Keep the portrait ranking frame for the Hall of Fame only.
        const nameFrameTexture = null;

        let panel;
        if (nameFrameTexture) {
            panel = new PIXI.Sprite(nameFrameTexture);
            panel.anchor.set(0.5);
            panel.position.set(w / 2, panelY + panelH / 2);
            panel.width = panelW + 28;
            panel.height = panelH + 34;
            panel.alpha = 0.98;
            panel.eventMode = 'static';
        } else {
            panel = new PIXI.Graphics();
            panel.roundRect(panelX + 4, panelY + 10, panelW, panelH, 18)
                 .fill({ color: THEME.shadow, alpha: 0.42 });
            panel.roundRect(panelX - 2, panelY - 2, panelW + 4, panelH + 4, 20)
                 .stroke({ width: 2, color: THEME.secondary, alpha: 0.2 });
            panel.roundRect(panelX, panelY, panelW, panelH, 18)
                 .fill({ color: THEME.surface, alpha: 0.95 });
            panel.roundRect(panelX + 5, panelY + 5, panelW - 10, 46, 14)
                 .fill({ color: THEME.surfaceAlt, alpha: 0.44 });
            panel.roundRect(panelX + 10, panelY + 8, panelW - 20, 4, 3)
                 .fill({ color: THEME.secondary, alpha: 0.26 });
            panel.roundRect(panelX, panelY, panelW, panelH, 18)
                 .stroke({ width: 1.5, color: THEME.secondary, alpha: 0.68 });
        }
        overlay.addChild(panel);

        if (nameFrameTexture) {
            const readable = new PIXI.Graphics();
            readable.roundRect(panelX + 28, panelY + 62, panelW - 56, panelH - 132, 14)
                .fill({ color: THEME.bgDeep, alpha: 0.32 });
            readable.roundRect(panelX + 30, panelY + 64, panelW - 60, panelH - 136, 12)
                .stroke({ width: 1, color: THEME.secondary, alpha: 0.16 });
            overlay.addChild(readable);
        }

        const centerX = w / 2;
        let yOff = panelY + 24;

        // Title
        const titleText = new PIXI.Text({
            text: getText('nameInputTitle'),
            style: {
                fontFamily: FONT_BODY,
                fontSize: Math.min(20, panelW * 0.058),
                fill: THEME.goldSoft,
                fontWeight: '900',
                letterSpacing: 0.8,
                dropShadow: { color: THEME.secondary, blur: 5, distance: 0, alpha: 0.32 },
            },
        });
        titleText.anchor.set(0.5, 0);
        titleText.position.set(centerX, yOff);
        overlay.addChild(titleText);
        yOff += titleText.height + 8;

        // Score display
        const scoreDisp = new PIXI.Text({
            text: `${getText('score')}  ${score.toLocaleString()}`,
            style: {
                fontFamily: FONT_BODY,
                fontSize: Math.min(15, panelW * 0.048),
                fill: THEME.gold,
                fontWeight: '700',
            },
        });
        scoreDisp.anchor.set(0.5, 0);
        scoreDisp.position.set(centerX, yOff);
        overlay.addChild(scoreDisp);
        yOff += scoreDisp.height + 14;

        // HTML input for name entry
        const input = document.createElement('input');
        input.type = 'text';
        input.maxLength = 20;
        input.placeholder = getText('enterName');
        input.style.cssText = `
            position: fixed;
            left: 50%;
            top: 50%;
            transform: translate(-50%, -50%);
            width: ${Math.min(270, panelW * 0.74)}px;
            padding: 11px 16px;
            font-size: 16px;
            font-family: 'Pretendard Variable','Pretendard','Noto Sans KR','Noto Sans JP',sans-serif;
            background: rgba(8, 14, 34, 0.96);
            border: 1.5px solid #21E7FF;
            border-radius: 9px;
            color: #F7FCFF;
            text-align: center;
            outline: none;
            z-index: 10000;
            box-shadow:
                0 8px 22px rgba(0, 3, 10, 0.32),
                inset 0 1px 0 rgba(255, 255, 255, 0.08),
                0 0 14px rgba(33, 231, 255, 0.16);
            transition: border-color 0.15s, box-shadow 0.15s;
        `;
        const onFocus = () => {
            input.style.borderColor = '#FFD66D';
            input.style.boxShadow = '0 8px 22px rgba(0, 3, 10, 0.32), inset 0 1px 0 rgba(255,255,255,0.1), 0 0 18px rgba(255, 214, 109, 0.24)';
        };
        const onBlur = () => {
            input.style.borderColor = '#21E7FF';
            input.style.boxShadow = '0 8px 22px rgba(0, 3, 10, 0.32), inset 0 1px 0 rgba(255,255,255,0.08), 0 0 14px rgba(33, 231, 255, 0.16)';
        };
        input.addEventListener('focus', onFocus);
        input.addEventListener('blur', onBlur);

        let lastName = '';
        try { lastName = localStorage.getItem('blockpang_player_name') || ''; } catch (_) {}
        input.value = lastName;

        document.body.appendChild(input);
        const positionInputForViewport = () => {
            if (!input.parentNode) return;
            const vv = window.visualViewport;
            const visH = vv ? vv.height : window.innerHeight;
            const visTop = vv ? vv.offsetTop : 0;
            const visLeft = vv ? vv.offsetLeft : 0;
            const visW = vv ? vv.width : window.innerWidth;
            const targetTop = Math.min(h / 2 - 2, visTop + visH * 0.44);
            input.style.left = `${visLeft + visW / 2}px`;
            input.style.top = `${Math.max(visTop + 40, targetTop)}px`;
        };
        positionInputForViewport();
        this._nameInputViewportHandler = positionInputForViewport;
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', positionInputForViewport);
            window.visualViewport.addEventListener('scroll', positionInputForViewport);
        }
        window.addEventListener('resize', positionInputForViewport);
        this._nameInputElement = input;
        this._nameInputFocusHandler = onFocus;
        this._nameInputBlurHandler = onBlur;
        const hasFinePointer = (((__oc7 = (__oc6 = window.matchMedia) === null || __oc6 === void 0 ? void 0 : __oc6.call(window, '(pointer: fine)')) === null || __oc7 === void 0 ? void 0 : __oc7.matches)) === true;
        if (hasFinePointer) {
            this._nameInputFocusTimer = setTimeout(() => {
                this._nameInputFocusTimer = null;
                if (input.parentNode) input.focus();
            }, 100);
        }

        // Buttons
        const btnW = panelW * 0.38;
        const btnH = 44;
        const gap = 12;
        const btnY = panelY + panelH - btnH - 22;

        const submitButton = this._makeNeonButton(overlay, {
            x: centerX - btnW - gap / 2,
            y: btnY,
            width: btnW,
            height: btnH,
            label: getText('submit'),
            variant: 'primary',
            icon: 'check',
            fontSize: 14,
            minFontSize: 10,
            onPress: () => doSubmit(),
        });

        const skipButton = this._makeNeonButton(overlay, {
            x: centerX + gap / 2,
            y: btnY,
            width: btnW,
            height: btnH,
            label: getText('skip'),
            variant: 'secondary',
            icon: 'skip',
            fontSize: 14,
            minFontSize: 10,
            onPress: () => doSkip(),
        });

        const loadingGroup = new PIXI.Container();
        loadingGroup.visible = false;
        overlay.addChild(loadingGroup);

        const loadingLabel = new PIXI.Text({
            text: getText('loading'),
            style: {
                fontFamily: FONT_BODY,
                fontSize: 12,
                fill: THEME.goldSoft,
                fontWeight: '800',
                letterSpacing: 0.4,
                dropShadow: { color: THEME.secondary, blur: 4, distance: 0, alpha: 0.22 },
            },
        });
        loadingLabel.anchor.set(0.5, 0.5);
        loadingLabel.position.set(centerX, btnY - 30);
        loadingGroup.addChild(loadingLabel);

        const loadingDots = [];
        for (let i = 0; i < 3; i++) {
            const dot = new PIXI.Graphics();
            dot.circle(0, 0, 3.5).fill({ color: THEME.secondary, alpha: 1 });
            dot.position.set(centerX - 12 + i * 12, btnY - 14);
            loadingGroup.addChild(dot);
            loadingDots.push(dot);
        }

        const submitStatusText = new PIXI.Text({
            text: '',
            style: {
                fontFamily: FONT_BODY,
                fontSize: 12,
                fill: THEME.rose,
                fontWeight: '700',
                align: 'center',
                wordWrap: true,
                wordWrapWidth: panelW - 48,
            },
        });
        submitStatusText.anchor.set(0.5, 0);
        submitStatusText.position.set(centerX, btnY + btnH + 8);
        submitStatusText.visible = false;
        overlay.addChild(submitStatusText);

        const setSubmitStatus = (message) => {
            submitStatusText.text = message || '';
            submitStatusText.visible = !!message;
            if (message) this._fitTextToWidth(submitStatusText, panelW - 48, 10);
        };

        const getRankSubmitFailedText = () => {
            const message = getText('rankSubmitFailed');
            return message === 'rankSubmitFailed' ? 'Submit failed. Try again.' : message;
        };

        let isSubmitting = false;
        const setSubmitting = (submitting) => {
            isSubmitting = submitting;
            input.disabled = submitting;
            loadingGroup.visible = submitting;
            submitButton.btn.eventMode = submitting ? 'none' : 'static';
            skipButton.btn.eventMode = submitting ? 'none' : 'static';
            submitButton.btn.cursor = submitting ? 'default' : 'pointer';
            skipButton.btn.cursor = submitting ? 'default' : 'pointer';
            submitButton.btn.alpha = submitting ? 0.58 : 1;
            skipButton.btn.alpha = submitting ? 0.45 : 1;
        };

        const updateLoading = () => {
            if (!loadingGroup.visible) return;
            const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
            loadingDots.forEach((dot, index) => {
                const pulse = (Math.sin(now / 155 - index * 0.78) + 1) / 2;
                dot.alpha = 0.32 + pulse * 0.68;
                const scale = 0.78 + pulse * 0.34;
                dot.scale.set(scale);
            });
        };
        this.game.app.ticker.add(updateLoading);
        this._nameInputLoadingTicker = updateLoading;

        const reportRankSubmitFailure = (error, extra = {}) => { var __oc8, __oc9, __oc10;
            const message = ((error === null || error === void 0 ? void 0 : error.message)) || String(error || 'rank submit failed');
            const context = this.game && typeof this.game.getErrorMetadata === 'function'
                ? this.game.getErrorMetadata('rank-submit', extra)
                : { scope: 'rank-submit', ...extra };

            (((__oc9 = (__oc8 = window.ArcherLabClientErrorReporter) === null || __oc8 === void 0 ? void 0 : __oc8.reportCodeException) === null || __oc9 === void 0 ? void 0 : __oc9.call(__oc8, error, { phase: 'rank-submit' }, 'ranking_client_exception')));
            console.warn('[Blockpang] rank submit failed:', error);
            if ((((__oc10 = window.ArcherLabClientErrorReporter) === null || __oc10 === void 0 ? void 0 : __oc10.report))) {
                window.ArcherLabClientErrorReporter.report(error, context);
                return;
            }
            if (window._sendGameError) {
                window._sendGameError(
                    'RankSubmitError',
                    message,
                    ((error === null || error === void 0 ? void 0 : error.stack)) || '',
                    'UIManager.js:showNameInput',
                    context
                );
            }
        };

        const cleanup = () => {
            if (this._nameInputLoadingTicker === updateLoading) {
                this.game.app.ticker.remove(updateLoading);
                this._nameInputLoadingTicker = null;
            }
            this._destroyNameInputDom();
            if (this._nameInputOverlay) {
                this._destroyDynamicTree(this._nameInputOverlay);
                this._nameInputOverlay = null;
            }
        };

        const doSubmit = async () => {
            if (isSubmitting) return;
            const name = input.value.trim().slice(0, 20);
            if (!name) { input.focus(); return; }
            let synced = false;
            let responseStatus = null;
            let responseText = '';
            setSubmitStatus('');
            setSubmitting(true);
            try {
                try { localStorage.setItem('blockpang_player_name', name); } catch (_) {}
                if (!window.ArcherRanking) {
                    synced = await this.game.flushRankEvents();
                    if (!this.game.rankSessionId || !synced || this.game.rankSyncFailed) throw new Error('rank score sync failed');
                }
                const response = await fetch(`${GAME_API_URL}/rankings`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        game_id: GAME_ID_BLOCKPANG,
                        player_name: name,
                        score: score,
                        session_id: this.game.rankSessionId,
                        extra_data: {
                            session_id: this.game.rankSessionId,
                            level: this.game.scoreManager.level,
                            lines: this.game.scoreManager.linesCleared,
                        },
                    }),
                });
                const resJson = await response.json().catch(() => null);
                if (!response.ok) {
                    responseStatus = response.status;
                    try {
                        responseText = resJson ? JSON.stringify(resJson).slice(0, 500) : '';
                    } catch (_) {}
                    const error = new Error((resJson && resJson.error) || `rank submit ${response.status}`);
                    error.responseStatus = responseStatus;
                    error.responseText = responseText;
                    throw error;
                }
                if (resJson && resJson.pending) {
                    setSubmitting(false);
                    setSubmitStatus(getText('rankPending'));
                    setTimeout(() => {
                        cleanup();
                        if (onComplete) onComplete();
                    }, 950);
                    return;
                }
                cleanup();
                if (onComplete) onComplete();
            } catch (e) {
                reportRankSubmitFailure(e, {
                    score,
                    sessionId: this.game.rankSessionId || '',
                    synced,
                    rankSyncFailed: !!this.game.rankSyncFailed,
                    responseStatus,
                    responseText,
                });
                setSubmitting(false);
                setSubmitStatus(getRankSubmitFailedText());
                if (input.parentNode) input.focus();
            }
        };

        const doSkip = () => {
            if (isSubmitting) return;
            cleanup();
            if (onComplete) onComplete();
        };

        const onKeydown = (e) => {
            if (isSubmitting) return;
            if (e.key === 'Enter') doSubmit();
            if (e.key === 'Escape') doSkip();
        };
        this._nameInputKeydownHandler = onKeydown;
        input.addEventListener('keydown', onKeydown);

        this._nameInputOverlay = overlay;
        this.game.app.stage.addChild(overlay);
    }

    handleViewportResize() {
        if (this._nameInputViewportHandler) this._nameInputViewportHandler();
        if (this._hofOverlay && !this._hofOverlay.destroyed) {
            this._closeHallOfFame();
            this.showHallOfFame();
        }
        if (this.gameOverOverlay && !this.gameOverOverlay.destroyed && this.game && this.game.isGameOver) {
            const s = this.game.scoreManager;
            this.showGameOver(s.score, s.bestScore, s.score > 0 && s.score >= s.bestScore);
        }
    }
}
