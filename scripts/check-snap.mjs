// 스냅 데이터와 안착 로직 자가 점검. 실행: node scripts/check-snap.mjs
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import ts from "typescript";

const root = new URL("../", import.meta.url);

// shortcut: 테스트 러너가 없어 실제 TS 모듈을 node로 바로 불러오는 최소 로더, 테스트 러너를 들이면 걷어낼 것
registerHooks({
  resolve(specifier, context, nextResolve) {
    const aliased = specifier.startsWith("@/")
      ? new URL(`src/${specifier.slice(2)}`, root).href
      : specifier.startsWith("config/")
        ? new URL(specifier, root).href
        : specifier;

    if (!aliased.startsWith("file:") && !aliased.startsWith(".")) {
      return nextResolve(aliased, context);
    }

    const url = new URL(aliased, context.parentURL).href;

    return nextResolve(existsSync(new URL(url)) ? url : `${url}.ts`, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith(".ts")) {
      const { outputText } = ts.transpileModule(readFileSync(new URL(url), "utf8"), {
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
      });

      return { format: "module", shortCircuit: true, source: outputText };
    }

    if (url.endsWith(".json")) {
      const source = `export default ${readFileSync(new URL(url), "utf8")}`;

      return { format: "module", shortCircuit: true, source };
    }

    return nextLoad(url, context);
  },
});

const THREE = await import("three");
const { SNAP_REGISTRY } = await import("@/snap/registry");
const { default: settleBrick } = await import("@/snap/settle-brick");
const { default: reseatBricks } = await import("@/snap/reseat-bricks");
const { default: rotateOnStudGrid } = await import("@/snap/rotate-on-stud-grid");
const { default: transformSnapPoints } = await import("@/snap/transform-snap-points");
const {
  BRICK_RENDER_SCALE,
  STUD_PITCH,
  STUD_PITCH_LDU,
  SNAP_TOLERANCE,
  STUD_UNIT,
  SNAP_MIN_DOT_Y,
} = await import("config/brick-config");

const partIds = Object.keys(SNAP_REGISTRY);
const key = (x, z) => `${Math.round(x * 1000) / 1000},${Math.round(z * 1000) / 1000}`;

// 1. 스냅 데이터의 돌기 XZ가 실제 LDraw 메쉬의 돌기 XZ와 같은가
const TOP_STUDS = ["stud.dat", "stud2.dat", "stud2a.dat", "studel.dat"];

const findLDrawFile = (name) =>
  ["parts/", "p/"]
    .map((dir) => new URL(`public/ldraw/${dir}${name.replaceAll("\\", "/")}`, root))
    .find((url) => existsSync(url));

const collectMeshStuds = (fileUrl, matrix, studs) => {
  for (const line of readFileSync(fileUrl, "utf8").split("\n")) {
    const tokens = line.trim().split(/\s+/);

    if (tokens[0] !== "1" || tokens.length < 15) continue;

    const [x, y, z, a, b, c, d, e, f, g, h, i] = tokens.slice(2, 14).map(Number);
    const child = matrix
      .clone()
      .multiply(new THREE.Matrix4().set(a, b, c, x, d, e, f, y, g, h, i, z, 0, 0, 0, 1));
    const name = tokens.slice(14).join(" ").toLowerCase();

    if (TOP_STUDS.includes(name)) {
      const position = new THREE.Vector3().setFromMatrixPosition(child);

      studs.add(key(position.x, position.z));
      continue;
    }

    const subFile = findLDrawFile(name);

    if (subFile) collectMeshStuds(subFile, child, studs);
  }

  return studs;
};

for (const partId of partIds) {
  const meshStuds = collectMeshStuds(findLDrawFile(partId), new THREE.Matrix4(), new Set());
  const jsonStuds = new Set(
    SNAP_REGISTRY[partId].snapPoints.map((p) => key(p.position[0], p.position[2]))
  );

  assert.ok(meshStuds.size > 0, `${partId}: 메쉬에서 돌기를 찾지 못함`);
  assert.deepEqual(
    [...jsonStuds].sort(),
    [...meshStuds].sort(),
    `${partId}: 스냅 데이터가 메쉬와 다름`
  );
}

// 2. 안착 로직 — 실제 메쉬 대신 같은 크기의 상자를 쓴다
const snapOptions = { maxXZ: STUD_UNIT * SNAP_TOLERANCE, minDotY: SNAP_MIN_DOT_Y };

