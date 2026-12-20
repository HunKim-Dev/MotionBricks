"use client";

import * as THREE from "three";
import useGhostBrickSpawn from "./use-ghost-brick-spawn";
import useGhostCursorFollow from "./use-ghost-cursor-follower";
import useGhostConfirm from "./use-ghost-confirm";

const useGhostBrickFollower = (bricks: THREE.Object3D[]) => {
  const { ghostRef, ghostMeta } = useGhostBrickSpawn();

  useGhostCursorFollow({ ghostRef, bricks });
  useGhostConfirm({ ghostRef, ghostMeta });
};

export default useGhostBrickFollower;
