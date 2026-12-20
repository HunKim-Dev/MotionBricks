import * as THREE from "three";
import type { SnapCandidiate } from "@/types/snap";
import selectCandidate from "@/snap/selector/select-candidate";
import applyWorldDelta from "@/snap/offset/apply-world-delta";
import computeRestDeltaY from "@/snap/offset/compute-rest-delta-y";
import aabbFindCollidersXZ from "@/collision/aabb-find-colliders-xz";

const snapExecute = (
  movingBrickObject: THREE.Object3D,
  otherBricks: THREE.Object3D[],
  candidates: SnapCandidiate[]
): void => {
  const selectedCandidate = selectCandidate(candidates);

  if (selectedCandidate) {
    const [deltaX, , deltaZ] = selectedCandidate.matchedPairs[0].worldOffset;

    applyWorldDelta(movingBrickObject, [deltaX, 0, deltaZ]);
  }

  // 높이는 후보의 대상이 아니라, 옮겨진 자리에서 실제로 겹치는 브릭들이 정한다
  const overlappedBricks = aabbFindCollidersXZ(movingBrickObject, otherBricks);

  applyWorldDelta(movingBrickObject, [
    0,
    computeRestDeltaY(movingBrickObject, overlappedBricks),
    0,
  ]);
};

export default snapExecute;
