import { skyline } from './skyline.js';
import { tram } from './tram.js';

// The track stays mounted as the six ticket buttons change. The destination
// always comes from the ledger, even when a restore skips several stops.
export function railway(track) {
  track.innerHTML = skyline() + '<div class="platform">' + tram() + '</div>';
  const car = track.querySelector('.platform');
  let at;
  return (stop, step) => {
    const travel = step && stop === at + 1;
    let from = at;
    if (travel && car.getAnimations().length) {
      // A second tap can arrive before the previous trip has settled.
      // Carry the current distance across rather than jumping to a platform.
      const slot = car.getBoundingClientRect();
      if (slot.width) from = (slot.left - track.getBoundingClientRect().left) / slot.width;
    }
    at = stop;
    car.style.setProperty('--to', stop * 100 + '%');
    car.classList.toggle('travel', travel);
    if (!travel) return;
    car.style.setProperty('--from', from * 100 + '%');
    for (const motion of car.getAnimations({ subtree: true })) motion.currentTime = 0;
  };
}
