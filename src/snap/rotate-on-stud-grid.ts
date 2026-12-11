import * as THREE from "three";
import getSnapDataForGroup from "@/snap/get-snap-data";
import { STUD_PITCH_LDU } from "config/brick-config";

const pivotWorld = new THREE.Vector3();

// 중심으로 돌려도 돌기 격자가 유지되는 부품(1x1, 2x2, 2x4 …)은 제자리에서 돈다.
// 1x2·2x3은 반 칸 어긋나므로 중심에서 가장 가까운 돌기를 축으로 돌린다. 같은 축이라 되돌리면 정확히 제자리로 온다.
const rotateOnStudGrid = (brick: THREE.Object3D, rotationY: number): void => {
  const studs = getSnapDataForGroup(brick)?.snapPoints ?? [];
  const [firstX, , firstZ] = studs[0]?.position ?? [0, 0, 0];
  const keepsGrid = (firstX - firstZ) % STUD_PITCH_LDU === 0;

  const [pivotX, , pivotZ] = keepsGrid
    ? [0, 0, 0]
    : studs.reduce((nearest, stud) =>
        Math.hypot(stud.position[0], stud.position[2]) <
        Math.hypot(nearest.position[0], nearest.position[2])
          ? stud
          : nearest
      ).position;

  const before = brick.localToWorld(pivotWorld.set(pivotX, 0, pivotZ)).clone();

  brick.rotation.y = rotationY;

  const after = brick.localToWorld(pivotWorld.set(pivotX, 0, pivotZ));

  brick.position.x += before.x - after.x;
  brick.position.z += before.z - after.z;
  brick.updateMatrixWorld();
};

export default rotateOnStudGrid;
