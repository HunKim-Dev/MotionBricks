"use client";

import { useEffect } from "react";
import * as THREE from "three";
import { LDrawLoader } from "three/examples/jsm/loaders/LDrawLoader.js";
import { LDrawConditionalLineMaterial } from "three/examples/jsm/materials/LDrawConditionalLineMaterial.js";
import { LDRAW_PATH, BRICK_RENDER_SCALE, BRICK_CATALOG } from "config/brick-config";
import { useBrickPartsStore } from "@/store/brick-parts";
import { useUndoRedoStore } from "@/store/undo-redo";
import type { SavedScene } from "@/store/scene-exporter";
import { markBrickRoot, cloneBrickMaterials } from "@/utils/ldraw-clone-materials";
import alignToStudGrid from "@/snap/align-to-stud-grid";
import reseatBricks from "@/snap/reseat-bricks";

const CATALOG_BY_NAME = new Map(BRICK_CATALOG.map((item) => [item.name, item]));

type Params = {
  scene: THREE.Scene;
  loadedGroups: THREE.Group[];
  setLoadedGroups: React.Dispatch<React.SetStateAction<THREE.Group[]>>;
};

const useSceneImporter = ({ scene, loadedGroups, setLoadedGroups }: Params) => {
  const setBrickParts = useBrickPartsStore((state) => state.setBrickParts);
  const addPart = useBrickPartsStore((state) => state.addPart);

  useEffect(() => {
    const loader = new LDrawLoader();
    loader.setConditionalLineMaterial(LDrawConditionalLineMaterial);
    loader.setPartsLibraryPath(LDRAW_PATH);

    const handleSceneLoad = (event: Event) => {
      const imported = (event as CustomEvent<SavedScene>).detail;
      if (!imported) return;

      useUndoRedoStore.getState().clear();

      loadedGroups.forEach((group) => {
        scene.remove(group);
        window.dispatchEvent(new CustomEvent("layer-deleted", { detail: { uuid: group.uuid } }));
      });
      setLoadedGroups([]);
      setBrickParts([]);
      // 사라진 브릭에 툴바와 이동 핸들이 남지 않게 선택을 푼다
      window.dispatchEvent(new CustomEvent("handle-missed"));

      const importedGroups: THREE.Group[] = [];
      const catalogBricks = (imported.bricks ?? []).flatMap((brick) => {
        const catalogItem = brick.name ? CATALOG_BY_NAME.get(brick.name) : undefined;

        return catalogItem ? [{ brick, catalogItem }] : [];
      });

      catalogBricks.forEach(({ brick, catalogItem }) => {
        loader.load(catalogItem.path, (group) => {
          markBrickRoot(group);
          cloneBrickMaterials(group);
          group.userData.partId = catalogItem.id;

          group.scale.set(...BRICK_RENDER_SCALE);

          const [x, y, z] = brick.position;
          const [rotationX, rotationY, rotationZ] = brick.rotation;

          group.position.set(x, y, z);
          group.rotation.set(rotationX, rotationY, rotationZ);

          const colorHex = brick.color;

          if (colorHex) {
            group.traverse((object) => {
              if (!(object instanceof THREE.Mesh)) return;

              const brickMaterial = object.material as
                | THREE.MeshStandardMaterial
                | THREE.MeshPhongMaterial
                | THREE.MeshBasicMaterial
                | null
                | undefined;

              if (!brickMaterial || !brickMaterial.color) return;

              brickMaterial.color.set(colorHex);
            });
          }

          // 예전에 저장한 씬은 격자에서 어긋나 있을 수 있어, 돌기 격자에 맞춰 불러온다
          alignToStudGrid(group);

          scene.add(group);
          importedGroups.push(group);

          // 다 불러오면 격자 맞춤으로 겹치거나 받침을 잃은 브릭의 높이를 한 번에 정리한다
          if (importedGroups.length === catalogBricks.length) reseatBricks(importedGroups);

          setLoadedGroups((prev) => [...prev, group]);

          addPart({
            id: catalogItem.id,
            name: brick.name ?? "Brick",
            uuid: group.uuid,
          });

          window.dispatchEvent(
            new CustomEvent("layer-added", {
              detail: {
                uuid: group.uuid,
                name: brick.name ?? "Brick",
                color: colorHex ?? undefined,
              },
            })
          );
        });
      });
    };

    window.addEventListener("scene-load", handleSceneLoad as EventListener);
    return () => window.removeEventListener("scene-load", handleSceneLoad as EventListener);
  }, [scene, loadedGroups, setLoadedGroups, setBrickParts, addPart]);
};

export default useSceneImporter;
