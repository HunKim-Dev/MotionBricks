import * as THREE from "three";
import transformSnapPoints from "@/snap/transform-snap-points";
import { STUD_PITCH } from "config/brick-config";

const toCellCenter = (value: number) => (Math.floor(value / STUD_PITCH) + 0.5) * STUD_PITCH;

// 브릭 중심이 아니라 돌기를 격자 칸 가운데에 맞춘다.
// 그래야 1x2·2x3처럼 중심이 돌기 사이에 없는 부품이나 회전한 브릭도 모두 같은 격자를 쓴다.
const alignToStudGrid = (brick: THREE.Object3D): void => {
  const stud = transformSnapPoints(brick)?.snapPoints[0];

  if (!stud) return;

  brick.position.x += toCellCenter(stud.position[0]) - stud.position[0];
  brick.position.z += toCellCenter(stud.position[2]) - stud.position[2];
};

export default alignToStudGrid;
