import { ENEMY_TYPES, WAVE_CONFIG, GAME_WIDTH, GAME_HEIGHT, WORLD_SIZE } from '../utils/Constants.js?v=20261202-elite-v1&resp=20261210-v1';
import { Enemy } from '../entities/Enemy.js?v=20261120-fastload-v2&elite=20261202-v1';
import { SpriteFactory } from '../utils/SpriteFactory.js?v=20261120-fastload-v2';

const MAX_RESTORED_ENEMIES = 500;

export class EnemyManager {
    constructor(scene, options = {}) { var __oc0, __oc1, __oc2, __oc3, __oc4, __oc5;
        this.scene = scene;
        this.pool = scene.physics.add.group({
            classType: Enemy,
            runChildUpdate: false,
        });
        this._warmPoolTarget = (((__oc0 = options.warmPoolSize) !== null && __oc0 !== void 0 ? __oc0 : 50));
        this._warmBatchSize = (((__oc1 = options.warmBatchSize) !== null && __oc1 !== void 0 ? __oc1 : 8));
        this._warmBatchDelay = (((__oc2 = options.warmBatchDelay) !== null && __oc2 !== void 0 ? __oc2 : 70));
        this._warmPoolTimer = null;
        this._inactiveEnemies = [];

        SpriteFactory.ensureEnemyTexture(scene, 'goblin');
        this._createInactiveEnemies(Math.min((((__oc3 = options.initialPoolSize) !== null && __oc3 !== void 0 ? __oc3 : 50)), this._warmPoolTarget));

        this.spawnTimer = WAVE_CONFIG.baseSpawnInterval * 0.75;
        this.eliteTimer = 0;
        this.gameTime = 0;
        this.difficultyMultiplier = 1;

        // Dungeon Break system
        this.dungeonBreakSchedule = [
            { time: 90,  duration: 15, multiplier: 2.5, name: 'D급 게이트' },
            { time: 240, duration: 20, multiplier: 3.0, name: 'C급 게이트' },
            { time: 480, duration: 25, multiplier: 4.0, name: 'B급 게이트' },
            { time: 720, duration: 30, multiplier: 5.0, name: 'A급 게이트' },
        ];
        this.activeDungeonBreak = null;
        this.triggeredBreaks = [];

        // Quest system
        this.quests = [];
        this.questCheckTimer = 0;
        this.lastQuestTime = 0;

        // Quest definitions
        this.questTemplates = [
            { type: 'kill', target: 20, description: '적 20마리 처치', reward: 50 },
            { type: 'kill', target: 50, description: '적 50마리 처치', reward: 150 },
            { type: 'survive', target: 30, description: '30초 동안 생존', reward: 80 },
            { type: 'killType', targetType: 'orc', target: 5, description: '오크 5마리 처치', reward: 100 },
            { type: 'killType', targetType: 'antSoldier', target: 10, description: '개미 병사 10마리 처치', reward: 80 },
        ];
        this.killCounters = {};

        // Cached arrays for getAllEnemies/getActiveEnemies (invalidated each frame)
        this._cachedActiveEnemies = [];
        this._activeEnemiesDirtyFrame = -1;

        if (this.pool.getLength() < this._warmPoolTarget) {
            this._warmPoolTimer = scene.time.delayedCall((((__oc4 = options.warmupDelay) !== null && __oc4 !== void 0 ? __oc4 : 650)), () => this._warmPool());
        }

        const openingWaveDelay = (((__oc5 = options.openingWaveDelay) !== null && __oc5 !== void 0 ? __oc5 : 320));
        if (Number.isFinite(openingWaveDelay) && openingWaveDelay >= 0) {
            this._openingWaveTimer = scene.time.delayedCall(openingWaveDelay, () => {
                this._openingWaveTimer = null;
                this._spawnOpeningWave();
            });
        } else {
            this._openingWaveTimer = null;
        }
    }

    _createInactiveEnemy(trackInactive = true) {
        const enemy = new Enemy(this.scene, -100, -100);
        enemy.setActive(false);
        enemy.setVisible(false);
        enemy.body.enable = false;
        enemy._inInactiveStack = false;
        this.pool.add(enemy);
        if (trackInactive) this.releaseInactiveEnemy(enemy);
        return enemy;
    }

    _createInactiveEnemies(count) {
        for (let i = 0; i < count; i++) {
            this._createInactiveEnemy();
        }
    }

    _getInactiveEnemy() {
        while (this._inactiveEnemies.length > 0) {
            const enemy = this._inactiveEnemies.pop();
            if (enemy && !enemy.active && enemy.scene) {
                enemy._inInactiveStack = false;
                return enemy;
            }
        }
        return this._createInactiveEnemy(false);
    }

