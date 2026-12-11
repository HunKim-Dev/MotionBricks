import * as THREE from "three";
import { useEffect, useLayoutEffect, useRef } from "react";
import settleBrick from "@/snap/settle-brick";
import reseatBricks from "@/snap/reseat-bricks";
import { getBrickRoot } from "@/utils/get-brick-root";
import { toPositionTuple, isSamePosition } from "@/utils/to-position-tuple";
import { useUndoRedoStore } from "@/store/undo-redo";
import type { BrickMove, BrickSettleDetail } from "@/types/snap";
import { SNAP_MIN_DOT_Y, AABB_HELPER_COLOR, AABB_HELPER_LIFETIME_MS } from "config/brick-config";

type UseSnapOnDropParams = {
  movingBrick: THREE.Object3D | null;
  allBricks: THREE.Object3D[];
  studStepLateral: number;
  minDotY?: number;
};

const useSnapOnDrop = ({
  movingBrick,
  allBricks,
  studStepLateral,
  minDotY = SNAP_MIN_DOT_Y,
}: UseSnapOnDropParams) => {
  const movingBrickRef = useRef<THREE.Object3D | null>(null);
  const allBricksRef = useRef<THREE.Object3D[]>([]);
  // 방금 소환돼 아직 allBricks에 들어오지 못한 브릭. 이게 없으면 같은 순간 같은 자리에 소환된 브릭끼리 서로를 못 봐 겹친다
  const pendingBricksRef = useRef<THREE.Object3D[]>([]);
  const snapOptionsRef = useRef({ studStepLateral, minDotY });
  const dragStartRef = useRef<[number, number, number] | null>(null);

  useEffect(() => {
    movingBrickRef.current = movingBrick;
  }, [movingBrick]);

  // 화면 반영과 같은 순간에 맞춘다. 늦게 맞추면 그 사이에 소환된 브릭까지 대기 목록에서 지워진다
  useLayoutEffect(() => {
    allBricksRef.current = allBricks;
    pendingBricksRef.current = [];
  }, [allBricks]);

  useEffect(() => {
    snapOptionsRef.current = { studStepLateral, minDotY };
  }, [studStepLateral, minDotY]);

  useEffect(() => {
    // 브릭을 제자리에 앉힌 뒤(없으면 생략), 받침을 잃은 브릭들을 내려 앉히고 그 이동 기록을 돌려준다
    const settle = (movingRaw: THREE.Object3D | null): BrickMove[] => {
      const movingRootBrick = movingRaw && getBrickRoot(movingRaw);
      // 방금 지운 브릭은 목록에 아직 남아 있을 수 있어, 장면에 붙어 있는 것만 본다
      const otherBricks = [
        ...allBricksRef.current.map(getBrickRoot).filter((brick) => brick.parent),
        ...pendingBricksRef.current,
      ].filter((brick) => brick !== movingRootBrick);

      if (!movingRootBrick) return reseatBricks(otherBricks);

      const { studStepLateral: maxXZ, minDotY: minY } = snapOptionsRef.current;

      const collidingBricks = settleBrick(movingRootBrick, otherBricks, {
        maxXZ: maxXZ,
        minDotY: minY,
      });

      collidingBricks.forEach((brick) => {
        const aabbBox = new THREE.Box3().setFromObject(brick);
        const boxHelper = new THREE.Box3Helper(aabbBox, AABB_HELPER_COLOR);

        movingRootBrick.parent?.add(boxHelper);
        setTimeout(() => boxHelper.removeFromParent(), AABB_HELPER_LIFETIME_MS);
      });

      // 옮긴 브릭 자신의 이동은 부른 쪽이 따로 기록한다. 여기에 섞이면 되돌릴 때 중간 위치로 덮어쓴다
      return reseatBricks([...otherBricks, movingRootBrick]).filter(
        (move) => move.uuid !== movingRootBrick.uuid
      );
    };

    const onOrbitLock = (event: Event) => {
      const dragging = (event as CustomEvent<boolean>).detail;
      const movingRaw = movingBrickRef.current;

      if (!movingRaw) return;

      const movingRootBrick = getBrickRoot(movingRaw);

      if (dragging === true) {
        dragStartRef.current = toPositionTuple(movingRootBrick);
        return;
      }

      if (dragging !== false) return;

      const reseated = settle(movingRootBrick);
      const prevPosition = dragStartRef.current;
      const nextPosition = toPositionTuple(movingRootBrick);

      dragStartRef.current = null;

      if (prevPosition && !isSamePosition(prevPosition, nextPosition)) {
        useUndoRedoStore.getState().push({
          type: "move",
          uuid: movingRootBrick.uuid,
          prevPosition,
          nextPosition,
          reseated,
        });
      }
    };

    // 소환, 회전, 삭제, 제스처 드래그처럼 orbit-lock을 거치지 않는 경우
    const onBrickSettle = (event: Event) => {
      const detail = (event as CustomEvent<BrickSettleDetail>).detail;

      detail.reseated.push(...settle(detail.brick));

      if (detail.brick && !allBricksRef.current.includes(detail.brick)) {
        pendingBricksRef.current.push(detail.brick);
      }
    };

    window.addEventListener("orbit-lock", onOrbitLock);
    window.addEventListener("brick-settle", onBrickSettle);

    return () => {
      window.removeEventListener("orbit-lock", onOrbitLock);
      window.removeEventListener("brick-settle", onBrickSettle);
    };
  }, []);
};

export default useSnapOnDrop;