const makeBrick = (partId, x, z, rotationY = 0) => {
  const points = SNAP_REGISTRY[partId].snapPoints.map((p) => p.position);
  const size = (axis) =>
    Math.max(...points.map((p) => p[axis])) - Math.min(...points.map((p) => p[axis]));
  const geometry = new THREE.BoxGeometry(
    size(0) + STUD_PITCH_LDU,
    size(1),
    size(2) + STUD_PITCH_LDU
  ).translate(0, size(1) / 2, 0);
  const brick = new THREE.Group();

  brick.add(new THREE.Mesh(geometry));
  brick.userData.partId = partId;
  brick.scale.set(...BRICK_RENDER_SCALE);
  brick.rotation.set(Math.PI, rotationY, 0);
  brick.position.set(x, size(1) * BRICK_RENDER_SCALE[1], z);

  return brick;
};

const drop = (partId, x, z, others = [], rotationY = 0) => {
  const brick = makeBrick(partId, x, z, rotationY);

  settleBrick(brick, others, snapOptions);

  return brick;
};

const points = (brick, type) =>
  transformSnapPoints(brick).snapPoints.filter((point) => point.type === type);
const studKeys = (brick) => points(brick, "stud-top").map((p) => key(p.position[0], p.position[2]));
const bottomY = (brick) => points(brick, "stud-top")[0].position[1];
const topY = (brick) => points(brick, "stud-bottom")[0].position[1];
const near = (actual, expected, message) =>
  assert.ok(Math.abs(actual - expected) < 1e-6, `${message}: ${actual} (기대 ${expected})`);
const assertOnGrid = (brick, message) =>
  points(brick, "stud-top").forEach(({ position: [x, , z] }) => {
    near((((x % STUD_PITCH) + STUD_PITCH) % STUD_PITCH) - STUD_PITCH / 2, 0, `${message} x`);
    near((((z % STUD_PITCH) + STUD_PITCH) % STUD_PITCH) - STUD_PITCH / 2, 0, `${message} z`);
  });

const QUARTER = Math.PI / 2;

for (const partId of partIds) {
  for (const rotationY of [0, QUARTER]) {
    // 바닥: 어디에 놓아도 돌기가 격자 칸 가운데, 밑면은 바닥
    const ground = drop(partId, 3.3, -17.9, [], rotationY);

    assertOnGrid(ground, `${partId} 바닥`);
    near(bottomY(ground), 0, `${partId} 바닥 높이`);

    // 회전: 격자를 벗어나지 않고, 되돌리면 제자리, 네 번 돌리면 제자리
    const start = ground.position.clone();

    rotateOnStudGrid(ground, rotationY + QUARTER);
    assertOnGrid(ground, `${partId} 회전 후`);
    rotateOnStudGrid(ground, rotationY);
    near(ground.position.distanceTo(start), 0, `${partId} 회전 되돌리기`);

    for (let turn = 1; turn <= 4; turn += 1) rotateOnStudGrid(ground, rotationY + QUARTER * turn);
    near(ground.position.distanceTo(start), 0, `${partId} 네 번 회전`);

    // 쌓기: 모든 부품 조합에서 돌기가 아래 브릭의 돌기 자리에 맞고, 윗면에 딱 올라간다
    for (const targetId of partIds) {
      // 격자에서 벗어나 있는 브릭(예전에 저장한 씬) 위에도 맞물려야 한다
      for (const target of [drop(targetId, 0, 0), makeBrick(targetId, 1.5, 2.5)]) {
        const moving = drop(
          partId,
          target.position.x + 2.2,
          target.position.z - 1.7,
          [target],
          rotationY
        );
        const targetStuds = new Set(studKeys(target));

        assert.ok(
          studKeys(moving).some((stud) => targetStuds.has(stud)),
          `${partId} → ${targetId}: 맞물린 돌기가 없음`
        );
        near(bottomY(moving), topY(target), `${partId} → ${targetId} 높이`);
      }
    }
  }
}

// 놓은 자리에서 가장 가까운 곳에 붙는다 (2x4 위의 2x2)
const base = drop("3001.dat", 20, 10);

near(drop("3003.dat", 31, 9, [base]).position.x, 30, "오른쪽 끝에 놓은 2x2");
near(drop("3003.dat", 9, 11, [base]).position.x, 10, "왼쪽 끝에 놓은 2x2");

