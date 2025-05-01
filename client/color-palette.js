export const colors = ["#000000", "#FF0000", "#00FF00", "#0000FF", "#FFFF00", "#FF00FF"];

export function getStrokeColor(index) {
  if (index < 0 || index >= colors.length) return colors[0];
  return colors[index];
}
