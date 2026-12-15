// The HUD and the renderer use the same safe drawing area, including after
// a browser toolbar resize or a rotation. All pointer coordinates are CSS px.
export const handheld = matchMedia('(pointer: coarse), (max-width: 700px)')
export function measure(canvas) {
  const { width: w, height: h } = canvas.getBoundingClientRect()
  const area = document.querySelector('#playArea').getBoundingClientRect()
  const compact = area.width > 0 && area.height > 0
  return {
    w,
    h,
    x: compact ? area.left + area.width / 2 : w / 2,
    y: compact ? area.top + area.height / 2 : h / 2 - (h < 640 ? 12 : 20),
    unit: compact
      ? Math.min(area.width * 0.085, area.height * 0.088)
      : Math.min(h * 0.067, w * 0.083),
    ratio: Math.min(
      handheld.matches ? 1.5 : 1.6,
      devicePixelRatio,
      Math.sqrt((handheld.matches ? 1250000 : 2400000) / w / h),
    ),
  }
}
export function watchSize(resize) {
  let pending = 0
  const invalidate = () => {
    if (!pending)
      pending = requestAnimationFrame(() => {
        pending = 0
        resize()
      })
  }
  window.addEventListener('resize', invalidate)
  window.visualViewport?.addEventListener('resize', invalidate)
  if (window.ResizeObserver) {
    const observer = new ResizeObserver(invalidate)
    observer.observe(document.querySelector('#playArea'))
    observer.observe(document.querySelector('#screen'))
  }
}
export function targetZoom(tile, unit) {
  return tile && handheld.matches
    ? Math.min(2.35, Math.max(1.35, 57 / unit))
    : 1
}
