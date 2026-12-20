import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useBrickPartsStore } from "@/store/brick-parts";
import { useUndoRedoStore } from "@/store/undo-redo";
import alignToStudGrid from "@/snap/align-to-stud-grid";
import requestSettle from "@/snap/request-settle";
import { toPositionTuple, isSamePosition } from "@/utils/to-position-tuple";

type Params = {
  selectedObject: THREE.Object3D | null;
  enabled: boolean;
  onEnd?: () => void;
};

export default function useVictoryDragPlane({ selectedObject, enabled, onEnd }: Params) {
  const { camera, gl, controls } = useThree();
  const dragPlane = useRef<THREE.Plane | null>(null);
  const startOffset = useRef<THREE.Vector3 | null>(null);
  const raycaster = useRef(new THREE.Raycaster());
  const cursorNDC = useRef(new THREE.Vector2());
  const tempRay = useRef(new THREE.Ray());
  const tempVector = useRef(new THREE.Vector3());
  const hitPointWorld = useRef(new THREE.Vector3());
  const selectedStartWorld = useRef(new THREE.Vector3());
  const desiredWorld = useRef(new THREE.Vector3());
  const localTarget = useRef(new THREE.Vector3());
  const dragStartPos = useRef<[number, number, number] | null>(null);

  // 브이는 끌기용 포인터 입력도 함께 보낸다. 브릭을 고른 채라면 그 입력에 화면까지 돌아가므로, 끄는 동안 화면 회전을 막는다.
  // 선택하자마자 브이로 넘어와도 놓치지 않도록, 화면 갱신을 기다리지 않고 이벤트를 받는 즉시 처리한다
  useEffect(() => {
    const orbit = controls as OrbitControlsImpl | null;

    if (!orbit) return;

    const lockOrbit = () => {
      if (useBrickPartsStore.getState().selectedBrickUuid) orbit.enabled = false;
    };
    const unlockOrbit = () => {
      orbit.enabled = true;
    };

    window.addEventListener("victory-drag-start", lockOrbit);
    window.addEventListener("victory-drag-end", unlockOrbit);

    return () => {
      window.removeEventListener("victory-drag-start", lockOrbit);
      window.removeEventListener("victory-drag-end", unlockOrbit);
    };
  }, [controls]);

  useEffect(() => {
    if (!enabled || !selectedObject || !camera || !gl) return;

    selectedObject.getWorldPosition(selectedStartWorld.current);
    dragPlane.current = new THREE.Plane(new THREE.Vector3(0, 1, 0), -selectedStartWorld.current.y);
    startOffset.current = null;
    dragStartPos.current = toPositionTuple(selectedObject);

    const onCursorMove = (event: Event) => {
      if (!dragPlane.current || !selectedObject) return;

      const { x, y } = (event as CustomEvent<{ x: number; y: number }>).detail;
      const canvasBounds = gl.domElement.getBoundingClientRect();

      cursorNDC.current.set(
        ((x - canvasBounds.left) / canvasBounds.width) * 2 - 1,
        -(((y - canvasBounds.top) / canvasBounds.height) * 2 - 1)
      );

      raycaster.current.setFromCamera(cursorNDC.current, camera);
      tempRay.current.copy(raycaster.current.ray);

      const p0 = tempRay.current.origin;
      const p1 = tempRay.current.at(1000, tempVector.current);
      const line = new THREE.Line3(p0, p1);

      if (dragPlane.current.intersectLine(line, hitPointWorld.current)) {
        if (!startOffset.current) {
          selectedObject.getWorldPosition(selectedStartWorld.current);
          startOffset.current = new THREE.Vector3().subVectors(
            hitPointWorld.current,
            selectedStartWorld.current
          );
        }

        desiredWorld.current.copy(hitPointWorld.current).sub(startOffset.current!);

        const parent = selectedObject.parent;
        if (parent) {
          localTarget.current.copy(desiredWorld.current);
          parent.worldToLocal(localTarget.current);
          selectedObject.position.x = localTarget.current.x;
          selectedObject.position.z = localTarget.current.z;
        } else {
          selectedObject.position.x = desiredWorld.current.x;
          selectedObject.position.z = desiredWorld.current.z;
        }

        alignToStudGrid(selectedObject);
      }
    };

    const handleVictoryDragEnd = () => {
      if (selectedObject && dragStartPos.current) {
        const reseated = requestSettle(selectedObject);

        const prev = dragStartPos.current;
        const next = toPositionTuple(selectedObject);

        if (!isSamePosition(prev, next)) {
          useUndoRedoStore.getState().push({
            type: "move",
            uuid: selectedObject.uuid,
            prevPosition: prev,
            nextPosition: next,
            reseated,
          });
        }
      }
      dragStartPos.current = null;
      startOffset.current = null;
      onEnd?.();
    };

    // 브이가 이동 핸들을 잡고 시작됐다면, 놓는 순간 핸들 쪽이 자리 잡기와 기록을 이미 끝냈다. 같은 이동을 또 기록하지 않는다
    const onHandleDrop = (event: Event) => {
      if ((event as CustomEvent<boolean>).detail === false) {
        dragStartPos.current = toPositionTuple(selectedObject);
      }
    };

    window.addEventListener("cursor-move", onCursorMove);
    window.addEventListener("victory-drag-end", handleVictoryDragEnd);
    window.addEventListener("orbit-lock", onHandleDrop);

    return () => {
      window.removeEventListener("cursor-move", onCursorMove);
      window.removeEventListener("victory-drag-end", handleVictoryDragEnd);
      window.removeEventListener("orbit-lock", onHandleDrop);
    };
  }, [enabled, selectedObject, camera, gl, onEnd]);
}
