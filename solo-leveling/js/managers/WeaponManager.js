import { BasicDagger } from '../weapons/BasicDagger.js?v=20261120-fastload-v2';
import { ShadowDagger } from '../weapons/ShadowDagger.js';
import { ShadowSlash } from '../weapons/ShadowSlash.js';
import { RulersAuthority } from '../weapons/RulersAuthority.js';
import { DragonFear } from '../weapons/DragonFear.js';
import { WEAPONS } from '../utils/Constants.js?v=20261202-elite-v1&resp=20261210-v1';

const WEAPON_CLASSES = {
    basicDagger: BasicDagger,
    shadowDagger: ShadowDagger,
    shadowSlash: ShadowSlash,
    rulersAuthority: RulersAuthority,
    dragonFear: DragonFear,
};

export class WeaponManager {
    constructor(scene, player) {
        this.scene = scene;
        this.player = player;
        this.weapons = new Map();
        this.maxSlots = 6;
        this._colliders = [];
        this._ownedWeaponsCache = [];
        this._ownedWeaponsCacheDirty = true;
    }

    addWeapon(weaponKey) {
        if (this.weapons.has(weaponKey)) {
            // Level up existing weapon
            this.weapons.get(weaponKey).levelUp();
            this._ownedWeaponsCacheDirty = true;
            return true;
        }

        if (this.weapons.size >= this.maxSlots) return false;

        const config = WEAPONS[weaponKey];
        const WeaponClass = WEAPON_CLASSES[((config === null || config === void 0 ? void 0 : config.classKey)) || weaponKey];
        if (!WeaponClass) return false;

        const weapon = new WeaponClass(this.scene, this.player, config);
        weapon.key = weaponKey;
        this.weapons.set(weaponKey, weapon);
        this._ownedWeaponsCacheDirty = true;

        // Set up collision for projectile weapons
        this._setupCollision(weaponKey, weapon);

        // Set up collision with existing bosses
        if (this.scene.onWeaponAdded) {
            this.scene.onWeaponAdded(weaponKey, weapon);
        }
        return true;
    }

    _setupCollision(weaponKey, weapon) { var __oc0;
        if (weapon.getProjectileGroup) {
            const projGroup = weapon.getProjectileGroup();
            const enemyGroup = (((__oc0 = this.scene.enemyManager) === null || __oc0 === void 0 ? void 0 : __oc0.getGroup()));

            if (projGroup && enemyGroup) {
                const collider = this.scene.physics.add.overlap(projGroup, enemyGroup, (proj, enemy) => {
                    if (!proj.active || !enemy.active || !weapon) return;
                    const dmg = proj.damageAmount || weapon.getDamage();
                    if (weapon.applyDamage) {
                        weapon.applyDamage(enemy, dmg, proj.x, proj.y);
                    } else {
                        enemy.takeDamage(dmg, proj.x, proj.y);
                    }

                    // Destroy projectile (daggers only)
                    if ((weapon.baseWeaponKey || weaponKey) === 'shadowDagger') {
                        proj.setActive(false);
                        proj.setVisible(false);
                        proj.body.enable = false;
                    }
                });
                this._colliders.push(collider);
            }
        }
    }

    hasWeapon(weaponKey) {
        return this.weapons.has(weaponKey);
    }

    getWeaponLevel(weaponKey) {
        if (!this.weapons.has(weaponKey)) return 0;
        return this.weapons.get(weaponKey).level;
    }

    getOwnedWeapons() {
        if (this._ownedWeaponsCacheDirty) {
            this._ownedWeaponsCache.length = 0;
            for (const [key, w] of this.weapons.entries()) {
                this._ownedWeaponsCache.push({ key, level: w.level });
            }
            this._ownedWeaponsCacheDirty = false;
        }
        return this._ownedWeaponsCache;
    }

    update(time, delta) {
        for (const weapon of this.weapons.values()) {
            weapon.update(time, delta);
        }
    }

    destroy() { var __oc1, __oc2;
        if ((((__oc2 = (__oc1 = this.scene) === null || __oc1 === void 0 ? void 0 : __oc1.physics) === null || __oc2 === void 0 ? void 0 : __oc2.world)) && this._colliders) {
            for (const collider of this._colliders) {
                try { this.scene.physics.world.removeCollider(collider); } catch (e) { /* already removed */ }
            }
        }
        this._colliders = [];
        for (const weapon of this.weapons.values()) {
            weapon.destroy();
        }
        this.weapons.clear();
        this._ownedWeaponsCache = [];
        this._ownedWeaponsCacheDirty = true;
        this.player = null;
        this.scene = null;
    }
}
