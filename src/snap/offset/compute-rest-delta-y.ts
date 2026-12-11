import * as THREE from "three";
import transformSnapPoints from "@/snap/transform-snap-points";
import { filterStudTop, filterStudBottom } from "@/utils/snap-candidates";
import { GROUND_Y_LEVEL } from "config/brick-config";

const FACE_EPSILON = 1e-3;

type FaceY = { bottom: number; top: number };

// LDraw는 -Y가 위라서, 스냅 데이터의 stud-top(y=24)이 실제로는 밑면이고 stud-bottom(y=0)이 윗면이다
const getFaceY = (brick: THREE.Object3D): FaceY | null => {
  const snapPoints = transformSnapPoints(brick)?.snapPoints ?? [];
  const bottom = filterStudTop(snapPoints)[0]?.position[1];
  const top = filterStudBottom(snapPoints)[0]?.position[1];

  return bottom === undefined || top === undefined ? null : { bottom, top };
};

// 브릭이 놓일 높이까지의 이동량. 놓일 수 있는 높이는 바닥이거나 겹친 브릭의 윗면이다.
const computeRestDeltaY = (
  movingBrick: THREE.Object3D,
  overlappedBricks: THREE.Object3D[]
): number => {
  const moving = getFaceY(movingBrick);

  if (!moving) return 0;

  const height = moving.top - moving.bottom;
  const occupied = overlappedBricks.map(getFaceY).filter((faceY): faceY is FaceY => faceY !== null);
  const restCandidates = [GROUND_Y_LEVEL, ...occupied.map((faceY) => faceY.top)].sort(
    (current, next) => current - next
  );

  const isFreeAt = (bottomY: number) =>
    bottomY >= GROUND_Y_LEVEL - FACE_EPSILON &&
    occupied.every(
      (faceY) =>
        bottomY >= faceY.top - FACE_EPSILON || bottomY + height <= faceY.bottom + FACE_EPSILON
    );

  // 지금 높이에서 아무것도 뚫고 있지 않으면 그대로 내려앉는다: 바로 밑의 윗면(없으면 바닥).
  // 튀어나온 브릭 위에 있던 브릭이 그 밑 빈 공간으로 떨어지지 않게, 지금 높이보다 낮은 곳만 본다.
  // 다른 브릭 안으로 끌고 들어간 경우에만 위로 올려, 처음 나오는 빈 자리에 놓는다.
  const restY = isFreeAt(moving.bottom)
    ? restCandidates.filter((candidateY) => candidateY <= moving.bottom + FACE_EPSILON).pop()
    : restCandidates.find(
        (candidateY) => candidateY > moving.bottom + FACE_EPSILON && isFreeAt(candidateY)
      );

  return (restY ?? GROUND_Y_LEVEL) - moving.bottom;
};

export default computeRestDeltaY;
