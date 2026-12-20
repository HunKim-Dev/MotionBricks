import { SnapPoint, PartSnapData, SnapCandidiate, SnapOptions } from "@/types/snap";
import { filterStudTop, filterStudBottom } from "@/utils/snap-candidates";
import buildCandidateSeed from "@/snap/candidates/build-seed";

const collectSeed = (
  movingBrickSnap: PartSnapData,
  targetBrickList: PartSnapData[],
  snapOptions: SnapOptions
): SnapCandidiate[] => {
  const movingStudTops: SnapPoint[] = filterStudTop(movingBrickSnap.snapPoints);

  const snapCandidates: SnapCandidiate[] = [];

  if (movingStudTops.length === 0) return snapCandidates;

  for (const targetBrick of targetBrickList) {
    const targetStudBottoms: SnapPoint[] = filterStudBottom(targetBrick.snapPoints);

    if (targetStudBottoms.length === 0) continue;

    for (const movingStud of movingStudTops) {
      for (const targetStud of targetStudBottoms) {
        const candidate = buildCandidateSeed(
          movingStudTops,
          targetStudBottoms,
          movingStud,
          targetStud,
          snapOptions
        );

        if (candidate) {
          snapCandidates.push(candidate);
        }
      }
    }
  }

  return snapCandidates;
};

export default collectSeed;
