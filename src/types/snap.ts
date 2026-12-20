import type * as THREE from "three";

export type SnapPoint = {
  id: string;
  type: "stud-top" | "stud-bottom";
  position: [number, number, number];
  normal: [number, number, number];
};

export type PartSnapData = {
  partId: string;
  version: string;
  unit: "LDU";
  coordinateFrame: "part-local";
  snapPoints: SnapPoint[];
};

export type SnapPairMatch = {
  movingBrickId: string;
  targetBrickId: string;
  worldOffset: [number, number, number];
  errorXZ: number;
};

export type SnapCandidiate = {
  matchedPairs: SnapPairMatch[];
  matchCount: number;
  totalStuds: number;
  isFullStud: boolean;
  averageError: number;
};

export type SnapOptions = {
  maxXZ: number;
  minDotY: number;
};

export type WorldOffset = [number, number, number];

export type BrickMove = {
  uuid: string;
  prevPosition: [number, number, number];
  nextPosition: [number, number, number];
};

// brick-settle 이벤트의 detail. 처리하는 쪽이 함께 높이가 바뀐 브릭을 reseated에 채워 돌려준다.
export type BrickSettleDetail = {
  brick: THREE.Object3D | null;
  reseated: BrickMove[];
};
