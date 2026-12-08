# 외부 3D 에셋 출처

모두 **CC0 1.0** (퍼블릭 도메인) 무료 에셋이다. 출처 표기 의무는 없지만, 수업 안내("Say which part is which")에 따라 외부 에셋임을 밝힌다.
게임 규칙, 실험 설계, HUD, 반응 시간 기록, 하늘·산·울타리·횃불 기둥, 부엉 교관, 효과와 소리, 몬스터 색 바꾸기, 배치는 직접 만들었다.

| 폴더 | 에셋 | 제작자 | 받은 곳 | 쓰는 곳 |
|---|---|---|---|---|
| `monsters/` | Ultimate Monsters (GreenBlob, Demon, Mushnub, Ghost) | Quaternius | quaternius.com (Google Drive) | 몬스터 표적: 슬라임·악마·버섯·유령. 몸통 색을 지령 색으로 바꿔 씀 |
| `pirate/` | Pirate Kit (Weapon_Pistol) | Quaternius | quaternius.com (Google Drive) | 손에 드는 권총. 룬 보석은 직접 붙임 |
| `kaykit/` | KayKit Adventurers (shield_round, sword_1handed, staff, crossbow_2handed) | Kay Lousberg | github.com/KayKit-Game-Assets | 문양 과녁의 방패 (검·지팡이·석궁은 무기 고르는 곳에 썼는데, 12/8 그 단계를 빼서 지금은 안 씀) |
| `kaykit/` | KayKit Dungeon Remastered (banner_shield_yellow, barrel_large, barrel_small_stack, crates_stacked, sword_shield) | Kay Lousberg | github.com/KayKit-Game-Assets | 횃불 기둥 깃발, 훈련장 소품 |
| `nature/` | Stylized Nature MegaKit (나무 5종, 바위 3종, 풀 3종, 꽃·덤불·고사리·풀잎) | Quaternius | quaternius.itch.io/stylized-nature-megakit | 훈련장 옆과 뒤의 배경 |

## 바꾼 점

- `nature/`: 노멀맵을 빼고, 큰 텍스처(2048 px)를 512–1024 px로 줄였다 (Quest 3S 부담 줄이기).
- 모든 재질은 불러올 때 가벼운 Lambert 재질로 바꾸고, 몬스터는 툰 재질로 바꾼다 (`art.js`).
- 라이선스 원문: `monsters/License.txt`, `kaykit/LICENSE_Adventurers.txt`, `kaykit/LICENSE_Dungeon.txt`
