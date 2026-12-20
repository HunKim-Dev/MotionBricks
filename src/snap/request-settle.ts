import * as THREE from "three";
import type { BrickMove, BrickSettleDetail } from "@/types/snap";

// 브릭을 제자리에 앉히고(없으면 생략) 받침을 잃은 브릭들을 내려 앉힌다.
// 전체 브릭 목록을 아는 use-snap-on-drop이 처리하고, 함께 움직인 브릭을 돌려준다.
const requestSettle = (brick: THREE.Object3D | null): BrickMove[] => {
  const detail: BrickSettleDetail = { brick, reseated: [] };

  window.dispatchEvent(new CustomEvent("brick-settle", { detail }));

  return detail.reseated;
};

export default requestSettle;
