const pins = [
  '<path fill="#c37134" d="M6 14h28v17q0 4-4 4H10q-4 0-4-4Z"/><path fill="#ffebaa" d="m9 14 2-9 19 4-2 6"/><path fill="#ed9641" d="M6 18h28v11H6Z"/><circle cx="23" cy="23.5" r="8"/><path d="M23 20v7m-3-4h6"/>',
  '<path fill="#fff0bf" d="M9 5h22v30l-4-3-4 3-4-3-3 3-4-3-3 3Z"/><path d="M14 11h12M14 16h7"/><path d="M6 25h28" stroke="#af4224" stroke-width="4"/><path fill="#e65e29" d="m31 20 5 5-5 5Z"/>',
  '<path fill="#87d5c2" d="M6 33V21h6v12Zm11 0V13h6v20Z"/><path d="M28 33V7h6v26Z"/><circle cx="15" cy="16" r="10" fill="#f9f1c5"/><path fill="#fb9435" d="m23 22 3-3L36 29l-4 4Z"/><path d="m10 17 4-4 3 3 3-4" fill="none"/>',
  '<g transform="rotate(-17 20 20)"><path d="M4 10h32v7a4 4 0 0 0 0 8v6H4v-6a4 4 0 0 0 0-8Z"/><path d="M26 12v17" stroke-dasharray="2 4"/><path fill="#fff4c2" d="m16 13 2 5 5 1-4 4 1 5-4-3-5 3 1-5-4-4 6-1Z"/></g>',
  '<path fill="#6cbfb0" d="M19 19 11 34h18Z"/><path fill="#fed683" d="m3 22 32-14 2 5L5 27Z"/><circle cx="13" cy="12" r="7" fill="#e87635"/><circle cx="19" cy="18" r="3" fill="#fff1b0"/>',
  '<path d="m20 4 14 5v9q0 11-14 18Q6 29 6 18V9Z"/><path fill="#86d0bc" d="m20 10 9 3v6q0 6-9 11-9-5-9-11v-6Z"/><circle cx="20" cy="18" r="3" fill="#164343"/><path d="M20 18v6"/>',
];

export function pin(i) {
  return `<svg aria-hidden="true" viewBox="0 0 40 40" fill="#ffc94e" stroke="#3d2f1c"
      stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${pins[i]}</svg>`;
}

export function mountAtlas(root, { stops, route, signs, success }) {
  const track = root.querySelector('.atlas-track');
  const detail = root.querySelector('#atlas-detail');
  const desktop = matchMedia('(min-width: 1000px) and (min-height: 671px)');
  const markers = stops.map((stop, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'toggles';
    button.dataset.preview = String(i);
    button.setAttribute('aria-controls', detail.id);
    button.innerHTML = `<span>${pin(i)}<i></i></span><b></b>`;
    button.querySelector('b').textContent = signs[i];
    button.addEventListener('click', () => inspect(i, !expanded || i !== selection || desktop.matches));
    track.append(button);
    return button;
  });
  let preview, selection = 0, expanded = false;

  function inspect(index, open) {
    selection = index;
    expanded = open;
    markers.forEach((el, i) => {
      el.setAttribute('aria-pressed', String(open && index === i));
      el.setAttribute('aria-expanded', String(open && index === i));
    });
    const stop = stops[index];
    detail.querySelector('span').textContent = `第 ${index + 1} 站 · ${stop.place}`;
    detail.querySelector('b').textContent = stop.title;
    detail.querySelector('p').textContent = stop.ask(preview);
    detail.hidden = !open;
  }

  window.addEventListener('keydown', event => {
    const i = markers.indexOf(event.target);
    if (i < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
    const to = { ArrowRight:i+1, ArrowLeft:i-1, Home:0, End:stops.length-1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const index = (to + stops.length) % stops.length;
    inspect(index, true);
    markers[index].focus();
  }, true);
  desktop.addEventListener('change', () => {
    if (preview) inspect(selection, desktop.matches);
  });
  return (records, spec, focus) => {
    preview = spec;
    markers.forEach((button, i) => {
      const row = records[i];
      const current = i === records.length;
      const stamp = row ? success(row) ? '已盖章' : '未盖章' : '';
      if (current) button.setAttribute('aria-current', 'location');
      else button.removeAttribute('aria-current');
      button.querySelector('i').textContent = row ? success(row) ? '✓' : '×' : String(i+1);
      button.dataset.stamp = stamp;
      button.setAttribute('aria-label', `第${i+1}站 ${route[i]} ${stamp} 预览委托`);
    });
    if (focus && !records.length) {
      inspect(focus.station, true);
      detail.querySelector('p').textContent = focus.prompt;
    } else inspect(records.length, desktop.matches);
  };
}
