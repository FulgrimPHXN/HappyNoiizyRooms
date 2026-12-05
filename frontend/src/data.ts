import type { Room, Appearance } from './api';
export const DEMO_USER = 'demo-gm';
export const demoRooms: Room[] = [
  { roomId: 'demo-1', roomName: 'По ту сторону тумана', inviteCode: 'MIST2026', ownerId: DEMO_USER, players: { [DEMO_USER]: 'GM', 'Элиан': 'PLAYER', 'Мира': 'PLAYER', 'Торин': 'PLAYER' } },
  { roomId: 'demo-2', roomName: 'Шёпот Древнего леса', inviteCode: 'FOREST26', ownerId: DEMO_USER, players: { [DEMO_USER]: 'GM', 'Лис': 'PLAYER', 'Нора': 'PLAYER' } },
  { roomId: 'demo-3', roomName: 'Проклятие Чёрной башни', inviteCode: 'TOWER26', ownerId: 'Алексей', players: { [DEMO_USER]: 'PLAYER', 'Алексей': 'GM', 'Ада': 'PLAYER', 'Сэм': 'PLAYER', 'Рин': 'PLAYER' } },
];
export const demoAppearance: Record<string, Appearance> = {
  'demo-1': { cover: 'mountains', system: 'Dungeons & Dragons', description: 'За перевалом исчезают караваны. Старые карты ведут в город, которого не должно существовать. Ваша история только начинается.', favorite: true },
  'demo-2': { cover: 'forest', system: 'Pathfinder', description: 'Лес помнит имена тех, кто вошёл под его кроны. Но не всех, кто вернулся.', favorite: false },
  'demo-3': { cover: 'castle', system: 'Dungeons & Dragons', description: 'Колокол в заброшенной башне звонит каждую полночь. Пришло время узнать, кто его раскачивает.', favorite: false },
};
