// Work in CSS pixels so typography and hit targets keep their physical size.
export function getShadowMenuLayout(width, height, hasSave = false) {
    const portrait = height > width;
    const short = !portrait && height <= 620;

    if (portrait) {
        const narrowTop = width < 480;
        const scale = Math.max(0.85, Math.min(1.28, width / 430));
        const margin = Math.max(20, Math.round(width * 0.06));
        const contentW = Math.min(width - margin * 2, Math.round(460 * Math.min(1.15, scale)));
        const btnW = Math.min(contentW, Math.round(420 * Math.min(1.15, scale)));
        const x = (width - contentW) / 2;
        const buttonH = height < 620 ? 48 : (height < 720 ? 56 : Math.round(Math.min(76, Math.max(60, height * 0.074))));
        const gap = height < 620 ? 8 : (height < 720 ? 10 : 12);
        const stackH = (hasSave ? 3 : 2) * buttonH + (hasSave ? 2 : 1) * gap;
        const bottomPad = height < 620 ? 16 : 26;
        const actionsY = height - stackH - bottomPad;
        const top = narrowTop ? (height < 620 ? 102 : 112) : Math.max(82, Math.round(height * 0.085));
        const titleSize = Math.min(
            height < 620 ? 38 : (height < 720 ? 46 : Math.round(74 * Math.min(1.1, scale))),
            width * 0.13,
            Math.max(28, (actionsY - top - 160) / 2.2)
        );
        const heroTop = top + titleSize * 2.2 + (height < 620 ? 10 : 14);
        const heroBottom = actionsY - (height < 620 ? 68 : 74);
        const heroSize = Math.min(width * 0.62, height * 0.27, Math.max(64, (heroBottom - heroTop) * 0.92));
        const heroX = width / 2;
        const heroY = (heroTop + heroBottom) / 2;
        const btnFontSize = Math.round(Math.max(15, buttonH * 0.31));
        const btnTitleSize = Math.round(Math.max(14, buttonH * 0.27));
        const btnMetaSize = Math.round(Math.max(12, buttonH * 0.19));
        const captionFontSize = Math.round(Math.max(14, 15 * Math.min(1.15, scale)));
        const plaqueH = Math.round(Math.max(36, 38 * Math.min(1.15, scale)));
        const plaqueMinW = Math.round(176 * Math.min(1.15, scale));
        const plaqueMaxW = Math.round(280 * Math.min(1.15, scale));
        return {
            portrait, short, scale, stageLeft: 0, stageW: width,
            x, top, contentW, btnW, buttonH, gap, actionsY, titleSize,
            heroSize, heroX, heroY,
            btnFontSize, btnTitleSize, btnMetaSize, captionFontSize,
            plaqueH, plaqueMinW, plaqueMaxW,
        };
    }

    const stageW = Math.min(width, Math.max(height * 1.9, 1480));
    const stageLeft = (width - stageW) / 2;
    const scale = short ? Math.max(0.74, Math.min(0.95, height / 480)) : Math.max(0.88, Math.min(2.0, height / 900));
    const margin = Math.max(28, Math.min(stageW * 0.08, Math.round(140 * scale)));
    const contentW = Math.min(stageW * 0.43, Math.round(540 * scale));
    const btnW = Math.min(contentW, Math.round((short ? 320 : 410) * scale));
    const x = stageLeft + margin;
    const buttonH = short ? Math.max(46, Math.round(height * 0.145)) : Math.max(60, Math.round(76 * scale));
    const gap = short ? Math.max(6, Math.round(height * 0.02)) : Math.max(10, Math.round(15 * scale));
    const stackH = (hasSave ? 3 : 2) * buttonH + (hasSave ? 2 : 1) * gap;
    const actionsY = Math.min(height - stackH - (short ? 14 : Math.round(30 * scale)), height * (short ? 0.48 : 0.57));
    const top = short ? Math.max(58, Math.round(height * 0.17)) : Math.max(76, Math.round(height * 0.17));
    const titleSize = short
        ? Math.min(46, height * 0.11, (actionsY - top - 10) / 2.2)
        : Math.min(Math.round(92 * scale), stageW * 0.062, (actionsY - top - 18) / 2.2);
    const heroSize = Math.min(stageW * 0.35, height * 0.56, Math.round(520 * scale));
    const heroX = stageLeft + stageW * 0.74;
    const heroY = height * 0.47;
    const btnFontSize = Math.round(Math.max(15, buttonH * 0.31));
    const btnTitleSize = Math.round(Math.max(14, buttonH * 0.27));
    const btnMetaSize = Math.round(Math.max(12, buttonH * 0.19));
    const captionFontSize = Math.round(Math.max(14, (short ? 14 : 18) * scale));
    const plaqueH = Math.round((short ? 34 : 44) * scale);
    const plaqueMinW = Math.round(180 * scale);
    const plaqueMaxW = Math.round(340 * scale);
    return {
        portrait, short, scale, stageLeft, stageW,
        x, top, contentW, btnW, buttonH, gap, actionsY, titleSize,
        heroSize, heroX, heroY,
        btnFontSize, btnTitleSize, btnMetaSize, captionFontSize,
        plaqueH, plaqueMinW, plaqueMaxW,
    };
}