    releaseInactiveEnemy(enemy) {
        if (!enemy || enemy.active || enemy._inInactiveStack) return;
        enemy._inInactiveStack = true;
        this._inactiveEnemies.push(enemy);
        this._activeEnemiesDirtyFrame = -1;
    }

    _warmPool() {
        if (!this.scene || !this.pool) return;
        const remaining = this._warmPoolTarget - this.pool.getLength();
        if (remaining <= 0) {
            this._warmPoolTimer = null;
            return;
        }

        this._createInactiveEnemies(Math.min(this._warmBatchSize, remaining));
        this._warmPoolTimer = this.scene.time.delayedCall(this._warmBatchDelay, () => this._warmPool());
    }

    update(time, delta) { var __oc6;
        this.gameTime += delta;
        const minutes = this.gameTime / 60000;
        const seconds = this.gameTime / 1000;

        // Update difficulty: linear base + late-game acceleration
        // Fewer enemies on screen → each one is individually tougher
        this._updateDungeonBreak(seconds);
        this.difficultyMultiplier = this._getDifficultyMultiplier(minutes);

        // Spawn timer
        const interval = this._getSpawnInterval(minutes);

        this.spawnTimer += delta;
        if (this.spawnTimer >= interval) {
            this.spawnTimer = 0;
            this._spawnWave(minutes);
        }

        // Elite enemy spawn (every 45 seconds after 3 minutes)
        if (minutes >= 3) {
            this.eliteTimer += delta;
            const eliteInterval = this._getEliteInterval(minutes);
            if (this.eliteTimer >= eliteInterval) {
                this.eliteTimer = 0;
                this._spawnElite(minutes);
            }
        }

        // Update active enemies
        const player = this.scene.player;
        if (!player) return;

        const target = (((__oc6 = player.getHurtboxCenter) === null || __oc6 === void 0 ? void 0 : __oc6.call(player))) || player;
        if (!this._despawnDist) {
            this._despawnDist = WORLD_SIZE * 0.75;
            this._despawnDistSq = this._despawnDist * this._despawnDist;
        }

        const children = this.pool.getChildren();
        let activeCount = 0;
        for (let i = 0; i < children.length; i++) {
            if (children[i].active) activeCount++;
        }
        this._lastActiveCount = activeCount;
        Enemy._beginFrame(this.scene, activeCount);

        for (let i = 0; i < children.length; i++) {
            const enemy = children[i];
            if (enemy.active) {
                enemy.update(time, delta, target.x, target.y);

                // Despawn distance based on world size (mobs spawn from world edges)
                const dx = player.x - enemy.x;
                const dy = player.y - enemy.y;
                if (dx * dx + dy * dy > this._despawnDistSq) {
                    this._deactivateEnemy(enemy);
                }
            }
        }

        // Update quests
        this._updateQuests(seconds);
    }

    _getPressureStepCount() {
        return Array.isArray(this.triggeredBreaks) ? this.triggeredBreaks.length : 0;
    }

    _getProgressPressure(minutes) {
        const lateMinutes = Math.max(0, minutes - 12);
        return 1 + this._getPressureStepCount() * 0.08 + minutes * 0.012 + lateMinutes * 0.01;
    }

    _getDifficultyMultiplier(minutes) {
        const lateMinutes = Math.max(0, minutes - 12);
        const base = 1
            + minutes * 0.32
            + Math.pow(minutes / 18, 2) * 2.7
            + lateMinutes * 0.035;
        return base * (1 + this._getPressureStepCount() * 0.045);
    }

