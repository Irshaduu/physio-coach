import type { Shape } from './body.ts';
import type { Picture } from './scene.ts';

/** The colours that do not belong to a thing: they show what happens. */
const PAINTS: Record<string, string> = {
  arrow: '#34e5a8',
  under: '#0c242080',
  trace: '#8fb8ab57', // lighter than the ground by night, darker by day
  shadow: '#0000002e',
};
const GLOW = ['#ff4d3dbf', '#ff5a4766', '#ff5a4700'] as const;
const STOPS = [0, 0.55, 1] as const;

const colour = (name: string) => PAINTS[name] ?? name;

/** A line that is followed by the form it goes around: together they are one path in the file. */
function joined(shapes: Shape[]): (Shape & { under?: Shape })[] {
  return shapes.flatMap((shape, index) => {
    const [before, next] = [shapes[index - 1], shapes[index + 1]];
    if (next && !shape.fill && next.d === shape.d && next.fill) return [];
    const under = before && !before.fill && before.d === shape.d && shape.fill ? before : undefined;
    return [{ ...shape, under }];
  });
}

/** The picture as a file. */
export function svg({ shapes, box }: Picture): string {
  const stops = GLOW.map(
    (paint, index) => `<stop offset="${STOPS[index]}" stop-color="${paint}"/>`,
  );
  const glow = `<defs><radialGradient id="g">${stops.join('')}</radialGradient></defs>`;
  const paths = joined(shapes).map(({ d, fill, line, width = 0, opacity, under }) => {
    const inside = fill === 'glow' ? 'url(#g)' : fill ? colour(fill) : 'none';
    const outline = line ? ` stroke="${colour(line)}" stroke-width="${+width.toFixed(2)}"` : '';
    if (under) {
      // The line belongs below its own form.
      const edge = `stroke="${under.line}" stroke-opacity="${under.opacity ?? 1}"`;
      const thick = `stroke-width="${+(under.width ?? 0).toFixed(2)}"`;
      return `<path d="${d}" fill="${inside}" ${edge} ${thick} paint-order="stroke"/>`;
    }
    const pale = opacity ? ` opacity="${opacity}"` : '';
    return `<path d="${d}" fill="${inside}"${outline}${pale}/>`;
  });
  const defs = shapes.some(({ fill }) => fill === 'glow') ? glow : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}" stroke-linecap="round" stroke-linejoin="round">${defs}${paths.join('')}</svg>\n`;
}

/** Paints the picture into a canvas of this size, as large as it fits, in the middle. */
export function paint(
  canvas: CanvasRenderingContext2D,
  { shapes, box }: Picture,
  [wide, high]: readonly [number, number],
): void {
  const [x, y, w, h] = box;
  const scale = Math.min(wide / w, high / h);
  canvas.setTransform(1, 0, 0, 1, 0, 0);
  canvas.clearRect(0, 0, wide, high);
  canvas.setTransform(
    scale,
    0,
    0,
    scale,
    (wide - w * scale) / 2 - x * scale,
    (high - h * scale) / 2 - y * scale,
  );
  canvas.lineCap = 'round';
  canvas.lineJoin = 'round';
  for (const { d, fill, line, width = 1, opacity = 1, disc } of shapes) {
    const path = new Path2D(d);
    canvas.globalAlpha = opacity;
    if (fill === 'glow' && disc) {
      const light = canvas.createRadialGradient(disc.x, disc.y, 0, disc.x, disc.y, disc.r);
      for (const [index, stop] of STOPS.entries()) light.addColorStop(stop, GLOW[index] as string);
      canvas.fillStyle = light;
      canvas.fill(path);
    } else if (fill) {
      canvas.fillStyle = colour(fill);
      canvas.fill(path);
    }
    if (line) {
      canvas.strokeStyle = colour(line);
      canvas.lineWidth = width;
      canvas.stroke(path);
    }
  }
  canvas.globalAlpha = 1;
}
