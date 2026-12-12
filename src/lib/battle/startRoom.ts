import { BATTLE_SETTINGS } from "./settings";

/**
 * Which room a run starts in, from the `?room=` part of the page address. This is a way for
 * the developer to reach the later enemies without playing through the earlier rooms, so it
 * does nothing in a production build. Rooms are counted from 1 in the address; the result is
 * the room's position in the list (counted from 0). Anything unusable means the first room.
 */
export function startRoomFromQuery(
  value: string | string[] | undefined,
  { isProduction }: { isProduction: boolean },
) {
  if (isProduction || typeof value !== "string" || !/^\d+$/.test(value)) return 0;
  const roomNumber = Number(value);
  return roomNumber >= 1 && roomNumber <= BATTLE_SETTINGS.rooms.length ? roomNumber - 1 : 0;
}
