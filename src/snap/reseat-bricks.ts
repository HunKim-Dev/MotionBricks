import * as THREE from "three";
import aabbCompute from "@/collision/aabb-compute";
import aabbFindCollidersXZ from "@/collision/aabb-find-colliders-xz";
import applyWorldDelta from "@/snap/offset/apply-world-delta";
import computeRestDeltaY from "@/snap/offset/compute-rest-delta-y";
import { toPositionTuple } from "@/utils/to-position-tuple";
import type { BrickMove } from "@/types/snap";

const MIN_MOVE = 1e-3;

// 받침이 없어진 브릭이 공중에 뜨지 않게, 아래에서부터 차례로 모든 브릭을 제 높이에 다시 앉힌다.
// 높이가 바뀐 브릭의 이동 기록을 돌려준다 (실행 취소에 쓴다).
// shortcut: 브릭마다 나머지 전부와 겹침을 검사한다(O(n²)), 브릭 수백 개에서 느려지면 공간 분할로 바꿀 것
const reseatBricks = (bricks: THREE.Object3D[]): BrickMove[] => {
  const moves: BrickMove[] = [];
  const bottomUp = bricks
    .map((brick) => ({ brick, bottomY: aabbCompute(brick).min.y }))
    .sort((current, next) => current.bottomY - next.bottomY);

  for (const { brick } of bottomUp) {
    const deltaY = computeRestDeltaY(brick, aabbFindCollidersXZ(brick, bricks));

    if (Math.abs(deltaY) < MIN_MOVE) continue;

    const prevPosition = toPositionTuple(brick);

    applyWorldDelta(brick, [0, deltaY, 0]);
    moves.push({ uuid: brick.uuid, prevPosition, nextPosition: toPositionTuple(brick) });
  }

  return moves;
};

export default reseatBricks;
