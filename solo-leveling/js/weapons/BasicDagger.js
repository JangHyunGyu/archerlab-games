import { WeaponBase } from './WeaponBase.js';
import { WEAPONS } from '../utils/Constants.js?v=20261202-elite-v1&resp=20261210-v1';

const BASIC_ATTACK_MOTION_DURATION = 300;

export class BasicDagger extends WeaponBase {
    constructor(scene, player, config = WEAPONS.basicDagger) {
        super(scene, player, config);
        this.attackRange = config.attackRange || 205;

        this._bladePool = [];
        this._activeThrusts = [];
        this._stabSide = 1;
        this._basicAttackIndex = 0;
        this._currentMotionDuration = BASIC_ATTACK_MOTION_DURATION;
    }

    _hasHitVfxTexture() {
        const textures = this.scene && this.scene.textures;
        if (!textures) return false;
        return textures.exists('atlas_vfx_combat_hit') || textures.exists('effect_monster_hit_0');
    }

    _getBlade(textureKey = 'proj_dagger_stab') {
        const isImageEffect = textureKey.startsWith('effect_basic_stab') ||
            textureKey.startsWith('char_skill_') ||
            textureKey.startsWith('basic_attack_');
        let blade = this._bladePool.pop();
        if (blade && blade.scene) {
            blade.setTexture(textureKey);
            blade.setVisible(true);
            blade.setAlpha(1);
            blade.setScale(1);
            blade.clearTint();
            blade.setOrigin(0.5, isImageEffect ? 0.5 : 0.94);
            blade.setBlendMode(isImageEffect ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
        } else {
            blade = this.scene.add.sprite(0, 0, textureKey)
                .setOrigin(0.5, isImageEffect ? 0.5 : 0.94)
                .setBlendMode(isImageEffect ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL)
                .setDepth(13);
        }

        if (textureKey.startsWith('char_skill_') || textureKey.startsWith('basic_attack_')) {
            this.animateEffectSprite(blade, textureKey, { frameMs: 42 });
        }
        return blade;
    }

    _releaseBlade(blade) {
        if (!blade || !blade.scene) return;
        this.stopEffectAnimation(blade);
        blade.setVisible(false);
        blade.setAlpha(0);
        blade.clearTint();
        blade.setBlendMode(Phaser.BlendModes.NORMAL);
        if (this._bladePool.length < 16) {
            this._bladePool.push(blade);
        } else {
            blade.destroy();
        }
    }

    fire() {
        const style = this.config.attackStyle || 'daggerThrust';
        const stepDelay = style === 'fireball' ? 145 : 110;
        for (let i = 0; i < this.count; i++) {
            this._delay(i * stepDelay, () => { var __oc0;
                if (!(((__oc0 = this.player) === null || __oc0 === void 0 ? void 0 : __oc0.active)) || this.player.isDead) return;
                const pattern = this.config.basicAttackPattern;
                const variant = ((pattern === null || pattern === void 0 ? void 0 : pattern.length)) ? pattern[this._basicAttackIndex++ % pattern.length] : null;
                this._currentMotionDuration = (this.count > 1 && i < this.count - 1)
                    ? Math.max(155, stepDelay + 35)
                    : BASIC_ATTACK_MOTION_DURATION;
                try {
                    this._attackByStyle(((variant === null || variant === void 0 ? void 0 : variant.style)) || style, variant);
                } finally {
                    this._currentMotionDuration = BASIC_ATTACK_MOTION_DURATION;
                }
            });
        }
    }

    _attackByStyle(style, variant = null) {
        switch (style) {
            case 'daggerSlash':
                this._daggerSlash(variant);
                break;
            case 'dualDaggerCrossThrust':
                this._dualDaggerCrossThrust(variant);
                break;
            case 'swordSlash':
                this._swordSlash(variant);
                break;
            case 'clawSwipe':
                this._clawSwipe(variant);
                break;
            case 'sanctuaryBurst':
            case 'maceSlam':
                this._sanctuaryBurst(variant);
                break;
            case 'fireball':
                this._fireball(variant);
                break;
            default:
                this._thrust(variant);
                break;
        }
    }

    _getConfiguredEffectTexture(prop = 'basicAttackEffectKey') { var __oc1, __oc2;
        const key = this.config[prop] || (prop === 'basicAttackEffectKey' ? null : this.config.effectKey);
        const prefix = prop === 'basicAttackEffectKey' ? 'basic_attack_' : 'char_skill_';
        const textureKey = key ? `${prefix}${key}` : null;
        return textureKey && (((__oc2 = (__oc1 = this.scene) === null || __oc1 === void 0 ? void 0 : __oc1.textures) === null || __oc2 === void 0 ? void 0 : __oc2.exists(textureKey))) ? textureKey : null;
    }

    _getTargetAcquireRange(rangeBonus) { var __oc3;
        const baseRange = this.attackRange + this.extraRange + rangeBonus;
        return baseRange * (((__oc3 = this.config.targetAcquireMultiplier) !== null && __oc3 !== void 0 ? __oc3 : 1));
    }

    _getAttackSetup({ rangeBonus = 50, duration = 240, variant = null } = {}) { var __oc4, __oc5;
        const target = this.player.getClosestEnemy(this._getTargetAcquireRange(rangeBonus));
        const dirAngles = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
        const idleAngle = (((__oc4 = dirAngles[this.player.facingDirection]) !== null && __oc4 !== void 0 ? __oc4 : (this.player.facingRight ? 0 : Math.PI)));
        const fallbackAngle = this.player.moveIntensity > 0.12
            ? this.player.lastMoveAngle
            : idleAngle;
        const baseAngle = target
            ? Phaser.Math.Angle.Between(this.player.x, this.player.y, target.x, target.y)
            : fallbackAngle;

        const facing = Math.cos(baseAngle);
        if (Math.abs(facing) > 0.15) {
            this.player.facingRight = facing > 0;
        }

        this._stabSide *= -1;
        const side = (((__oc5 = variant === null || variant === void 0 ? void 0 : variant.side) !== null && __oc5 !== void 0 ? __oc5 : this._stabSide));
        if (this.player.playAttackMotion) {
            this.player.playAttackMotion(baseAngle, duration, side, ((variant === null || variant === void 0 ? void 0 : variant.motion)));
        }
        return { target, baseAngle, side };
    }

    _getMovementPriorityAttackSetup({ rangeBonus = 50, duration = 240, variant = null } = {}) { var __oc6, __oc7;
        const isMoving = this.player.moveIntensity > 0.12;
        const target = isMoving
            ? null
            : this.player.getClosestEnemy(this._getTargetAcquireRange(rangeBonus));
        const dirAngles = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
        const idleAngle = (((__oc6 = dirAngles[this.player.facingDirection]) !== null && __oc6 !== void 0 ? __oc6 : (this.player.facingRight ? 0 : Math.PI)));
        const fallbackAngle = isMoving
            ? this.player.lastMoveAngle
            : idleAngle;
        const baseAngle = target
            ? Phaser.Math.Angle.Between(this.player.x, this.player.y, target.x, target.y)
            : fallbackAngle;

        const facing = Math.cos(baseAngle);
        if (Math.abs(facing) > 0.15) {
            this.player.facingRight = facing > 0;
        }

        this._stabSide *= -1;
        const side = (((__oc7 = variant === null || variant === void 0 ? void 0 : variant.side) !== null && __oc7 !== void 0 ? __oc7 : this._stabSide));
        if (this.player.playAttackMotion) {
            this.player.playAttackMotion(baseAngle, duration, side, ((variant === null || variant === void 0 ? void 0 : variant.motion)));
        }
        return { target, baseAngle, side };
    }

    _trackAttackObjects(objects, tween = null) {
        const entry = { tween, objects };
        this._activeThrusts.push(entry);
        return entry;
    }

    _untrackAttackObjects(entry) {
        const index = this._activeThrusts.indexOf(entry);
        if (index !== -1) this._activeThrusts.splice(index, 1);
    }

    _destroyAttackObjects(entry) {
        for (const object of entry.objects) {
            if (!object || !object.scene) continue;
            object.destroy();
        }
        this._untrackAttackObjects(entry);
    }

    _damageEnemiesInCone(baseAngle, range, angleTol, hitX, hitY) {
        const hitOriginX = this.player.x;
        const hitOriginY = this.player.y - 16;

        for (const enemy of this.player.getAllEnemies()) {
            if (!enemy.active) continue;

            const dist = Phaser.Math.Distance.Between(hitOriginX, hitOriginY, enemy.x, enemy.y);
            if (dist > range) continue;

            const enemyAngle = Phaser.Math.Angle.Between(hitOriginX, hitOriginY, enemy.x, enemy.y);
            const angleDiff = Math.abs(Phaser.Math.Angle.Wrap(enemyAngle - baseAngle));
            if (angleDiff >= angleTol) continue;

            this.applyDamage(enemy, this.getDamage(), hitX, hitY);
            this.playHitSound();
            if (!this._hasHitVfxTexture()) {
                this._spawnBloodBurst(enemy.x, enemy.y, baseAngle);
            }
        }
    }

    _damageEnemiesInRadius(x, y, radius, impactAngle) {
        for (const enemy of this.player.getAllEnemies()) {
            if (!enemy.active) continue;
            const dist = Phaser.Math.Distance.Between(x, y, enemy.x, enemy.y);
            if (dist > radius) continue;

            this.applyDamage(enemy, this.getDamage(), x, y);
            this.playHitSound();
            if (!this._hasHitVfxTexture()) {
                this._spawnBloodBurst(enemy.x, enemy.y, impactAngle);
            }
        }
    }

    _thrust(variant = null) { var __oc8, __oc9, __oc10;
        const target = this.player.getClosestEnemy(this._getTargetAcquireRange((((__oc8 = this.config.targetRangeBonus) !== null && __oc8 !== void 0 ? __oc8 : 50))));
        const dirAngles = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
        const idleAngle = (((__oc9 = dirAngles[this.player.facingDirection]) !== null && __oc9 !== void 0 ? __oc9 : (this.player.facingRight ? 0 : Math.PI)));
        const fallbackAngle = this.player.moveIntensity > 0.12
            ? this.player.lastMoveAngle
            : idleAngle;
        const baseAngle = target
            ? Phaser.Math.Angle.Between(this.player.x, this.player.y, target.x, target.y)
            : fallbackAngle;

        const facing = Math.cos(baseAngle);
        if (Math.abs(facing) > 0.15) {
            this.player.facingRight = facing > 0;
        }

        this._stabSide *= -1;
        const side = (((__oc10 = variant === null || variant === void 0 ? void 0 : variant.side) !== null && __oc10 !== void 0 ? __oc10 : this._stabSide));
        if (this.player.playAttackMotion) {
            this.player.playAttackMotion(baseAngle, this._currentMotionDuration || BASIC_ATTACK_MOTION_DURATION, side, ((variant === null || variant === void 0 ? void 0 : variant.motion)));
        }
        const effectTexture = this._getConfiguredEffectTexture() || this.getEffectTexture();
        const useCharacterEffect = !!effectTexture;
        // The rebuilt Shadow Monarch motion already carries its generated
        // dagger in the character's hand. Use the procedural energy trail for
        // that loadout so the old stab sheet cannot draw a second weapon.
        const useEmbeddedDagger = this.key === 'basicDagger';
        const useEffectStab = !useCharacterEffect && !useEmbeddedDagger &&
            this.scene.textures.exists('effect_basic_stab_0');
        const bladeScale = useCharacterEffect ? (this.config.effectScale || 0.46) : (useEffectStab ? 0.56 : 0.72);
        const bladeTipFromOrigin = 82 * 0.94;
        const bladeVisualLength = bladeTipFromOrigin * bladeScale;
        const pommelRestDist = 12;
        const pommelMaxDist = Math.max(
            pommelRestDist + 58,
            Math.min(this.attackRange - bladeVisualLength * 0.45, pommelRestDist + 92)
        );
        const thrustTravel = pommelMaxDist - pommelRestDist;

        const mainBlade = this._getBlade(effectTexture || (useEffectStab ? 'effect_basic_stab_0' : 'proj_dagger_stab'))
            .setDepth(14)
            .setScale(bladeScale)
            .setAlpha(useEmbeddedDagger ? 0 : 1);
        const trails = useEffectStab || useCharacterEffect || useEmbeddedDagger
            ? []
            : [this._getBlade(), this._getBlade(), this._getBlade()];

        for (const trail of trails) {
            trail.setScale(bladeScale);
            trail.setAlpha(0);
            trail.setDepth(12);
            trail.setTint(this.getEffectColor(0x7f55ff));
            trail.setBlendMode(Phaser.BlendModes.ADD);
        }

        const usesImageEffect = useEffectStab || useCharacterEffect;
        const fx = usesImageEffect ? null : this.scene.add.graphics().setDepth(11);
        const impactFx = usesImageEffect || this._hasHitVfxTexture()
            ? null
            : this.scene.add.graphics().setDepth(15);
        const history = [];
        const progress = { t: 0 };
        const objects = [mainBlade, ...trails, fx, impactFx].filter(Boolean);
        const thrustEntry = { tween: null, objects };
        this._activeThrusts.push(thrustEntry);

        const easeOutCubic = (value) => {
            const k = Phaser.Math.Clamp(value, 0, 1);
            return 1 - Math.pow(1 - k, 3);
        };
        const easeInQuad = (value) => {
            const k = Phaser.Math.Clamp(value, 0, 1);
            return k * k;
        };
        const getPhase = (t) => {
            if (t < 0.16) {
                const k = easeOutCubic(t / 0.16);
                return {
                    reach: -0.08 * k,
                    angleOffset: side * (0.28 - 0.08 * k),
                    force: 0,
                    alpha: 0.82,
                };
            }
            if (t < 0.48) {
                const k = easeOutCubic((t - 0.16) / 0.32);
                return {
                    reach: -0.08 + 0.96 * k,
                    angleOffset: side * 0.2 * (1 - k),
                    force: k,
                    alpha: 1,
                };
            }
            if (t < 0.58) {
                const k = (t - 0.48) / 0.1;
                return {
                    reach: 0.88 - Math.sin(k * Math.PI) * 0.025,
                    angleOffset: side * Math.sin(k * Math.PI * 4) * 0.025,
                    force: 1,
                    alpha: 1,
                };
            }

            const k = (t - 0.58) / 0.42;
            return {
                reach: 0.88 - 0.88 * easeInQuad(k),
                angleOffset: -side * 0.1 * k,
                force: 1 - k,
                alpha: 1 - k * 0.8,
            };
        };
        const getPose = (reach, angleOffset = 0) => {
            const angle = baseAngle + angleOffset;
            const cosA = Math.cos(angle);
            const sinA = Math.sin(angle);
            const baseCos = Math.cos(baseAngle);
            const baseSin = Math.sin(baseAngle);
            const perpX = -sinA;
            const perpY = cosA;
            const basePerpX = -baseSin;
            const basePerpY = baseCos;
            const originX = this.player.x;
            const originY = this.player.y - 16;
            const clampedReach = Math.max(0, Math.min(1, reach));
            const lateral = side * (8 - clampedReach * 4);
            const pommelDist = pommelRestDist + thrustTravel * reach;
            const shoulderX = originX + baseCos * 5 + basePerpX * side * 9;
            const shoulderY = originY + baseSin * 5 + basePerpY * side * 9;
            const pommelX = originX + cosA * pommelDist + perpX * lateral;
            const pommelY = originY + sinA * pommelDist + perpY * lateral;
            const tipX = pommelX + cosA * bladeVisualLength;
            const tipY = pommelY + sinA * bladeVisualLength;

            return {
                angle,
                cosA,
                sinA,
                perpX,
                perpY,
                shoulderX,
                shoulderY,
                pommelX,
                pommelY,
                tipX,
                tipY,
            };
        };
        const drawThrustFx = (pose, phase) => {
            if (!fx) return;
            fx.clear();

            const forwardAlpha = Math.max(0, phase.force);
            const armAlpha = Math.max(0.35, phase.alpha * 0.85);

            if (!useEmbeddedDagger) {
                fx.lineStyle(9, 0x09040f, 0.72 * armAlpha);
                fx.lineBetween(pose.shoulderX, pose.shoulderY, pose.pommelX, pose.pommelY);
                fx.lineStyle(4, 0x332052, 0.75 * armAlpha);
                fx.lineBetween(pose.shoulderX, pose.shoulderY, pose.pommelX, pose.pommelY);
                fx.fillStyle(0x171028, 0.95 * armAlpha);
                fx.fillCircle(pose.pommelX, pose.pommelY, 5.5);
                fx.fillStyle(0xbda9ff, 0.55 * armAlpha);
                fx.fillCircle(pose.pommelX - pose.perpX * 1.4, pose.pommelY - pose.perpY * 1.4, 2.1);
            }

            if (useEffectStab || useCharacterEffect) return;
            if (forwardAlpha <= 0.03) return;

            const streakTail = 34 + 82 * forwardAlpha;
            const startX = pose.tipX - pose.cosA * streakTail;
            const startY = pose.tipY - pose.sinA * streakTail;
            const width = 5 + 12 * forwardAlpha;
            const tipWidth = 1.4 + 2.4 * forwardAlpha;

            fx.fillStyle(0x6c2dff, 0.16 + 0.2 * forwardAlpha);
            fx.beginPath();
            fx.moveTo(startX + pose.perpX * width, startY + pose.perpY * width);
            fx.lineTo(startX - pose.perpX * width, startY - pose.perpY * width);
            fx.lineTo(pose.tipX - pose.perpX * tipWidth, pose.tipY - pose.perpY * tipWidth);
            fx.lineTo(pose.tipX + pose.perpX * tipWidth, pose.tipY + pose.perpY * tipWidth);
            fx.closePath();
            fx.fillPath();

            fx.lineStyle(2, 0xf3f6ff, 0.32 * forwardAlpha);
            fx.lineBetween(startX, startY, pose.tipX, pose.tipY);

            for (let i = -1; i <= 1; i++) {
                const lane = i * (8 + 2 * forwardAlpha);
                const laneStartX = startX + pose.perpX * lane - pose.cosA * i * 4;
                const laneStartY = startY + pose.perpY * lane - pose.sinA * i * 4;
                fx.lineStyle(1, 0x9b79ff, 0.22 * forwardAlpha);
                fx.lineBetween(
                    laneStartX,
                    laneStartY,
                    pose.tipX + pose.perpX * lane * 0.18,
                    pose.tipY + pose.perpY * lane * 0.18
                );
            }
        };

        thrustEntry.tween = this.scene.tweens.add({
            targets: progress,
            t: 1,
            duration: 280,
            ease: 'Linear',
            onUpdate: () => {
                const phase = getPhase(progress.t);
                const pose = getPose(phase.reach, phase.angleOffset);

                history.push({ ...pose, force: phase.force });
                if (history.length > 12) history.shift();

                drawThrustFx(pose, phase);

                if (useEffectStab || useCharacterEffect) {
                    const frameIndex = Math.min(5, Math.floor(progress.t * 6));
                    if (useEffectStab) mainBlade.setTexture(`effect_basic_stab_${frameIndex}`);
                    const centerDist = 28 + 58 * Phaser.Math.Clamp(phase.reach, 0, 1);
                    const centerX = this.player.x + pose.cosA * centerDist + pose.perpX * side * 5;
                    const centerY = this.player.y - 16 + pose.sinA * centerDist + pose.perpY * side * 5;
                    mainBlade.setPosition(centerX, centerY);
                    mainBlade.setRotation(pose.angle);
                    mainBlade.setAlpha(phase.alpha);
                    mainBlade.setScale(bladeScale * (1 + phase.force * (useCharacterEffect ? 0.16 : 0.05)));
                } else if (useEmbeddedDagger) {
                    mainBlade.setAlpha(0);
                } else {
                    mainBlade.setPosition(pose.pommelX, pose.pommelY);
                    mainBlade.setRotation(pose.angle + Math.PI / 2);
                    mainBlade.setAlpha(phase.alpha);
                    mainBlade.setScale(
                        bladeScale * (1 + phase.force * 0.04),
                        bladeScale * (1 + phase.force * 0.06)
                    );
                }

                for (let i = 0; i < trails.length; i++) {
                    const idx = history.length - 1 - (i + 1) * 2;
                    if (idx >= 0) {
                        const h = history[idx];
                        trails[i].setPosition(h.pommelX, h.pommelY);
                        trails[i].setRotation(h.angle + Math.PI / 2);
                        trails[i].setAlpha(h.force * (0.44 - i * 0.1));
                    } else {
                        trails[i].setAlpha(0);
                    }
                }
            },
            onComplete: () => {
                if (fx) fx.clear();
                if (impactFx) impactFx.clear();
                this._releaseBlade(mainBlade);
                for (const trail of trails) this._releaseBlade(trail);
                if (fx) fx.destroy();
                if (impactFx) impactFx.destroy();
                const index = this._activeThrusts.indexOf(thrustEntry);
                if (index !== -1) this._activeThrusts.splice(index, 1);
            },
        });

        this._delay(132, () => { var __oc11, __oc12, __oc13, __oc14, __oc15;
            if (!(((__oc12 = (__oc11 = this.scene) === null || __oc11 === void 0 ? void 0 : __oc11.scene) === null || __oc12 === void 0 ? void 0 : __oc12.isActive())) || !(((__oc13 = this.player) === null || __oc13 === void 0 ? void 0 : __oc13.active))) return;

            const hitOriginX = this.player.x;
            const hitOriginY = this.player.y - 16;
            const hitPose = getPose(1, 0);

            if (impactFx && !this._hasHitVfxTexture()) {
                impactFx.clear();
                impactFx.lineStyle(2, 0xffffff, 0.95);
                impactFx.lineBetween(
                    hitPose.tipX - hitPose.cosA * 18,
                    hitPose.tipY - hitPose.sinA * 18,
                    hitPose.tipX + hitPose.cosA * 9,
                    hitPose.tipY + hitPose.sinA * 9
                );
                impactFx.lineStyle(2, 0x9b79ff, 0.7);
                impactFx.strokeCircle(hitPose.tipX, hitPose.tipY, 9);
                this.scene.tweens.add({
                    targets: impactFx,
                    alpha: 0,
                    duration: 130,
                    onComplete: () => {
                        if (impactFx.scene) {
                            impactFx.clear();
                            impactFx.setAlpha(1);
                        }
                    },
                });
            }

            const enemies = this.player.getAllEnemies();
            const hitRange = this.attackRange + this.extraRange + (((__oc14 = this.config.hitRangeBonus) !== null && __oc14 !== void 0 ? __oc14 : 0));
            const hitAngleTol = (((__oc15 = this.config.hitAngle) !== null && __oc15 !== void 0 ? __oc15 : 0.62));
            for (const enemy of enemies) {
                if (!enemy.active) continue;

                const dist = Phaser.Math.Distance.Between(hitOriginX, hitOriginY, enemy.x, enemy.y);
                if (dist > hitRange) continue;

                const enemyAngle = Phaser.Math.Angle.Between(hitOriginX, hitOriginY, enemy.x, enemy.y);
                const angleDiff = Math.abs(Phaser.Math.Angle.Wrap(enemyAngle - baseAngle));
                if (angleDiff >= hitAngleTol) continue;

                this.applyDamage(enemy, this.getDamage(), hitPose.tipX, hitPose.tipY);
                this.playHitSound();

                if (!this._hasHitVfxTexture()) {
                    this._spawnBloodBurst(enemy.x, enemy.y, baseAngle);
                }
            }
        });

        this.playConfiguredSound('dagger');
    }

    _daggerSlash(variant = null) { var __oc16, __oc17, __oc18;
        const texture = 'basic_attack_shadow_dagger_cut';
        if (!this.scene.textures.exists(texture)) {
            this._dualDaggerCrossThrust(variant);
            return;
        }
        const { baseAngle, side } = this._getAttackSetup({
            rangeBonus: (((__oc16 = this.config.targetRangeBonus) !== null && __oc16 !== void 0 ? __oc16 : 50)),
            duration: this._currentMotionDuration || BASIC_ATTACK_MOTION_DURATION,
            variant,
        });
        const hitRange = this.attackRange + this.extraRange + (((__oc17 = this.config.hitRangeBonus) !== null && __oc17 !== void 0 ? __oc17 : 0));
        // 좌향 공격 시 180도 회전 반전 보정과 상·하 베기 방향 일치
        const mirrorLeft = Math.cos(baseAngle) < -0.15;
        const flipY = mirrorLeft ? side < 0 : side > 0;
        const sweepSign = mirrorLeft ? -side : side;
        const fit = this.getEffectForwardFit(texture, {
            innerReach: -58, outerReach: hitRange * (((__oc18 = this.config.visualRangeRatio) !== null && __oc18 !== void 0 ? __oc18 : 0.9)) * 0.80,
            rotationOffset: 0, flipY,
        });
        const arc = this.createEffectSprite(this.player.x, this.player.y - 16, texture, { frameMs: 46 })
            .setDepth(14).setAlpha(0).setFlipY(flipY)
            .setScale(fit.scale * 0.92, fit.scale * 0.86).setRotation(baseAngle).setBlendMode(Phaser.BlendModes.ADD);
        const progress = { t: 0 };
        const entry = this._trackAttackObjects([arc]);
        entry.tween = this.scene.tweens.add({
            targets: progress, t: 1, duration: 280, ease: 'Linear',
            onUpdate: () => {
                arc.setPosition(this.player.x + Math.cos(baseAngle) * fit.centerForward,
                    this.player.y - 16 + Math.sin(baseAngle) * fit.centerForward);
                arc.setRotation(baseAngle + sweepSign * (-0.14 + progress.t * 0.28));
                arc.setAlpha(Math.sin(Math.PI * progress.t) * 0.82);
            },
            onComplete: () => this._destroyAttackObjects(entry),
        });
        // Same one hit, 132 ms contact, range, cone and knockback as the stab.
        this._delay(132, () => { var __oc19, __oc20, __oc21, __oc22;
            if (!(((__oc20 = (__oc19 = this.scene) === null || __oc19 === void 0 ? void 0 : __oc19.scene) === null || __oc20 === void 0 ? void 0 : __oc20.isActive())) || !(((__oc21 = this.player) === null || __oc21 === void 0 ? void 0 : __oc21.active))) return;
            this._damageEnemiesInCone(baseAngle, hitRange, (((__oc22 = this.config.hitAngle) !== null && __oc22 !== void 0 ? __oc22 : 0.42)),
                this.player.x + Math.cos(baseAngle) * 159.5,
                this.player.y - 16 + Math.sin(baseAngle) * 159.5);
        });
        this.playConfiguredSound('dagger');
    }

    _dualDaggerCrossThrust(variant = null) { var __oc23, __oc24, __oc25, __oc26;
        const effectTexture = this._getConfiguredEffectTexture();
        if (!effectTexture) {
            this._thrust(variant);
            return;
        }

        const { baseAngle, side } = this._getAttackSetup({
            rangeBonus: (((__oc23 = this.config.targetRangeBonus) !== null && __oc23 !== void 0 ? __oc23 : 50)),
            duration: this._currentMotionDuration || BASIC_ATTACK_MOTION_DURATION,
            variant,
        });
        const cosA = Math.cos(baseAngle);
        const sinA = Math.sin(baseAngle);
        const perpX = -sinA;
        const perpY = cosA;
        const getOrigin = () => ({
            x: this.player.x,
            y: this.player.y - 16,
        });
        const initialOrigin = getOrigin();
        const hitRange = this.attackRange + this.extraRange + (((__oc24 = this.config.hitRangeBonus) !== null && __oc24 !== void 0 ? __oc24 : 0));
        const desiredOuterReach = hitRange * (((__oc25 = this.config.visualRangeRatio) !== null && __oc25 !== void 0 ? __oc25 : 0.9));
        const effectFit = this.getEffectForwardFit(effectTexture, {
            innerReach: 18,
            outerReach: desiredOuterReach,
            rotationOffset: (((__oc26 = this.config.effectRotationOffset) !== null && __oc26 !== void 0 ? __oc26 : 0)),
        });
        const baseScale = effectFit.scale;
        const frameCount = 6;

        // The authored sprite is one slim, right-facing (+X) dagger trail.
        // Two copies cross from the character's hands; never flip X, because
        // that would turn one dagger back toward the player.
        const createTrail = (depth, flipY = false) => this.scene.add.sprite(
            initialOrigin.x,
            initialOrigin.y,
            this.scene.textures.exists(`${effectTexture}_0`) ? `${effectTexture}_0` : effectTexture
        )
            .setDepth(depth)
            .setAlpha(0)
            .setScale(baseScale * 0.82)
            .setFlipY(flipY)
            .setBlendMode(Phaser.BlendModes.ADD);

        const primaryTrail = createTrail(15);
        const offhandTrail = createTrail(14, true);
        const progress = { t: 0 };
        const entry = this._trackAttackObjects([primaryTrail, offhandTrail]);

        const pulse = (t, start, end) => {
            const phase = Phaser.Math.Clamp((t - start) / (end - start), 0, 1);
            return {
                phase,
                eased: Phaser.Math.Easing.Cubic.Out(phase),
                alpha: Math.sin(Math.PI * phase),
            };
        };

        const drawTrail = (trail, phase, laneSign, maxAlpha, origin) => {
            const forward = effectFit.centerForward - 58 + phase.eased * 28;
            const lateral = Phaser.Math.Linear(laneSign * 22, laneSign * -14, phase.eased);
            const angleOffset = Phaser.Math.Linear(laneSign * -0.18, laneSign * -0.42, phase.eased);
            const frameIndex = Math.min(frameCount - 1, Math.floor(phase.phase * frameCount));
            const frameTexture = `${effectTexture}_${frameIndex}`;
            if (this.scene.textures.exists(frameTexture) && trail.texture.key !== frameTexture) {
                trail.setTexture(frameTexture);
            }
            trail
                .setPosition(
                    origin.x + cosA * forward + perpX * lateral,
                    origin.y + sinA * forward + perpY * lateral
                )
                .setRotation(this.getEffectRotation(baseAngle) + angleOffset)
                .setAlpha(phase.alpha * maxAlpha)
                .setScale(baseScale * (0.82 + phase.eased * 0.18));
        };

        const draw = (t) => {
            const origin = getOrigin();
            const primary = pulse(t, 0.00, 0.78);
            const offhand = pulse(t, 0.10, 0.88);
            drawTrail(primaryTrail, primary, side, 0.96, origin);
            drawTrail(offhandTrail, offhand, -side, 0.82, origin);
        };

        entry.tween = this.scene.tweens.add({
            targets: progress,
            t: 1,
            duration: 280,
            ease: 'Linear',
            onUpdate: () => draw(progress.t),
            onComplete: () => this._destroyAttackObjects(entry),
        });

        this._delay(132, () => { var __oc27, __oc28, __oc29, __oc30;
            if (!(((__oc28 = (__oc27 = this.scene) === null || __oc27 === void 0 ? void 0 : __oc27.scene) === null || __oc28 === void 0 ? void 0 : __oc28.isActive())) || !(((__oc29 = this.player) === null || __oc29 === void 0 ? void 0 : __oc29.active))) return;

            const origin = getOrigin();
            // Preserve the old embedded-dagger thrust tip as the knockback
            // source so this visual upgrade does not change combat feel.
            const knockbackSourceDistance = 159.5;
            const hitX = origin.x + cosA * knockbackSourceDistance;
            const hitY = origin.y + sinA * knockbackSourceDistance;
            this._damageEnemiesInCone(
                baseAngle,
                hitRange,
                (((__oc30 = this.config.hitAngle) !== null && __oc30 !== void 0 ? __oc30 : 0.42)),
                hitX,
                hitY
            );
        });

        this.playConfiguredSound('dagger');
    }

    _swordSlash(variant = null) { var __oc31, __oc32, __oc33, __oc34, __oc35, __oc36, __oc37, __oc38, __oc39, __oc40;
        const { baseAngle, side } = this._getAttackSetup({
            rangeBonus: (((__oc31 = this.config.targetRangeBonus) !== null && __oc31 !== void 0 ? __oc31 : 65)),
            duration: this._currentMotionDuration || BASIC_ATTACK_MOTION_DURATION,
            variant,
        });
        const originX = this.player.x;
        const originY = this.player.y - 18;
        const effectTexture = this._getConfiguredEffectTexture();
        const hitRange = this.attackRange + this.extraRange + (((__oc32 = this.config.hitRangeBonus) !== null && __oc32 !== void 0 ? __oc32 : 35));
        const mirrorLeft = Math.cos(baseAngle) < -0.15;
        const flipY = mirrorLeft ? side > 0 : side < 0;
        const sweepSign = mirrorLeft ? -side : side;
        const authoredOffset = (((__oc33 = this.config.effectRotationOffset) !== null && __oc33 !== void 0 ? __oc33 : 0));
        const mirroredOffset = flipY ? -authoredOffset : authoredOffset;
        const desiredOuterReach = hitRange * (((__oc34 = this.config.visualRangeRatio) !== null && __oc34 !== void 0 ? __oc34 : 0.9));
        const effectFit = effectTexture
            ? this.getEffectCenteredFit(effectTexture, {
                outerReach: desiredOuterReach,
                rotationOffset: mirroredOffset,
                flipY,
            })
            : null;
        const targetScale = (((__oc35 = effectFit === null || effectFit === void 0 ? void 0 : effectFit.scale) !== null && __oc35 !== void 0 ? __oc35 : (this.config.effectScale || 0.44)));

        const peakAlpha = (((__oc36 = this.config.effectPeakAlpha) !== null && __oc36 !== void 0 ? __oc36 : 0.82));
        const slashEcho = effectTexture
            ? this.createEffectSprite(originX, originY, effectTexture, {
                frameMs: (((__oc37 = this.config.effectFrameMs) !== null && __oc37 !== void 0 ? __oc37 : 42)),
                loopStart: (((__oc38 = this.config.effectStartFrame) !== null && __oc38 !== void 0 ? __oc38 : 0)),
            })
                .setDepth(13)
                .setAlpha(peakAlpha * 0.45)
                .setScale(targetScale * 0.9)
                .setRotation(this.getMirroredEffectRotation(baseAngle, flipY))
                .setFlipY(flipY)
                .setBlendMode(Phaser.BlendModes.ADD)
            : null;
        const slash = effectTexture
            ? this.createEffectSprite(originX, originY, effectTexture, {
                frameMs: (((__oc39 = this.config.effectFrameMs) !== null && __oc39 !== void 0 ? __oc39 : 42)),
                loopStart: (((__oc40 = this.config.effectStartFrame) !== null && __oc40 !== void 0 ? __oc40 : 0)),
            })
                .setDepth(14)
                .setAlpha(peakAlpha)
                .setScale(targetScale * 0.78)
                .setRotation(this.getMirroredEffectRotation(baseAngle, flipY))
                .setFlipY(flipY)
                .setBlendMode(Phaser.BlendModes.ADD)
            : null;
        const progress = { t: 0 };
        const objects = [];
        if (slashEcho && slashEcho !== slash) objects.push(slashEcho);
        if (slash) objects.push(slash);
        const entry = this._trackAttackObjects(objects);

        const draw = (t) => {
            const clampedT = Phaser.Math.Clamp(t, 0, 1);
            const eased = Phaser.Math.Easing.Cubic.Out(clampedT);
            const waveAlpha = Math.sin(Math.PI * clampedT) * peakAlpha;
            if (slashEcho && slashEcho !== slash) {
                slashEcho.setPosition(this.player.x, this.player.y - 18);
                slashEcho.setRotation(this.getMirroredEffectRotation(baseAngle, flipY) + sweepSign * 0.04);
                slashEcho.setFlipY(flipY);
                slashEcho.setAlpha(waveAlpha * 0.42);
                slashEcho.setScale(targetScale * (0.9 + eased * 0.24));
            }
            if (slash) {
                // This authored arc is a body-centered horizontal sweep, not a
                // projectile. It must stay pinned to the character while it opens.
                slash.setPosition(this.player.x, this.player.y - 18);
                slash.setRotation(this.getMirroredEffectRotation(baseAngle, flipY));
                slash.setFlipY(flipY);
                // The hit lands at 118 ms of a 250 ms sweep. Keep the light
                // strongest at contact, rather than fading 85% before it.
                slash.setAlpha(waveAlpha);
                slash.setScale(targetScale * (0.78 + eased * 0.22));
            }
        };

        entry.tween = this.scene.tweens.add({
            targets: progress,
            t: 1,
            duration: 250,
            ease: 'Linear',
            onUpdate: () => draw(progress.t),
            onComplete: () => this._destroyAttackObjects(entry),
        });

        this._delay(118, () => { var __oc41;
            this._damageEnemiesInCone(
                baseAngle,
                hitRange,
                (((__oc41 = this.config.hitAngle) !== null && __oc41 !== void 0 ? __oc41 : 0.92)),
                originX,
                originY
            );
        });

        this.playConfiguredSound('slash');
    }

    _clawSwipe(variant = null) { var __oc42, __oc43, __oc44, __oc45, __oc46;
        const { baseAngle, side } = this._getAttackSetup({
            rangeBonus: (((__oc42 = this.config.targetRangeBonus) !== null && __oc42 !== void 0 ? __oc42 : 35)),
            duration: this._currentMotionDuration || BASIC_ATTACK_MOTION_DURATION,
            variant,
        });
        const cosA = Math.cos(baseAngle);
        const sinA = Math.sin(baseAngle);
        const perpX = -sinA;
        const perpY = cosA;
        const originX = this.player.x;
        const originY = this.player.y - 14;
        const effectColor = this.getEffectColor(0xbfeaff);
        const glowColor = this.getEffectGlowColor(0xffffff);
        const effectTexture = this._getConfiguredEffectTexture();
        const hitRange = this.attackRange + this.extraRange + (((__oc43 = this.config.hitRangeBonus) !== null && __oc43 !== void 0 ? __oc43 : 0));
        // 손톱 끝 곡률과 좌향 180도 회전을 함께 보정해 정면 적을 관통
        const mirrorLeft = Math.cos(baseAngle) < -0.15;
        const flipY = mirrorLeft ? side > 0 : side < 0;
        const clawCurveBias = flipY ? 0.11 : -0.11;
        const swipeRotationOffset = clawCurveBias + (flipY ? -1 : 1) * (((__oc44 = this.config.effectRotationOffset) !== null && __oc44 !== void 0 ? __oc44 : 0));
        const desiredOuterReach = hitRange * (((__oc45 = this.config.visualRangeRatio) !== null && __oc45 !== void 0 ? __oc45 : 0.9));
        const effectFit = effectTexture
            ? this.getEffectCenteredFit(effectTexture, {
                outerReach: desiredOuterReach,
                rotationOffset: swipeRotationOffset,
                flipY,
            })
            : null;
        const targetScale = (((__oc46 = effectFit === null || effectFit === void 0 ? void 0 : effectFit.scale) !== null && __oc46 !== void 0 ? __oc46 : (this.config.effectScale || 0.42)));
        const fx = effectTexture ? null : this.scene.add.graphics().setDepth(15);
        const swipeEcho = effectTexture
            ? this.createEffectSprite(originX, originY, effectTexture, { frameMs: 40 })
                .setDepth(15)
                .setAlpha(0)
                .setScale(targetScale * 0.88)
                .setRotation(this.getMirroredEffectRotation(baseAngle, flipY) + clawCurveBias * 0.82)
                .setFlipY(flipY)
                .setBlendMode(Phaser.BlendModes.ADD)
            : null;
        const swipeSprite = effectTexture
            ? this.createEffectSprite(originX, originY, effectTexture, { frameMs: 40 })
                .setDepth(16)
                .setAlpha(0)
                .setScale(targetScale * 0.76)
                .setRotation(this.getMirroredEffectRotation(baseAngle, flipY) + clawCurveBias)
                .setFlipY(flipY)
                .setBlendMode(Phaser.BlendModes.ADD)
            : null;
        const progress = { t: 0 };
        const objects = [fx];
        if (swipeEcho && swipeEcho !== swipeSprite) objects.push(swipeEcho);
        if (swipeSprite) objects.push(swipeSprite);
        const entry = this._trackAttackObjects(objects.filter(Boolean));

        const world = (forward, lateral) => ({
            x: originX + cosA * forward + perpX * lateral,
            y: originY + sinA * forward + perpY * lateral,
        });

        const draw = (t) => {
            const eased = Phaser.Math.Easing.Cubic.Out(Phaser.Math.Clamp(t, 0, 1));
            const alpha = Math.sin(Math.PI * Math.min(1, t * 1.08));

            if (fx) {
                fx.clear();
                fx.fillStyle(0x0c1d29, 0.23 * alpha);
                const shadowA = world(28, side * -38);
                const shadowB = world(126, side * 30);
                const shadowC = world(96, side * 54);
                fx.fillTriangle(shadowA.x, shadowA.y, shadowB.x, shadowB.y, shadowC.x, shadowC.y);

                for (let i = 0; i < 4; i++) {
                    const lane = side * (-24 + i * 16);
                    const start = world(20 + eased * 6, lane - side * 22);
                    const mid = world(68 + eased * 22, lane + side * 2);
                    const end = world(118 + eased * 8, lane + side * 20);
                    const lineAlpha = (0.9 - i * 0.08) * alpha;
                    fx.lineStyle(13, effectColor, 0.18 * lineAlpha);
                    fx.lineBetween(start.x, start.y, mid.x, mid.y);
                    fx.lineBetween(mid.x, mid.y, end.x, end.y);
                    fx.lineStyle(6, glowColor, 0.62 * lineAlpha);
                    fx.lineBetween(start.x, start.y, mid.x, mid.y);
                    fx.lineBetween(mid.x, mid.y, end.x, end.y);
                    fx.lineStyle(2, 0xffffff, 0.86 * lineAlpha);
                    fx.lineBetween(mid.x, mid.y, end.x, end.y);
                }

                const impact = world(118, side * 20);
                fx.lineStyle(2, glowColor, 0.54 * alpha);
                fx.strokeCircle(impact.x, impact.y, 18 + eased * 12);
            }

            if (swipeEcho && swipeEcho !== swipeSprite) {
                swipeEcho.setPosition(this.player.x, this.player.y - 14);
                swipeEcho.setRotation(this.getMirroredEffectRotation(baseAngle, flipY) + clawCurveBias * 0.82);
                swipeEcho.setFlipY(flipY);
                swipeEcho.setAlpha(alpha * 0.4);
                swipeEcho.setScale(targetScale * (0.88 + eased * 0.28));
            }
            if (swipeSprite) {
                swipeSprite.setPosition(this.player.x, this.player.y - 14);
                swipeSprite.setRotation(this.getMirroredEffectRotation(baseAngle, flipY) + clawCurveBias);
                swipeSprite.setFlipY(flipY);
                swipeSprite.setAlpha(alpha * 0.86);
                swipeSprite.setScale(targetScale * (0.76 + eased * 0.24));
            }
        };

        entry.tween = this.scene.tweens.add({
            targets: progress,
            t: 1,
            duration: 235,
            ease: 'Linear',
            onUpdate: () => draw(progress.t),
            onComplete: () => this._destroyAttackObjects(entry),
        });

        this._delay(112, () => { var __oc47;
            this._damageEnemiesInCone(
                baseAngle,
                hitRange,
                (((__oc47 = this.config.hitAngle) !== null && __oc47 !== void 0 ? __oc47 : 0.78)),
                originX,
                originY
            );
        });

        this.playConfiguredSound('slash');
    }

    _sanctuaryBurst(variant = null) { var __oc48, __oc49, __oc50, __oc51;
        const { target, baseAngle, side } = this._getAttackSetup({
            rangeBonus: (((__oc48 = this.config.targetRangeBonus) !== null && __oc48 !== void 0 ? __oc48 : 25)),
            duration: this._currentMotionDuration || BASIC_ATTACK_MOTION_DURATION,
            variant,
        });
        const cosA = Math.cos(baseAngle);
        const sinA = Math.sin(baseAngle);
        const perpX = -sinA;
        const perpY = cosA;
        const maxDist = this.attackRange + this.extraRange + (((__oc49 = this.config.impactRangeBonus) !== null && __oc49 !== void 0 ? __oc49 : -18));
        let impactX;
        let impactY;
        if (target) {
            const targetY = target.y - 4;
            const aimToTarget = Phaser.Math.Angle.Between(this.player.x, this.player.y, target.x, targetY);
            const targetDist = Math.min(maxDist, Phaser.Math.Distance.Between(this.player.x, this.player.y, target.x, targetY));
            impactX = this.player.x + Math.cos(aimToTarget) * targetDist;
            impactY = this.player.y + Math.sin(aimToTarget) * targetDist;
        } else {
            const targetDist = Math.min(maxDist, (((__oc50 = this.config.fallbackImpactDistance) !== null && __oc50 !== void 0 ? __oc50 : 118)));
            impactX = this.player.x + cosA * targetDist;
            impactY = (this.player.y - 8) + sinA * targetDist;
        }
        const effectTexture = this._getConfiguredEffectTexture();
        const impactRadius = (((__oc51 = this.config.impactRadius) !== null && __oc51 !== void 0 ? __oc51 : 56));
        const fittedScale = effectTexture
            ? this.getEffectScaleForVisibleSize(effectTexture, impactRadius * 2)
            : null;
        const slamSprite = effectTexture
            ? this.createEffectSprite(impactX, impactY, effectTexture, { frameMs: 52 })
                .setOrigin(0.5, 0.57)
                .setDepth(16)
                .setAlpha(0)
                .setScale(0.16)
                .setRotation(side * 0.025)
                .setBlendMode(Phaser.BlendModes.ADD)
            : null;
        const progress = { t: 0 };
        const entry = this._trackAttackObjects([slamSprite].filter(Boolean));

        const draw = (t) => { var __oc52, __oc53;
            const k = Phaser.Math.Clamp(t, 0, 1);
            const charge = Phaser.Math.Easing.Cubic.Out(Phaser.Math.Clamp(k / 0.28, 0, 1));
            const burstRaw = Phaser.Math.Clamp((k - 0.2) / 0.46, 0, 1);
            const burst = Phaser.Math.Easing.Cubic.Out(burstRaw);
            const fadeRaw = Phaser.Math.Clamp((k - 0.7) / 0.3, 0, 1);
            const fade = Phaser.Math.Easing.Quadratic.In(fadeRaw);
            const remaining = 1 - fade;

            if (slamSprite) {
                const lateral = side * 6 * (1 - burst);
                const alpha = charge * (0.3 + burst * 0.68) * remaining;
                const scaleRatio = 0.38 + burst * 0.62 + fade * 0.1;
                const scaleX = (((__oc52 = fittedScale === null || fittedScale === void 0 ? void 0 : fittedScale.x) !== null && __oc52 !== void 0 ? __oc52 : (this.config.effectScale || 0.46))) * scaleRatio;
                const scaleY = (((__oc53 = fittedScale === null || fittedScale === void 0 ? void 0 : fittedScale.y) !== null && __oc53 !== void 0 ? __oc53 : (this.config.effectScale || 0.46))) * scaleRatio;

                slamSprite
                    .setPosition(impactX - perpX * lateral, impactY - perpY * lateral)
                    .setAlpha(alpha)
                    .setScale(scaleX, scaleY)
                    .setRotation(side * (0.025 - burst * 0.02));
            }

        };

        entry.tween = this.scene.tweens.add({
            targets: progress,
            t: 1,
            duration: 300,
            ease: 'Linear',
            onUpdate: () => draw(progress.t),
            onComplete: () => this._destroyAttackObjects(entry),
        });

        this._delay(220, () => { var __oc54;
            this._damageEnemiesInRadius(
                impactX,
                impactY,
                impactRadius,
                baseAngle
            );
            if ((((__oc54 = this.scene.cameras) === null || __oc54 === void 0 ? void 0 : __oc54.main))) this.scene.cameras.main.shake(55, 0.0008);
        });

        this.playConfiguredSound('groundSlam');
    }

    _fireball(variant = null) { var __oc55, __oc56, __oc57;
        const { target, baseAngle: aimAngle, side } = this._getAttackSetup({
            rangeBonus: (((__oc55 = this.config.targetRangeBonus) !== null && __oc55 !== void 0 ? __oc55 : 130)),
            duration: this._currentMotionDuration || BASIC_ATTACK_MOTION_DURATION,
            variant,
        });
        const aimCos = Math.cos(aimAngle);
        const aimSin = Math.sin(aimAngle);
        const originX = this.player.x;
        const originY = this.player.y - 18;
        const maxDist = this.attackRange + this.extraRange + (((__oc56 = this.config.projectileRangeBonus) !== null && __oc56 !== void 0 ? __oc56 : 80));
        // 시전 손 끝에서 목표 중심으로 직선 비행 벡터 계산 (수직 오차·횡이동 방지)
        const startX = originX + aimCos * 28 - aimSin * side * 4;
        const startY = originY + aimSin * 28 + aimCos * side * 4;
        let endX;
        let endY;
        let targetDist;
        if (target) {
            const targetY = target.y - 8;
            const aimToTarget = Phaser.Math.Angle.Between(startX, startY, target.x, targetY);
            targetDist = Math.min(maxDist, Phaser.Math.Distance.Between(startX, startY, target.x, targetY) + 18);
            endX = startX + Math.cos(aimToTarget) * targetDist;
            endY = startY + Math.sin(aimToTarget) * targetDist;
        } else {
            targetDist = Math.max(40, maxDist - 28);
            endX = startX + aimCos * targetDist;
            endY = startY + aimSin * targetDist;
        }
        const baseAngle = Phaser.Math.Angle.Between(startX, startY, endX, endY);
        const cosA = Math.cos(baseAngle);
        const sinA = Math.sin(baseAngle);
        const effectTexture = this._getConfiguredEffectTexture();
        const usesImageEffect = !!effectTexture;
        const impactRadius = (((__oc57 = this.config.impactRadius) !== null && __oc57 !== void 0 ? __oc57 : 38));
        const projectileScale = effectTexture
            ? this.getEffectScaleForVisibleSize(effectTexture, impactRadius * 2).x
            : (this.config.effectScale || 0.32);
        const effectColor = this.getEffectColor(0xff7a34);
        const glowColor = this.getEffectGlowColor(0xffd86a);
        const projectile = effectTexture
            ? this.createEffectSprite(startX, startY, effectTexture, {
                frameMs: 54,
                loop: true,
                loopStart: 2,
                loopEnd: 4,
            })
                .setDepth(14)
                .setScale(projectileScale)
                .setRotation(this.getEffectRotation(baseAngle))
                .setBlendMode(Phaser.BlendModes.ADD)
            : this.scene.add.circle(startX, startY, 13, effectColor, 0.95).setDepth(14);
        const trailFx = usesImageEffect ? null : this.scene.add.graphics().setDepth(13);
        const castSpark = effectTexture
            ? this.createEffectSprite(startX, startY, effectTexture, { frameMs: 42 })
                .setDepth(15)
                .setAlpha(0.68)
                .setScale(projectileScale * 0.85)
                .setRotation(this.getEffectRotation(baseAngle))
                .setBlendMode(Phaser.BlendModes.ADD)
            : null;
        if (castSpark) {
            this.scene.tweens.add({
                targets: castSpark,
                alpha: 0,
                scaleX: castSpark.scaleX * 1.55,
                scaleY: castSpark.scaleY * 1.55,
                duration: 165,
                ease: 'Quad.easeOut',
                onComplete: () => castSpark.destroy(),
            });
        }
        const hitEnemies = new Set();
        const progress = { t: 0 };
        const entry = this._trackAttackObjects([projectile, trailFx, castSpark].filter(Boolean));

        const spawnTrail = () => {
            if (usesImageEffect) return;
            const x = projectile.x - cosA * 12 + Phaser.Math.Between(-3, 3);
            const y = projectile.y - sinA * 12 + Phaser.Math.Between(-3, 3);
            const ember = this.scene.add.circle(x, y, Phaser.Math.Between(3, 7), effectColor, 0.45)
                .setDepth(12)
                .setBlendMode(Phaser.BlendModes.ADD);
            entry.objects.push(ember);
            this.scene.tweens.add({
                targets: ember,
                alpha: 0,
                scale: 0.25,
                duration: 170,
                onComplete: () => {
                    if (ember.scene) ember.destroy();
                },
            });
        };

        const spawnImpactBurst = (x, y) => {
            if (effectTexture) {
                const burst = this.createEffectSprite(x, y, effectTexture, { frameMs: 24 })
                    .setDepth(15)
                    .setAlpha(0.84)
                    .setScale(projectileScale * 0.72)
                    .setRotation(this.getEffectRotation(baseAngle))
                    .setBlendMode(Phaser.BlendModes.ADD);
                entry.objects.push(burst);
                this.scene.tweens.add({
                    targets: burst,
                    alpha: 0,
                    scaleX: burst.scaleX * 1.32,
                    scaleY: burst.scaleY * 1.32,
                    duration: 140,
                    ease: 'Quad.easeOut',
                    onComplete: () => {
                        if (burst.scene) burst.destroy();
                    },
                });
            }

            if (usesImageEffect) return;

            const sparkFx = this.scene.add.graphics().setDepth(16);
            entry.objects.push(sparkFx);
            sparkFx.lineStyle(3, glowColor, 0.82);
            for (let i = 0; i < 7; i++) {
                const spread = baseAngle + Phaser.Math.FloatBetween(-0.9, 0.9);
                const inner = Phaser.Math.Between(8, 16);
                const outer = Phaser.Math.Between(28, 48);
                sparkFx.lineBetween(
                    x + Math.cos(spread) * inner,
                    y + Math.sin(spread) * inner,
                    x + Math.cos(spread) * outer,
                    y + Math.sin(spread) * outer
                );
            }
            this.scene.tweens.add({
                targets: sparkFx,
                alpha: 0,
                duration: 120,
                onComplete: () => {
                    if (sparkFx.scene) sparkFx.destroy();
                },
            });
        };

        const checkHits = () => {
            for (const enemy of this.player.getAllEnemies()) {
                if (!enemy.active || hitEnemies.has(enemy)) continue;
                const dist = Phaser.Math.Distance.Between(projectile.x, projectile.y, enemy.x, enemy.y);
                if (dist > impactRadius) continue;
                hitEnemies.add(enemy);
                this.applyDamage(enemy, this.getDamage(), projectile.x, projectile.y);
                this.playHitSound();
                spawnImpactBurst(projectile.x, projectile.y);
            }
        };

        entry.tween = this.scene.tweens.add({
            targets: projectile,
            x: endX,
            y: endY,
            duration: Phaser.Math.Clamp(targetDist * 1.55, 230, 430),
            ease: 'Quad.easeOut',
            onUpdate: () => {
                progress.t += 1;
                if (progress.t % 2 === 0) spawnTrail();
                if (projectile.setRotation) {
                    projectile.setRotation(this.getEffectRotation(baseAngle));
                }
                checkHits();
            },
            onComplete: () => {
                checkHits();
                this._destroyAttackObjects(entry);
            },
        });

        this.playConfiguredSound('daggerThrow');
    }

    _spawnBloodBurst(x, y, impactAngle) {
        const splat = this.scene.add.circle(x, y, 7, 0x550008, 0.7).setDepth(8);
        this.scene.tweens.add({
            targets: splat,
            scale: 2.0,
            alpha: 0,
            duration: 340,
            onComplete: () => splat.destroy(),
        });

        const core = this.scene.add.circle(x, y, 4.5, 0xcc0011, 0.95).setDepth(9);
        this.scene.tweens.add({
            targets: core,
            scale: 2.6,
            alpha: 0,
            duration: 240,
            onComplete: () => core.destroy(),
        });

        const slit = this.scene.add.graphics().setDepth(10);
        const crossX = Math.cos(impactAngle + Math.PI / 2);
        const crossY = Math.sin(impactAngle + Math.PI / 2);
        slit.lineStyle(3, 0xffd9d9, 0.9);
        slit.lineBetween(x - crossX * 9, y - crossY * 9, x + crossX * 9, y + crossY * 9);
        slit.lineStyle(1, 0x2b0010, 0.8);
        slit.lineBetween(x - crossX * 5, y - crossY * 5, x + crossX * 5, y + crossY * 5);
        this.scene.tweens.add({
            targets: slit,
            alpha: 0,
            scaleX: 1.25,
            scaleY: 0.65,
            duration: 180,
            onComplete: () => slit.destroy(),
        });

        const dropletCount = 9;
        for (let i = 0; i < dropletCount; i++) {
            const spread = impactAngle + (Math.random() - 0.5) * Math.PI * 1.3;
            const speed = 45 + Math.random() * 65;
            const radius = 1.3 + Math.random() * 1.8;
            const color = Math.random() < 0.4 ? 0xaa0010 : 0xdd2020;
            const drop = this.scene.add.circle(x, y, radius, color, 0.95).setDepth(9);
            const dx = Math.cos(spread) * speed;
            const dy = Math.sin(spread) * speed;
            this.scene.tweens.add({
                targets: drop,
                x: x + dx,
                y: y + dy,
                alpha: 0,
                scale: 0.35,
                duration: 320 + Math.random() * 180,
                ease: 'Quad.easeOut',
                onComplete: () => drop.destroy(),
            });
        }
    }

    destroy() { var __oc58;
        const tweens = (((__oc58 = this.scene) === null || __oc58 === void 0 ? void 0 : __oc58.tweens));
        for (const entry of this._activeThrusts) {
            if (entry.tween && tweens) tweens.remove(entry.tween);
            for (const object of entry.objects) {
                if (object && object.scene) object.destroy();
            }
        }
        this._activeThrusts = [];

        for (const blade of this._bladePool) {
            if (blade && blade.scene) blade.destroy();
        }
        this._bladePool = [];
        super.destroy();
    }
}
