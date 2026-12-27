// SPDX-FileCopyrightText: 2026 Dinko Pehar
// SPDX-License-Identifier: GPL-2.0-or-later

import St from 'gi://St';

export const WARNING_COLOR = '#e5a03b';

// Warning color for a share used, null while it is fine.
export function limitColor(used) {
    if (used >= 95)
        return '#ff6b6b';
    if (used >= 80)
        return WARNING_COLOR;
    return null;
}

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

function fillBar(context, width, height, share) {
    context.rectangle(0, height / 4, width * share, height / 2);
    context.fill();
}

// A limit bar: the fill is the share used.
export function limitBar(used) {
    const area = new St.DrawingArea({height: 12, x_expand: true, style: 'margin: 0px 12px;'});
    area.connect('repaint', () => {
        const context = area.get_context();
        const [width, height] = area.get_surface_size();
        const {red, green, blue} = area.get_theme_node().get_foreground_color();
        context.setSourceRGBA(red / 255, green / 255, blue / 255, 0.2);
        fillBar(context, width, height, 1);
        context.setSourceRGB(...rgb(limitColor(used) ?? '#4d8ff7'));
        fillBar(context, width, height, Math.max(0, Math.min(100, used)) / 100);
        context.$dispose();
    });
    return area;
}
