import St from 'gi://St';

// A limit bar: the fill is the share used.
export function limitBar(used) {
    const area = new St.DrawingArea({height: 12, x_expand: true, style: 'margin: 0px 12px;'});
    area.connect('repaint', () => {
        const context = area.get_context();
        const [width, height] = area.get_surface_size();
        const foreground = area.get_theme_node().get_foreground_color();
        context.setSourceRGBA(foreground.red / 255, foreground.green / 255, foreground.blue / 255, 0.2);
        context.rectangle(0, height / 4, width, height / 2);
        context.fill();
        if (used >= 95)
            context.setSourceRGB(1, 0.42, 0.42);
        else if (used >= 80)
            context.setSourceRGB(0.9, 0.63, 0.23);
        else
            context.setSourceRGB(0.3, 0.56, 0.97);
        context.rectangle(0, height / 4, width * Math.max(0, Math.min(100, used)) / 100, height / 2);
        context.fill();
        context.$dispose();
    });
    return area;
}
