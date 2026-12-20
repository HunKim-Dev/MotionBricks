import * as THREE from "three";
import aabbFindCollidersXZ from "@/collision/aabb-find-colliders-xz";
import alignToStudGrid from "@/snap/align-to-stud-grid";
import transformSnapPoints from "@/snap/transform-snap-points";
import collectSeed from "@/snap/candidates/collect-seed";
import snapExecute from "@/snap/selector/snap-execute";
import type { PartSnapData, SnapOptions } from "@/types/snap";
import { STUD_UNIT, SNAP_TOLERANCE, SNAP_MIN_DOT_Y } from "config/brick-config";

// 브릭을 돌기 격자에 맞추고, 겹친 브릭의 돌기 자리로 옮긴 뒤, 제 높이에 앉힌다.
// 놓은 자리에서 겹쳤던 브릭들을 돌려준다.
const settleBrick = (
  movingBrick: THREE.Object3D,
  otherBricks: THREE.Object3D[],
  snapOptions: SnapOptions = { maxXZ: STUD_UNIT * SNAP_TOLERANCE, minDotY: SNAP_MIN_DOT_Y }
): THREE.Object3D[] => {
  alignToStudGrid(movingBrick);

  const movingSnapWorld = transformSnapPoints(movingBrick);

  if (!movingSnapWorld) return [];

  const collidingBricks = aabbFindCollidersXZ(movingBrick, otherBricks);
  const targetSnapWorldList = collidingBricks
    .map(transformSnapPoints)
    .filter((part): part is PartSnapData => part !== null);

  snapExecute(
    movingBrick,
    otherBricks,
    collectSeed(movingSnapWorld, targetSnapWorldList, snapOptions)
  );

  return collidingBricks;
};

export default settleBrick;
