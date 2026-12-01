// 외부 3D 모델 불러오기. 모두 CC0 무료 에셋이고 출처는 assets/CREDITS.md 에 적었다.
// 불러오지 못한 모델은 art.js 가 예전처럼 코드로 만든 모양으로 대신 그린다.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

export const NATURE = [
  'CommonTree_3', 'CommonTree_5', 'Pine_1', 'Pine_2', 'Pine_5',
  'Bush_Common_Flowers', 'Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3',
  'Grass_Common_Short', 'Grass_Common_Tall', 'Grass_Wispy_Short', 'Flower_3_Group', 'Flower_4_Group', 'Fern_1', 'Plant_1_Big',
];

const FILES = {
  // Quaternius · Ultimate Monsters
  slime: 'assets/monsters/GreenBlob.gltf',
  demon: 'assets/monsters/Demon.gltf',
  mushroom: 'assets/monsters/Mushnub.gltf',
  ghost: 'assets/monsters/Ghost.gltf',
  // Quaternius · Pirate Kit
  pistol: 'assets/pirate/Weapon_Pistol.gltf',
  // KayKit · Adventurers
  shield: 'assets/kaykit/shield_round.gltf',
  sword: 'assets/kaykit/sword_1handed.gltf',
  staff: 'assets/kaykit/staff.gltf',
  crossbow: 'assets/kaykit/crossbow_2handed.gltf',
  // KayKit · Dungeon Remastered
  banner: 'assets/kaykit/banner_shield_yellow.gltf.glb',
  barrel: 'assets/kaykit/barrel_large.gltf.glb',
  barrels: 'assets/kaykit/barrel_small_stack.gltf.glb',
  crates: 'assets/kaykit/crates_stacked.gltf.glb',
  swordShield: 'assets/kaykit/sword_shield.gltf.glb',
  // Quaternius · Stylized Nature MegaKit
  ...Object.fromEntries(NATURE.map((n) => [n, `assets/nature/${n}.gltf`])),
};

export const GL = {}; // 이름 → 불러온 glTF ({ scene, animations })

// 모두 불러온다. 실패한 이름 목록을 돌려준다.
export async function loadModels(onProgress) {
  const loader = new GLTFLoader();
  const keys = Object.keys(FILES), failed = [];
  let done = 0;
  await Promise.all(keys.map(async (k) => {
    try { GL[k] = await loader.loadAsync(FILES[k]); }
    catch (e) { failed.push(k); console.warn('모델을 불러오지 못함:', FILES[k], e); }
    if (onProgress) onProgress(++done, keys.length);
  }));
  return failed;
}
