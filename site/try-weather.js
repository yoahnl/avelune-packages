import { BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, MeshLambertMaterial, PlaneGeometry, Vector3 } from './vendor/three-0.186.1.js';

const DROPS = 650;
const LEAVES = 46;
const SPREAD = 26;
const HEIGHT = 13;
const random = size => (Math.random() - 0.5) * size;

export function createWeather(scene) {
  const group = new Group();
  scene.add(group);

  const points = new Float32Array(DROPS * 6);
  const drops = Array.from({ length: DROPS }, () => [random(SPREAD), Math.random() * HEIGHT, random(SPREAD), 15 + Math.random() * 8]);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(points, 3));
  const rain = new LineSegments(geometry, new LineBasicMaterial({ color: '#c5dcef', transparent: true, opacity: 0.5, fog: false }));
  rain.frustumCulled = false;

  const leaves = new InstancedMesh(new PlaneGeometry(0.13, 0.1), new MeshLambertMaterial({ side: 2 }), LEAVES);
  leaves.frustumCulled = false;
  const tints = ['#d9562f', '#e39a35', '#c9402e', '#e8c04c'].map(value => new Color(value));
  const flights = Array.from({ length: LEAVES }, (_, index) => {
    leaves.setColorAt(index, tints[index % tints.length]);
    return { x: random(SPREAD), y: Math.random() * HEIGHT, z: random(SPREAD), speed: 0.5 + Math.random() * 0.6, phase: Math.random() * 7 };
  });
  group.add(rain, leaves);

  const matrix = new Matrix4();
  const place = new Vector3();

  return {
    update(weather, step, time, centre) {
      group.position.set(centre.x, 0, centre.z);
      rain.visible = weather === 'rain';
      leaves.visible = weather === 'clear';
      if (rain.visible) {
        drops.forEach((drop, index) => {
          drop[1] -= drop[3] * step;
          if (drop[1] < 0) drop[1] += HEIGHT;
          points.set([drop[0], drop[1], drop[2], drop[0] - 0.05, drop[1] + 0.42, drop[2]], index * 6);
        });
        geometry.attributes.position.needsUpdate = true;
      }
      if (leaves.visible) {
        flights.forEach((leaf, index) => {
          leaf.y -= leaf.speed * step;
          leaf.x += (0.7 + Math.sin(time + leaf.phase) * 0.6) * step;
          if (leaf.y < 0) { leaf.y = HEIGHT; leaf.x = random(SPREAD); }
          if (leaf.x > SPREAD / 2) leaf.x -= SPREAD;
          matrix.makeRotationFromEuler({ isEuler: true, x: time * 1.6 + leaf.phase, y: leaf.phase, z: time + leaf.phase, order: 'XYZ' });
          matrix.setPosition(place.set(leaf.x, leaf.y, leaf.z));
          leaves.setMatrixAt(index, matrix);
        });
        leaves.instanceMatrix.needsUpdate = true;
      }
    }
  };
}