// 옆에 맞닿기만 한 브릭 위로는 올라가지 않는다
near(bottomY(drop("3001.dat", 60, 10, [base])), 0, "옆에 붙여 놓은 브릭");

// 같은 자리에 소환하면 겹치지 않고 위에 올라간다
const second = drop("3001.dat", 20, 10, [base]);

near(bottomY(second), topY(base), "같은 자리 소환");

// 3층: 목록 순서와 상관없이 맨 위에 올라간다
near(bottomY(drop("3001.dat", 20, 10, [base, second])), topY(second), "3층");
near(bottomY(drop("3001.dat", 20, 10, [second, base])), topY(second), "3층 (순서 반대)");

// 반만 덮인 브릭: 빈 쪽은 1층 위, 덮인 쪽은 2층 위
const half = drop("3003.dat", 10, 10, [base]);

near(bottomY(drop("3003.dat", 30, 10, [base, half])), topY(base), "빈 쪽");
near(bottomY(drop("3003.dat", 10, 10, [base, half])), topY(half), "덮인 쪽");

// 아래층 브릭을 다시 놓아도 위 브릭 위로 튀어 오르지 않는다
settleBrick(base, [second], snapOptions);
near(bottomY(base), 0, "아래층 브릭 다시 놓기");

// 튀어나온 브릭 위에서 옆으로 옮겨도 그 밑 빈 공간으로 떨어지지 않는다
const pillar = drop("3003.dat", 110, 10);
const beam = drop("3001.dat", 120, 10, [pillar]);
const rider = drop("3003.dat", 110, 10, [pillar, beam]);

near(bottomY(rider), topY(beam), "받침 위에 쌓인 브릭");
rider.position.x += 20;
settleBrick(rider, [pillar, beam], snapOptions);
near(bottomY(rider), topY(beam), "튀어나온 부분 위로 옮긴 브릭");

// 바닥 브릭을 튀어나온 부분 밑에 놓으면 바닥에 그대로 있다
near(bottomY(drop("3005.dat", 135, 5, [pillar, beam, rider])), 0, "튀어나온 부분 밑");

// 같은 높이의 브릭 안으로 끌고 들어가면 그 위로 올라간다
const neighbor = drop("3003.dat", 110, 10, [pillar, beam, rider]);

near(bottomY(neighbor), topY(beam), "옆자리에 쌓인 브릭");
neighbor.position.x += 20;
settleBrick(neighbor, [pillar, beam, rider], snapOptions);
near(bottomY(neighbor), topY(rider), "같은 높이의 브릭 쪽으로 옮긴 브릭");

// 받침을 완전히 벗어나면 그 아래(여기서는 바닥)로 내려온다
neighbor.position.z += 20;
settleBrick(neighbor, [pillar, beam, rider], snapOptions);
near(bottomY(neighbor), 0, "받침을 벗어난 브릭");

// 받침을 빼면 위에 쌓인 브릭들이 아래에서부터 차례로 내려앉고, 그 이동이 기록된다
const floor = drop("3001.dat", 220, 10);
const middle = drop("3001.dat", 220, 10, [floor]);
const upper = drop("3003.dat", 210, 10, [floor, middle]);

floor.position.z += 100;

const reseated = reseatBricks([upper, floor, middle]);

near(bottomY(middle), 0, "받침이 빠진 2층 브릭");
near(bottomY(upper), topY(middle), "그 위의 3층 브릭");
assert.deepEqual(
  reseated.map((move) => move.uuid),
  [middle.uuid, upper.uuid],
  "내려앉은 브릭 기록"
);
near(reseated[0].prevPosition[1] - reseated[0].nextPosition[1], topY(floor), "기록된 이동량");
assert.deepEqual(
  reseatBricks([upper, floor, middle]),
  [],
  "이미 앉아 있으면 아무것도 움직이지 않음"
);

// 회전해서 옆 브릭과 겹치면 그 위로 올라간다
const still = drop("3001.dat", 320, 10);
const turned = drop("3001.dat", 320, 30, [still]);

near(bottomY(turned), 0, "나란히 놓은 브릭");
rotateOnStudGrid(turned, QUARTER);
settleBrick(turned, [still], snapOptions);
near(bottomY(turned), topY(still), "회전해서 옆 브릭과 겹친 브릭");

console.log("check-snap: 통과");
