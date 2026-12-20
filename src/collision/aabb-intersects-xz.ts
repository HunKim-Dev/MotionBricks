import * as THREE from "three";

// 옆에 붙여 놓아 맞닿기만 한 브릭은 겹침으로 보지 않는다
const TOUCH_TOLERANCE = 1e-3;

const aabbIntersectsXZ = (sourceBox: THREE.Box3, compareBox: THREE.Box3): boolean => {
  const xOverlap =
    sourceBox.max.x - compareBox.min.x > TOUCH_TOLERANCE &&
    compareBox.max.x - sourceBox.min.x > TOUCH_TOLERANCE;
  const zOverlap =
    sourceBox.max.z - compareBox.min.z > TOUCH_TOLERANCE &&
    compareBox.max.z - sourceBox.min.z > TOUCH_TOLERANCE;

  return xOverlap && zOverlap;
};

export default aabbIntersectsXZ;
