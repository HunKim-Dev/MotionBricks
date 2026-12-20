"use client";

import { create } from "zustand";

export type SavedBrick = {
  uuid: string;
  partId: string | null;
  name: string | null;
  position: [number, number, number];
  rotation: [number, number, number];
  color: string | null;
};

export type SavedScene = {
  bricks: SavedBrick[];
};

// 이동·회전·색 변경은 React 상태를 바꾸지 않으므로, 씬을 미리 만들어 두지 않고 저장하는 순간에 읽는다
type SceneState = {
  getScene: (() => SavedScene) | null;
  setGetScene: (getScene: () => SavedScene) => void;
};

export const useSceneExporterStore = create<SceneState>((set) => ({
  getScene: null,
  setGetScene: (getScene) => set({ getScene }),
}));
