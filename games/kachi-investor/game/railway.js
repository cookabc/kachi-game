import { skyline } from './skyline.js';
import { tram } from './tram.js';

export function railway(track) {
  track.innerHTML = skyline() + '<div class="platform">' + tram() + '</div>';
  const car = track.querySelector('.platform');
  let at;
  return (stop, step) => {
    const travel = step && stop === at + 1;
    let from = at;
    if (travel && car.getAnimations().length) {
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
