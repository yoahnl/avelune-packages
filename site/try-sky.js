import { Color, MathUtils } from './vendor/three-0.186.1.js';

const HOURS = [
  [0, '#93a9ff', 0.8, '#5168b8', '#1c2440', 1.25, '#0a1226'],
  [5.5, '#93a9ff', 0.8, '#5168b8', '#1c2440', 1.25, '#0d1630'],
  [7.2, '#ffb27a', 2, '#cdb9dc', '#5d5a52', 1.9, '#655a6e'],
  [10, '#fff1d8', 2.3, '#ffffff', '#7d8f75', 2.5, '#535f44'],
  [16, '#ffe6b8', 2.3, '#fff3df', '#7d8468', 2.4, '#57593f'],
  [18.6, '#ff9450', 2.3, '#d8a4bd', '#5a4a50', 1.7, '#5f3f49'],
  [20.4, '#8593ee', 0.9, '#5a6cba', '#20263f', 1.35, '#141b36'],
  [24, '#93a9ff', 0.8, '#5168b8', '#1c2440', 1.25, '#0a1226']
].map(([hour, sun, power, sky, soil, fill, back]) => ({ hour, power, fill, sun: new Color(sun), sky: new Color(sky), soil: new Color(soil), back: new Color(back) }));

const GREY = new Color('#8b98a6');
const MIST = new Color('#b9c2c4');

export const darkness = hour => 1 - MathUtils.smoothstep(hour, 5.6, 7.4) * (1 - MathUtils.smoothstep(hour, 17.6, 19.8));

export function paintSky({ sun, hemisphere, scene }, hour, weather, distance) {
  const next = HOURS.findIndex(step => step.hour >= hour) || 1;
  const from = HOURS[next - 1];
  const to = HOURS[next];
  const t = (hour - from.hour) / (to.hour - from.hour);
  const night = darkness(hour);
  sun.color.lerpColors(from.sun, to.sun, t);
  hemisphere.color.lerpColors(from.sky, to.sky, t);
  hemisphere.groundColor.lerpColors(from.soil, to.soil, t);
  scene.background.lerpColors(from.back, to.back, t);
  sun.intensity = MathUtils.lerp(from.power, to.power, t);
  hemisphere.intensity = MathUtils.lerp(from.fill, to.fill, t);
  if (weather === 'rain') {
    sun.intensity *= 0.4;
    hemisphere.color.lerp(GREY, 0.45);
    scene.background.lerp(GREY, 0.2 * (1 - night));
  }
  if (weather === 'mist') {
    sun.intensity *= 0.55;
    scene.background.lerp(MIST, 0.55 - night * 0.4);
  }
  scene.fog.color.copy(scene.background);
  scene.fog.near = distance * (weather === 'mist' ? 0.62 : 1.12);
  scene.fog.far = distance * (weather === 'mist' ? 1.45 : 1.75);
  const day = MathUtils.clamp((hour - 6) / 13, 0, 1);
  const moon = hour < 6 || hour > 19.4;
  return moon ? [-0.35, 0.9, 0.5] : [Math.cos(day * Math.PI) * 0.95, Math.max(0.36, Math.sin(day * Math.PI)), 0.5];
}
