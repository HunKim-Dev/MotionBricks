import * as THREE from "three";

export const toPositionTuple = (object: THREE.Object3D): [number, number, number] => [
  object.position.x,
  object.position.y,
  object.position.z,
];

// 격자 맞춤이 남기는 부동소수점 오차는 이동으로 치지 않는다 (끌지 않고 누르기만 한 경우)
export const isSamePosition = (
  current: [number, number, number],
  next: [number, number, number]
): boolean => current.every((value, axis) => Math.abs(value - next[axis]) < 1e-3);
