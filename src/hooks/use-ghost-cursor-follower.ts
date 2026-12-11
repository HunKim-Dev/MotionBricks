"use client";

import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import settleBrick from "@/snap/settle-brick";
import { GROUND_Y_LEVEL } from "config/brick-config";
import { worldFromClientXY, attachScreenXYListeners } from "@/utils/pointer-coordinate";

type Params = {
  ghostRef: { current: THREE.Group | null };
  bricks: THREE.Object3D[];
};

const useGhostCursorFollow = ({ ghostRef, bricks }: Params) => {
  const { camera, gl } = useThree();
  const bricksRef = useRef(bricks);

  useEffect(() => {
    bricksRef.current = bricks;
  }, [bricks]);

  const cursorNDC = useRef(new THREE.Vector2());
  const raycaster = useRef(new THREE.Raycaster());

  useEffect(() => {
    if (!camera || !gl) return;

    const updateFromXY = (x: number, y: number) => {
      if (!ghostRef.current) return;

      const hit = worldFromClientXY(x, y, gl, camera, raycaster.current, cursorNDC.current);

      if (!hit) return;

      // 소환될 때와 같은 계산으로, 실제로 놓일 자리와 높이를 미리 보여 준다 (바닥 아래에서부터 다시 올려 놓는다)
      ghostRef.current.position.set(hit.x, GROUND_Y_LEVEL, hit.z);
      settleBrick(ghostRef.current, bricksRef.current);
    };

    const cleanupListeners = attachScreenXYListeners(gl, updateFromXY);
    return cleanupListeners;
  }, [camera, gl, ghostRef]);
};

export default useGhostCursorFollow;
