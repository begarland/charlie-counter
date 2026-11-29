export const PER_CHART = 16;
export const STICKERS = ["⭐", "🦖", "🚀", "🌈", "🦄", "🚒", "🐶", "🍦", "🏆", "🦕", "🐸", "🚂", "🌟", "🐱", "🦁", "🍩", "🎈", "🐬", "🚜", "🦋"];

// how many stickers sit on the chart that's showing (a just-finished chart stays full until the next sticker)
export function onChart(total) {
  if (total === 0) return 0;
  const r = total % PER_CHART;
  return r === 0 ? PER_CHART : r;
}
