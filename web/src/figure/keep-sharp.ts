/** Gives a canvas as many points as its place on the screen has, now and after every change. */
export function keepSharp(canvas: HTMLCanvasElement, draw: () => void): () => void {
  const resize = () => {
    const sharp = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * sharp);
    canvas.height = Math.round(canvas.clientHeight * sharp);
    draw();
  };
  resize();
  const size = new ResizeObserver(resize);
  size.observe(canvas);
  return () => size.disconnect();
}
