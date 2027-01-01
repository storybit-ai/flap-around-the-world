// Who can play. Each person has a name and a color, and the game remembers their records.
// These names are public. To play with your own, see js/family.js in the README. To add someone, copy a line. `wing` is the three feather colors.
import { PLAYER_COLORS } from './models.js';

const EVERYONE = [
  { id: 'bluebird', name: 'Bluebird', main: '#2f7fe8', dark: '#174fa3', wing: ['#8cc6ff', '#2f7fe8', '#2346b8'], skin: '#e2a67a' },
  { id: 'flamingo', name: 'Flamingo', main: '#f0408c', dark: '#b51e68', wing: ['#ff8fc0', '#f0408c', '#a53cc0'], skin: '#e2a67a' },
  { id: 'canary', name: 'Canary', main: '#ffb51f', dark: '#d98200', wing: ['#ffe27a', '#ffc42e', '#ff9f1c'], skin: '#e2a67a' },
  { id: 'parrot', name: 'Parrot', main: '#2fb86a', dark: '#12824a', wing: ['#a8e05f', '#2fb86a', '#118a8f'], skin: '#e2a67a' },
  { id: 'robin', name: 'Robin', main: '#f2692a', dark: '#b8430f', wing: ['#ffb380', '#f2692a', '#c23a2e'], skin: '#e2a67a' },
  { id: 'hummingbird', name: 'Hummingbird', main: '#8a55d8', dark: '#5c2fa3', wing: ['#cbaaf5', '#8a55d8', '#4f6fe0'], skin: '#e2a67a' },
];

// At home, js/family.js can hold your own names instead (see the README). The public website never looks for it.
const home = ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname);
export const PROFILES = (home && (await import('./family.js').catch(() => null))?.FAMILY) || EVERYONE;
export const OWN_NAMES = PROFILES !== EVERYONE, MAX_PLAYERS = 4;

// Everything that draws a player looks up PLAYER_COLORS[i], so changing seats changes every color at once.
export function seat(ids) {
  const chosen = ids.map((id) => PROFILES.find((p) => p.id === id)).filter(Boolean), spare = PROFILES.filter((p) => !chosen.includes(p));
  while (chosen.length < MAX_PLAYERS) chosen.push(spare.shift());
  PLAYER_COLORS.splice(0, PLAYER_COLORS.length, ...chosen);
}