    _getActiveEnemyCap() {
        const isMobile = typeof window !== 'undefined' && (
            window.innerWidth <= 900
            || ('ontouchstart' in window)
            || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0)
        );
        return isMobile ? 125 : 180;
    }

    _getRawMaxEnemies(minutes) {
        const lateRamp = Math.max(0, minutes - 12) * 4 + Math.max(0, minutes - 22) * 2;
        return Math.floor(
            WAVE_CONFIG.maxEnemiesOnScreen
            + minutes * 7
            + lateRamp
            + this._getPressureStepCount() * 6
        );
    }

    _getEnemyStatProfile(minutes, { elite = false } = {}) {
        const difficulty = this._getDifficultyMultiplier(minutes);
        const steps = this._getPressureStepCount();
        const lateMinutes = Math.max(0, minutes - 12);
        const rawMax = this._getRawMaxEnemies(minutes);
        const cap = this._getActiveEnemyCap();
        const overflowMult = rawMax > cap ? Math.min(2.2, rawMax / cap) : 1;

        const hp = difficulty * (1 + steps * 0.035 + lateMinutes * 0.012) * overflowMult;
        const attack = 1 + (difficulty - 1) * 0.42 + steps * 0.04 + lateMinutes * 0.018;
        const speed = 1 + (difficulty - 1) * 0.045 + steps * 0.015 + lateMinutes * 0.004;
        const xp = (1 + (difficulty - 1) * 0.52 + steps * 0.04) * overflowMult;

        if (!elite) return { hp, attack, speed, xp };
        return {
            hp: hp * 3,
            attack: attack * 1.18,
            speed: speed * 1.08,
            xp: xp * 2.35,
        };
    }

    _getSpawnInterval(minutes) {
        const base = WAVE_CONFIG.baseSpawnInterval;
        const min = WAVE_CONFIG.minSpawnInterval;
        const smoothRamp = min + (base - min) / (1 + minutes * 0.24 + Math.pow(minutes / 16, 2) * 1.2);
        const floor = Math.max(175, 230 - minutes * 1.5);
        return Math.max(floor, smoothRamp / this._getProgressPressure(minutes));
    }

    _getWaveCount(minutes) {
        const lateRamp = Math.max(0, minutes - 10) * 0.45 + Math.max(0, minutes - 20) * 0.25;
        return Math.max(1, Math.floor(
            WAVE_CONFIG.baseEnemiesPerSpawn
            + minutes * WAVE_CONFIG.extraEnemiesPerMinute
            + lateRamp
            + this._getPressureStepCount() * 0.75
        ));
    }

    _getMaxEnemies(minutes) {
        return Math.min(this._getRawMaxEnemies(minutes), this._getActiveEnemyCap());
    }

    _getEliteInterval(minutes) {
        const ramp = 1 + Math.max(0, minutes - 3) * 0.09 + this._getPressureStepCount() * 0.035;
        return Math.max(14000, 45000 / ramp);
    }

    // --- Dungeon Break System ---
    _updateDungeonBreak(seconds) {
        // Check for new dungeon breaks
        for (const schedule of this.dungeonBreakSchedule) {
            if (seconds >= schedule.time && !this.triggeredBreaks.includes(schedule.time)) {
                this.triggeredBreaks.push(schedule.time);
                this._triggerDungeonBreak(schedule);
            }
        }

        // Check if active break has ended
        if (this.activeDungeonBreak) {
            if (seconds >= this.activeDungeonBreak.endTime) {
                this._endDungeonBreak();
            }
        }
    }

    _triggerDungeonBreak(schedule) {
        this.activeDungeonBreak = {
            ...schedule,
            endTime: this.gameTime / 1000 + schedule.duration,
        };

        const scene = this.scene;

        // Sound
        if (scene.soundManager) scene.soundManager.play('dungeonBreak');

        // System warning messages
        if (scene.systemMessage) {
            scene.systemMessage.show('[경고]', [
                '던전 브레이크가 발생했습니다!',
                `${schedule.name} 돌파 - 다량의 마수가 출현합니다.`,
                `${schedule.duration}초간 지속됩니다.`,
            ], { duration: 4000, type: 'warning' });
        }

        // Camera shake
        scene.cameras.main.shake(500, 0.012);

        // Red screen flash
        const cam = scene.cameras.main;
        const flash = scene.add.rectangle(
            cam.width / 2, cam.height / 2,
            cam.width, cam.height, 0xff0000, 0
        ).setDepth(45).setScrollFactor(0);

        scene.tweens.add({
            targets: flash,
            alpha: 0.15,
            duration: 300,
            yoyo: true,
            repeat: 2,
            onComplete: () => flash.destroy(),
        });

        // Warning border effect
        this._dungeonBreakBorder = scene.add.rectangle(
            cam.width / 2, cam.height / 2,
            cam.width - 4, cam.height - 4, 0x000000, 0
        ).setDepth(95).setScrollFactor(0).setStrokeStyle(3, 0xff2222, 0.6);

        // Pulsing border
        scene.tweens.add({
            targets: this._dungeonBreakBorder,
            alpha: 0.3,
            duration: 500,
            yoyo: true,
            repeat: -1,
        });
    }

    syncScreenLayout() { var __oc7, __oc8;
        const border = this._dungeonBreakBorder;
        const cam = (((__oc8 = (__oc7 = this.scene) === null || __oc7 === void 0 ? void 0 : __oc7.cameras) === null || __oc8 === void 0 ? void 0 : __oc8.main));
        if (!((border === null || border === void 0 ? void 0 : border.active)) || !cam) return;
        border.setPosition(cam.width / 2, cam.height / 2);
        border.setSize(Math.max(1, cam.width - 4), Math.max(1, cam.height - 4));
    }

    _endDungeonBreak() { var __oc9;
        this.activeDungeonBreak = null;

        if (this._dungeonBreakBorder) {
            this.scene.tweens.killTweensOf(this._dungeonBreakBorder);
            this._dungeonBreakBorder.destroy();
            this._dungeonBreakBorder = null;
        }

        if (this.scene.systemMessage) {
            this.scene.systemMessage.show('[시스템]', [
                '던전 브레이크가 종료되었습니다.',
                '보상: 경험치 보너스 지급.',
            ], { duration: 2500, type: 'info' });
        }

        // Bonus XP. A level from this grant must open the skill screen, same as quests.
        const leveled = (((__oc9 = this.scene.player) === null || __oc9 === void 0 ? void 0 : __oc9.addXP(100)));
        if (leveled && this.scene.onLevelUp) {
            this.scene.onLevelUp();
        }
    }

    isDungeonBreakActive() {
        return this.activeDungeonBreak !== null;
    }

    // --- Quest System ---
    _updateQuests(seconds) {
        this.questCheckTimer += this.scene.game.loop.delta;

        // Generate new quest every 60 seconds
        if (seconds - this.lastQuestTime > 60 && this.quests.length < 2) {
            this._generateQuest(seconds);
        }

        // Check quest completion
        for (let i = this.quests.length - 1; i >= 0; i--) {
            const quest = this.quests[i];
            let completed = false;

            if (quest.type === 'kill') {
                const player = this.scene.player;
                if (player && player.kills - quest.startKills >= quest.target) {
                    this._completeQuest(i);
                    completed = true;
                }
            } else if (quest.type === 'survive') {
                if (seconds - quest.startTime >= quest.target) {
                    this._completeQuest(i);
                    completed = true;
                }
            } else if (quest.type === 'killType') {
                const count = (this.killCounters[quest.targetType] || 0) - (quest.startCount || 0);
                if (count >= quest.target) {
                    this._completeQuest(i);
                    completed = true;
                }
            }

            // Quest timeout (120 seconds) - skip if already completed
            if (!completed && quest.type !== 'survive' && seconds - quest.startTime > 120) {
                this.quests.splice(i, 1);
                if (this.scene.systemMessage) {
                    this.scene.systemMessage.show('[시스템]', ['퀘스트 시간이 초과되었습니다.'], { duration: 2000 });
                }
            }
        }
    }

    _generateQuest(seconds) { var __oc10;
        const template = Phaser.Utils.Array.GetRandom(this.questTemplates);
        const quest = {
            ...template,
            startTime: seconds,
            startKills: (((__oc10 = this.scene.player) === null || __oc10 === void 0 ? void 0 : __oc10.kills)) || 0,
            startCount: this.killCounters[template.targetType] || 0,
        };

        this.quests.push(quest);
        this.lastQuestTime = seconds;

        if (this.scene.soundManager) this.scene.soundManager.play('quest');

        if (this.scene.systemMessage) {
            this.scene.systemMessage.show('[일일 퀘스트]', [
                quest.description,
                `보상: 경험치 +${quest.reward}`,
            ], { duration: 3500, type: 'quest' });
        }
    }

    _completeQuest(index) { var __oc11;
        const quest = this.quests[index];
        this.quests.splice(index, 1);

        // Give reward
        const leveled = (((__oc11 = this.scene.player) === null || __oc11 === void 0 ? void 0 : __oc11.addXP(quest.reward)));

        if (this.scene.soundManager) this.scene.soundManager.play('quest');

        if (this.scene.systemMessage) {
            this.scene.systemMessage.show('[퀘스트 완료]', [
                `${quest.description} - 완료!`,
                `경험치 +${quest.reward} 획득`,
            ], { duration: 3000, type: 'quest' });
        }

        if (leveled && this.scene.onLevelUp) {
            this.scene.onLevelUp();
        }
    }

    onEnemyKilled(typeKey) {
        if (!this.killCounters[typeKey]) this.killCounters[typeKey] = 0;
        this.killCounters[typeKey]++;
    }

    getActiveQuests() {
        return this.quests;
    }

    // --- Spawning ---
    _spawnOpeningWave() { var __oc12;
        if (!(((__oc12 = this.scene) === null || __oc12 === void 0 ? void 0 : __oc12.player)) || this.scene.player.isDead) return;
        const openingTypes = ['goblin', 'goblin', 'antSoldier'];
        for (let i = 0; i < openingTypes.length; i++) {
            const pos = this._getSpawnPosition(72, 140);
            this._spawnEnemy(openingTypes[i], pos.x, pos.y);
        }
    }

    _spawnWave(minutes) {
        const count = this._getWaveCount(minutes);
        const activeCount = this.getActiveEnemies().length;

        // Max enemies scales with time: keep early screens lively, then open up.
        const maxEnemies = this._getMaxEnemies(minutes);
        if (activeCount >= maxEnemies) return;

        const toSpawn = Math.min(count, maxEnemies - activeCount);

        for (let i = 0; i < toSpawn; i++) {
            const typeKey = this._selectEnemyType(minutes);
            const pos = this._getSpawnPosition();
            this._spawnEnemy(typeKey, pos.x, pos.y);
        }
    }

    _selectEnemyType(minutes) {
        // Weighted spawn table - later enemies replace earlier ones gradually
        const table = {
            goblin:         10,
            steelFangLycan: minutes >= 0.75 ? 7 : 0,
            antSoldier:     minutes >= 1.5 ? 8 : 0,
            orc:            minutes >= 1   ? 6 : 0,
            iceBear:        minutes >= 2   ? 7 : 0,
            iceElf:         minutes >= 4   ? 6 : 0,
            stoneGolem:     minutes >= 5   ? 5 : 0,
            darkMage:       minutes >= 5   ? 6 : 0,
            ironKnight:     minutes >= 8   ? 5 : 0,
            demonWarrior:   minutes >= 10  ? 4 : 0,
        };

        // Reduce early enemy weight in late game
        if (minutes >= 8) table.goblin = 4;
        if (minutes >= 12) { table.goblin = 2; table.steelFangLycan = 4; table.antSoldier = 4; }

        const entries = Object.entries(table).filter(([, w]) => w > 0);
        const totalWeight = entries.reduce((sum, [, w]) => sum + w, 0);
        let roll = Math.random() * totalWeight;

        for (const [type, weight] of entries) {
            roll -= weight;
            if (roll <= 0) return type;
        }
        return entries[0][0];
    }

    _getSpawnPosition(bufferMin = 110, bufferMax = 220) { var __oc13;
        const player = this.scene.player;
        const cam = (((__oc13 = this.scene.cameras) === null || __oc13 === void 0 ? void 0 : __oc13.main));
        if (player && cam) {
            const halfW = cam.width / cam.zoom / 2;
            const halfH = cam.height / cam.zoom / 2;
            const buffer = Phaser.Math.Between(bufferMin, bufferMax);
            const edge = Phaser.Math.Between(0, 3);
            let x, y;
            switch (edge) {
                case 0:
                    x = player.x + Phaser.Math.Between(-halfW, halfW);
                    y = player.y - halfH - buffer;
                    break;
                case 1:
                    x = player.x + Phaser.Math.Between(-halfW, halfW);
                    y = player.y + halfH + buffer;
                    break;
                case 2:
                    x = player.x - halfW - buffer;
                    y = player.y + Phaser.Math.Between(-halfH, halfH);
                    break;
                default:
                    x = player.x + halfW + buffer;
                    y = player.y + Phaser.Math.Between(-halfH, halfH);
                    break;
            }
            return {
                x: Phaser.Math.Clamp(x, 60, WORLD_SIZE - 60),
                y: Phaser.Math.Clamp(y, 60, WORLD_SIZE - 60),
            };
        }

        const margin = 60;

        // Fallback: spawn from world map edges.
        const edge = Phaser.Math.Between(0, 3);
        let x, y;
        switch (edge) {
            case 0: // top edge
                x = Phaser.Math.Between(margin, WORLD_SIZE - margin);
                y = Phaser.Math.Between(margin, margin + 40);
                break;
            case 1: // bottom edge
                x = Phaser.Math.Between(margin, WORLD_SIZE - margin);
                y = Phaser.Math.Between(WORLD_SIZE - margin - 40, WORLD_SIZE - margin);
                break;
            case 2: // left edge
                x = Phaser.Math.Between(margin, margin + 40);
                y = Phaser.Math.Between(margin, WORLD_SIZE - margin);
                break;
            case 3: // right edge
                x = Phaser.Math.Between(WORLD_SIZE - margin - 40, WORLD_SIZE - margin);
                y = Phaser.Math.Between(margin, WORLD_SIZE - margin);
                break;
        }

        return { x, y };
    }

    _spawnEnemy(typeKey, x, y) {
        if (!ENEMY_TYPES[typeKey]) return null;
        SpriteFactory.ensureEnemyTexture(this.scene, typeKey);
        const enemy = this._getInactiveEnemy();

        const minutes = this.gameTime / 60000;
        enemy.spawn(typeKey, ENEMY_TYPES[typeKey], this.difficultyMultiplier, x, y, this._getEnemyStatProfile(minutes));
        enemy._inInactiveStack = false;
        this._activeEnemiesDirtyFrame = -1;
        return enemy;
    }

    _countActiveElites() {
        const children = this.pool ? this.pool.getChildren() : null;
        if (!children) return 0;
        let elites = 0;
        for (let i = 0; i < children.length; i++) {
            const e = children[i];
            if (e && e.active && e.isElite) elites++;
        }
        return elites;
    }

    _shouldEnableEliteGlow() {
        if (this.scene && this.scene._lowQuality) return false;
        const activeCount = this._lastActiveCount || 0;
        if (activeCount > 120) return false;
        return this._countActiveElites() < 2;
    }

    _spawnElite(minutes) {
        // Pick a strong enemy type for elite
        const elitePool = [];
        if (minutes >= 2) elitePool.push('steelFangLycan');
        if (minutes >= 3) elitePool.push('orc', 'iceBear');
        if (minutes >= 4) elitePool.push('iceElf');
        if (minutes >= 5) elitePool.push('stoneGolem');
        if (minutes >= 8) elitePool.push('ironKnight');
        if (minutes >= 10) elitePool.push('demonWarrior');
        if (elitePool.length === 0) return;

        // 알 수 없거나 이전 캐시에서 누락된 적 타입으로 정예 생성 시 TypeError 방지
        const validPool = elitePool.filter(k => ENEMY_TYPES && ENEMY_TYPES[k]);
        const candidatePool = validPool.length > 0 ? validPool : Object.keys(ENEMY_TYPES || {});
        if (candidatePool.length === 0) return;

        const typeKey = Phaser.Utils.Array.GetRandom(candidatePool);
        const typeData = ENEMY_TYPES && ENEMY_TYPES[typeKey];
        if (!typeKey || !typeData) return;
        SpriteFactory.ensureEnemyTexture(this.scene, typeKey);
        const pos = this._getSpawnPosition();

        const enemy = this._getInactiveEnemy();
        if (!enemy) return;

        if (enemy.spawn(typeKey, typeData, this.difficultyMultiplier, pos.x, pos.y, this._getEnemyStatProfile(minutes, { elite: true })) === false) return;
        enemy._inInactiveStack = false;
        this._activeEnemiesDirtyFrame = -1;
        enemy.isElite = true;

        // Elite visual: larger size + red tint + conditional glow + name label
        enemy.setScale(enemy.scaleX * 1.5, enemy.scaleY * 1.5);
        enemy._restScaleX = enemy.scaleX;
        enemy._restScaleY = enemy.scaleY;
        enemy.setTint(0xff6644);
        if (this._shouldEnableEliteGlow()) {
            try {
                enemy.enableFilters();
                enemy._eliteGlow = enemy.filters.internal.addGlow(0xff4400, 4, 0, 1, false, 6, 6);
            } catch (e) { /* filters not available */ }
        }

        const name = typeData.name || typeKey;
        const label = this.scene.add.text(enemy.x, enemy.y - 30, `★ ${name}`, {
            fontSize: '12px', fontFamily: 'Arial', fontStyle: 'bold',
            color: '#ff8844', stroke: '#000000', strokeThickness: 2,
        }).setOrigin(0.5).setDepth(50).setScrollFactor(1);

        // Track label to update position
        enemy._eliteLabel = label;
        enemy._originalUpdate = enemy.update;
        enemy._originalDie = enemy.die;
        const originalUpdate = enemy.update.bind(enemy);
        enemy.update = function(time, delta, px, py) {
            originalUpdate(time, delta, px, py);
            if (this._eliteLabel) {
                this._eliteLabel.setPosition(this.x, this.y - 30);
            }
        };

        // Clean up label on death — restore BOTH update and die so pool reuse
        // doesn't stack wrappers on repeated elite promotions.
        const originalDie = enemy.die.bind(enemy);
        enemy.die = function() {
            this._eliteDeathPending = true;
            if (this._eliteLabel) { this._eliteLabel.destroy(); this._eliteLabel = null; }
            try { if (this._eliteGlow && this.filters) { this.filters.internal.remove(this._eliteGlow); this._eliteGlow = null; } } catch (e) { /* silent */ }
            this.isElite = false;
            this.update = this._originalUpdate || this.update;
            this.die = this._originalDie || this.die;
            this._originalUpdate = null;
            this._originalDie = null;
            originalDie();
        };

        // System message
        if (this.scene.systemMessage) {
            this.scene.systemMessage.show('[경고]', [
                `엘리트 ${name}이(가) 출현했습니다!`,
            ], { duration: 2500, type: 'warning' });
        }

        if (this.scene.cameras) {
            this.scene.cameras.main.shake(200, 0.006);
        }
    }

    _applyEliteState(enemy) {
        if (!((enemy === null || enemy === void 0 ? void 0 : enemy.active)) || !ENEMY_TYPES[enemy.enemyType]) return;
        this._clearEliteState(enemy);
        enemy.isElite = true;

        enemy.setScale(enemy.scaleX * 1.5, enemy.scaleY * 1.5);
        enemy._restScaleX = enemy.scaleX;
        enemy._restScaleY = enemy.scaleY;
        enemy.setTint(0xff6644);
        if (this._shouldEnableEliteGlow()) {
            try {
                enemy.enableFilters();
                enemy._eliteGlow = enemy.filters.internal.addGlow(0xff4400, 4, 0, 1, false, 6, 6);
            } catch (e) { /* filters not available */ }
        }

        const name = ENEMY_TYPES[enemy.enemyType].name;
        const label = this.scene.add.text(enemy.x, enemy.y - 30, `ELITE ${name}`, {
            fontSize: '12px', fontFamily: 'Arial', fontStyle: 'bold',
            color: '#ff8844', stroke: '#000000', strokeThickness: 2,
        }).setOrigin(0.5).setDepth(50).setScrollFactor(1);

        enemy._eliteLabel = label;
        enemy._originalUpdate = enemy.update;
        enemy._originalDie = enemy.die;
        const originalUpdate = enemy.update.bind(enemy);
        enemy.update = function(time, delta, px, py) {
            originalUpdate(time, delta, px, py);
            if (this._eliteLabel) {
                this._eliteLabel.setPosition(this.x, this.y - 30);
            }
        };

        const originalDie = enemy.die.bind(enemy);
        enemy.die = function() {
            this._eliteDeathPending = true;
            if (this._eliteLabel) { this._eliteLabel.destroy(); this._eliteLabel = null; }
            try { if (this._eliteGlow && this.filters) { this.filters.internal.remove(this._eliteGlow); this._eliteGlow = null; } } catch (e) { /* silent */ }
            this.isElite = false;
            this.update = this._originalUpdate || this.update;
            this.die = this._originalDie || this.die;
            this._originalUpdate = null;
            this._originalDie = null;
            originalDie();
        };
    }

    _clearEliteState(enemy) {
        if (!enemy) return;
        if (enemy._eliteLabel) {
            enemy._eliteLabel.destroy();
            enemy._eliteLabel = null;
        }
        try {
            if (enemy._eliteGlow && enemy.filters) {
                enemy.filters.internal.remove(enemy._eliteGlow);
            }
        } catch (e) { /* filters may already be gone */ }
        enemy._eliteGlow = null;
        enemy.isElite = false;
        enemy._eliteDeathPending = false;
        enemy.update = Enemy.prototype.update;
        enemy.die = Enemy.prototype.die;
        enemy._originalUpdate = null;
        enemy._originalDie = null;
    }

    _deactivateEnemy(enemy) {
        if (!enemy) return;
        this._clearEliteState(enemy);
        enemy.setActive(false);
        enemy.setVisible(false);
        if (enemy.body) {
            enemy.body.enable = false;
            enemy.body.setVelocity(0, 0);
        }
        if (enemy._aura) {
            enemy._aura.setVisible(false).setActive(false);
        }
        this.releaseInactiveEnemy(enemy);
    }

    cancelOpeningWave() {
        if (this._openingWaveTimer) {
            this._openingWaveTimer.remove(false);
            this._openingWaveTimer = null;
        }
    }

    getActiveEnemySnapshots(limit = Infinity) { var __oc14, __oc15, __oc16, __oc17;
        const max = Number.isFinite(limit) ? Math.max(0, limit) : Infinity;
        const snapshots = [];
        const enemies = this.getActiveEnemies();

        for (let i = 0; i < enemies.length && snapshots.length < max; i++) {
            const enemy = enemies[i];
            if (!((enemy === null || enemy === void 0 ? void 0 : enemy.active)) || !ENEMY_TYPES[enemy.enemyType]) continue;
            snapshots.push({
                typeKey: enemy.enemyType,
                x: Math.round(enemy.x * 10) / 10,
                y: Math.round(enemy.y * 10) / 10,
                hp: Math.max(1, Math.round(enemy.hp || 1)),
                maxHp: Math.max(1, Math.round(enemy.maxHp || 1)),
                attack: Math.max(0, Math.round(enemy.attack || 0)),
                speed: Math.max(0, Math.round((enemy.speed || 0) * 10) / 10),
                xpValue: Math.max(0, Math.round(enemy.xpValue || 0)),
                isElite: !!enemy.isElite,
                slowMultiplier: Number.isFinite(enemy.slowMultiplier) ? enemy.slowMultiplier : 1,
                slowDuration: Math.max(0, Math.round(enemy.slowDuration || 0)),
                knockbackTimer: Math.max(0, Math.round(enemy.knockbackTimer || 0)),
                rangedCooldown: Math.max(0, Math.round(enemy.rangedCooldown || 0)),
                meleeCooldown: Math.max(0, Math.round(enemy.meleeCooldown || 0)),
                vx: Math.round(((((__oc15 = (__oc14 = enemy.body) === null || __oc14 === void 0 ? void 0 : __oc14.velocity) === null || __oc15 === void 0 ? void 0 : __oc15.x)) || 0) * 10) / 10,
                vy: Math.round(((((__oc17 = (__oc16 = enemy.body) === null || __oc16 === void 0 ? void 0 : __oc16.velocity) === null || __oc17 === void 0 ? void 0 : __oc17.y)) || 0) * 10) / 10,
                flipX: !!enemy.flipX,
            });
        }

        return snapshots;
    }

    restoreActiveEnemies(savedEnemies) {
        this.cancelOpeningWave();
        for (const enemy of this.pool.getChildren()) {
            if (enemy.active) this._deactivateEnemy(enemy);
        }

        if (!Array.isArray(savedEnemies)) return 0;

        let restored = 0;
        for (const saved of savedEnemies.slice(0, MAX_RESTORED_ENEMIES)) {
            if (!((saved === null || saved === void 0 ? void 0 : saved.typeKey)) || !ENEMY_TYPES[saved.typeKey]) continue;
            const x = Phaser.Math.Clamp(Number(saved.x) || WORLD_SIZE / 2, 60, WORLD_SIZE - 60);
            const y = Phaser.Math.Clamp(Number(saved.y) || WORLD_SIZE / 2, 60, WORLD_SIZE - 60);
            const enemy = this._spawnEnemy(saved.typeKey, x, y);
            if (!enemy) continue;

            enemy.maxHp = Math.max(1, Number(saved.maxHp) || enemy.maxHp || 1);
            enemy.hp = Phaser.Math.Clamp(Number(saved.hp) || enemy.maxHp, 1, enemy.maxHp);
            if (Number.isFinite(saved.attack)) enemy.attack = saved.attack;
            if (Number.isFinite(saved.speed)) enemy.speed = saved.speed;
            if (Number.isFinite(saved.xpValue)) enemy.xpValue = saved.xpValue;
            enemy.slowMultiplier = Number.isFinite(saved.slowMultiplier) ? saved.slowMultiplier : 1;
            enemy.slowDuration = Math.max(0, Number(saved.slowDuration) || 0);
            enemy.knockbackTimer = Math.max(0, Number(saved.knockbackTimer) || 0);
            enemy.rangedCooldown = Math.max(0, Number(saved.rangedCooldown) || 0);
            enemy.meleeCooldown = Math.max(0, Number(saved.meleeCooldown) || 0);
            enemy.setFlipX(!!saved.flipX);
            if (enemy.body) {
                enemy.body.enable = true;
                enemy.body.setVelocity(Number(saved.vx) || 0, Number(saved.vy) || 0);
            }

            if (saved.isElite) {
                this._applyEliteState(enemy);
            } else if (enemy.slowDuration > 0) {
                enemy.setTint(0x8888ff);
            }

            restored++;
        }
        this._activeEnemiesDirtyFrame = -1;
        return restored;
    }

    getActiveEnemies() {
        // Cache the filtered result per frame without allocating a new array every call.
        const currentFrame = this.scene.game.loop.frame;
        if (this._activeEnemiesDirtyFrame !== currentFrame || !this._cachedActiveEnemies) {
            const cache = this._cachedActiveEnemies || [];
            cache.length = 0;
            const children = this.pool.getChildren();
            for (let i = 0; i < children.length; i++) {
                const enemy = children[i];
                if (enemy.active) cache.push(enemy);
            }
            this._cachedActiveEnemies = cache;
            this._activeEnemiesDirtyFrame = currentFrame;
        }
        return this._cachedActiveEnemies;
    }

    getGroup() {
        return this.pool;
    }

    getGameTime() {
        return this.gameTime;
    }

    destroy() { var __oc18, __oc19, __oc20;
        if (this._openingWaveTimer) {
            this.cancelOpeningWave();
        }
        if (this._warmPoolTimer) {
            this._warmPoolTimer.remove(false);
            this._warmPoolTimer = null;
        }

        // 던전 브레이크 보더 정리
        if (this._dungeonBreakBorder) {
            if ((((__oc18 = this.scene) === null || __oc18 === void 0 ? void 0 : __oc18.tweens))) this.scene.tweens.killTweensOf(this._dungeonBreakBorder);
            this._dungeonBreakBorder.destroy();
            this._dungeonBreakBorder = null;
        }
        // 엘리트 라벨 + 그림자 아우라 정리
        try {
            const children = (((__oc20 = (__oc19 = this.pool) === null || __oc19 === void 0 ? void 0 : __oc19.getChildren) === null || __oc20 === void 0 ? void 0 : __oc20.call(__oc19)));
            if (children) {
                children.forEach(enemy => {
                    if (enemy._eliteLabel) {
                        enemy._eliteLabel.destroy();
                        enemy._eliteLabel = null;
                    }
                    if (enemy._aura) {
                        enemy._aura.destroy();
                        enemy._aura = null;
                    }
                });
            }
            if (this.pool) this.pool.clear(true, true);
        } catch (e) { /* pool already destroyed by scene shutdown */ }

        Enemy.clearTransientPools(this.scene);
        this._cachedActiveEnemies = null;
        this._inactiveEnemies = [];
        this.pool = null;
        this.scene = null;
    }
}
