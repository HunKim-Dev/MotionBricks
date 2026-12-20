import type { SnapCandidiate } from "@/types/snap";

const SHIFT_EPSILON = 1e-6;

const shiftXZ = (candidate: SnapCandidiate) => {
  const [deltaX, , deltaZ] = candidate.matchedPairs[0].worldOffset;

  return Math.hypot(deltaX, deltaZ);
};

// 놓은 자리에서 가장 적게 움직이는 후보가 우선, 같으면 돌기가 더 많이 맞물리는 쪽
const compareSnapCandidate = (current: SnapCandidiate, next: SnapCandidiate) => {
  const shiftDifference = shiftXZ(current) - shiftXZ(next);

  if (Math.abs(shiftDifference) > SHIFT_EPSILON) return shiftDifference;

  return next.matchCount - current.matchCount;
};

export default compareSnapCandidate;
