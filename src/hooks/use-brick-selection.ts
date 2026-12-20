import { useCallback, useRef, useEffect, useState } from "react";
import * as THREE from "three";
import { getBrickRoot } from "@/utils/get-brick-root";

type PickEvent = {
  delta: number;
  object: THREE.Object3D;
  eventObject?: THREE.Object3D;
  stopPropagation?: () => void;
};

const useBrickSelection = (selectPart: (uuid: string | null) => void, scene: THREE.Scene) => {
  const selectedObjectRef = useRef<THREE.Object3D | null>(null);
  const [selectedObject, setSelectedObject] = useState<THREE.Object3D | null>(null);

  const setSelectedBrick = useCallback((uuid: string | null) => {
    window.dispatchEvent(new CustomEvent("ui/brick/highlight", { detail: uuid }));
  }, []);

  const setObjectOpacity = useCallback((object: THREE.Object3D, alpha: number) => {
    object.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        const singleMaterial = mesh.material as THREE.Material;

        singleMaterial.transparent = alpha < 1;
        singleMaterial.opacity = alpha;
        singleMaterial.needsUpdate = true;
      }
    });
  }, []);

  const selectBrick = useCallback(
    (brickRoot: THREE.Object3D) => {
      if (selectedObjectRef.current) setObjectOpacity(selectedObjectRef.current, 1);

      setObjectOpacity(brickRoot, 0.5);
      selectedObjectRef.current = brickRoot;

      setSelectedObject(brickRoot);

      setSelectedBrick(brickRoot.uuid);
      selectPart(brickRoot.uuid);
    },
    [setObjectOpacity, setSelectedBrick, selectPart]
  );

  const handlePick = useCallback(
    (event: PickEvent) => {
      // 클릭은 시선 방향으로 겹친 브릭 모두에 앞에서부터 전달된다. 맨 앞 브릭에서 멈추지 않으면 맨 뒤 브릭이 선택된다
      event.stopPropagation?.();

      if (event.delta > 8) return;

      if (selectedObjectRef.current) {
        setObjectOpacity(selectedObjectRef.current, 1);
        selectedObjectRef.current = null;
      }

      const clickedThreeObject = event.object;
      const isPickable =
        clickedThreeObject instanceof THREE.Mesh ||
        clickedThreeObject instanceof THREE.LineSegments ||
        clickedThreeObject instanceof THREE.Line;

      if (!isPickable) return;

      const objectOpacityChange: THREE.Object3D = event.eventObject ?? event.object;

      selectBrick(getBrickRoot(objectOpacityChange));
    },
    [setObjectOpacity, selectBrick]
  );

  const handleMiss = useCallback(() => {
    if (selectedObjectRef.current) {
      setObjectOpacity(selectedObjectRef.current, 1);
      selectedObjectRef.current = null;
    }

    setSelectedObject(null);
    setSelectedBrick(null);
    selectPart(null);
  }, [setObjectOpacity, setSelectedBrick, selectPart]);

  useEffect(() => {
    window.addEventListener("handle-missed", handleMiss);
    return () => window.removeEventListener("handle-missed", handleMiss);
  }, [handleMiss]);

  // 레이어 목록에서 고른 브릭을 화면에서도 선택한다
  useEffect(() => {
    const onSelectLayer = (event: Event) => {
      const { uuid } = (event as CustomEvent<{ uuid: string }>).detail;
      const brickRoot = scene.getObjectByProperty("uuid", uuid);

      if (brickRoot) selectBrick(brickRoot);
    };

    window.addEventListener("select-layer", onSelectLayer);
    return () => window.removeEventListener("select-layer", onSelectLayer);
  }, [scene, selectBrick]);

  return { selectedObject, selectedObjectRef, handlePick, handleMiss };
};

export default useBrickSelection;
