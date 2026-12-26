import { dailyBook, dailyOffer, dailyVerdict, localDay, shiftDay } from './daily.js';
import { pin } from './atlas.js';

const $ = id => document.getElementById(id);

export function mountDaily({ version, rules, kernel, route, signs, launch, leave }) {
  const archive = dailyBook({ version, rules, kernel, storage:window });
  const dialog = $('daily');
  let preview, active, currentBest, result, resumable;
  const names = indices => indices.map(i => signs[i]).join('、');

  function show(date) {
    const today = localDay();
    preview = dailyOffer(date, today) ?? dailyOffer(today);
    const prior = archive.best(preview);
    const saved = archive.resume(preview);
    $('daily-date').textContent = preview.date;
    $('daily-today').textContent = preview.date === today ? '今日委托' : '回到今天';
    $('daily-today').disabled = preview.date === today;
    $('daily-forward').disabled = preview.date === today;
    $('daily-prev').disabled = !dailyOffer(shiftDay(preview.date, -1));
    $('daily-stamps').innerHTML = preview.stops.map(index => `<div class="daily-stamp">
      ${pin(index)}<div>第 ${index+1} 站<strong>${route[index]}</strong></div></div>`).join('');
    $('daily-goal').textContent = `按新手规则通关，拿到这两枚章，总分不低于 ${preview.target}。`;
    $('daily-best').textContent = prior
      ? `本机最佳 ${prior.score} 分 · ${dailyVerdict(preview, prior).complete ? '双章达成' : '还差一步'} · ${rules.money(prior.cash)}`
      : '还没留过成绩。来盖第一枚章！';
    $('daily-resume').hidden = !saved;
    if (saved) $('daily-resume').textContent = `继续第 ${saved.index + 1} 站`;
    $('daily-start').textContent = saved ? '重新挑战' : prior ? '再战这一天 →' : '接下双章委托 →';
    const link = new URL(location.href);
    link.search = new URLSearchParams({ daily:preview.date });
    link.hash = '';
    $('daily-picker').max = today;
    $('daily-picker').value = preview.date;
    $('daily-share').hidden = !['https:', 'http:'].includes(link.protocol);
    if (!$('daily-share').hidden) $('daily-link').value = link.href;
    if (!dialog.open) {
      dialog.showModal();
      dialog.scrollTop = 0;
      $('daily-close').focus({ preventScroll:true });
    }
  }

  function start(resume) {
    const pending = resume ? archive.resume(preview) : null;
    if (resume && !pending) return show(preview.date);
    active = preview;
    dialog.close();
    if (!resume) archive.save(active, []);
    launch(active, archive.tier, pending);
  }

  function reset(day) {
    active = day;
    currentBest = day && archive.best(day);
    result = null;
    resumable = true;
    $('daily-leave').hidden = !day;
    $('menu-note').textContent = day ? `${day.date} · 双章委托 · ${names(day.stops)}` : '街口的风也停了。暂停期间不会提交任何交易。';
  }

  function record(state) {
    if (!active || state.seed !== active.seed || state.tier.id !== archive.tier.id) return;
    const actions = state.records.map(r => r.action);
    if (state.outcome) result = archive.finish(active, actions);
    else {
      resumable = archive.save(active, actions);
      if (!resumable) $('menu-note').textContent = '这次进度未能保存，离开后需从头开始。';
    }
  }

  function summary(run) {
    const { complete, missing } = dailyVerdict(active, run);
    if (complete) return '双章达成';
    const gaps = [];
    if (missing.length) gaps.push(`缺${names(missing)}章`);
    if (run.score < active.target) gaps.push(`还差 ${active.target - run.score} 分`);
    if (run.outcome === 'lost') gaps.push('未通关');
    return gaps.join(' · ');
  }

  function receipt(run) {
    if (!active) return '';
    const best = !result?.saved ? '未能保存' : result.improved
      ? '本机新纪录' : `最佳 ${result.previous.score} 分`;
    return `<div id="daily-result"><strong>${summary(run)}</strong><span>${run.score} 分 · ${best}</span></div>`;
  }

  function objective(run) {
    const labels = active.stops.map(i => {
      const record = run.records[i];
      const mark = !record ? '◇' : record.points === record.maxPoints ? '✓' : '×';
      return `${mark}${signs[i]}`;
    });
    return `双章 · ${labels.join(' ')} · ${active.target} 分`;
  }

  function progress(run) {
    if (!active) return '';
    const heading = `<h3 class="daily-progress">${active.date}<br>${objective(run)}</h3>`;
    const goal = `<p>新手通关后再看两枚指定章与总分。${summary(run)}。${resumable ? '' : '暂时无法保存进度。'}</p>`;
    if (!currentBest) return heading + goal;
    const rows = run.records.map((record, i) => {
      const previous = currentBest.records[i];
      if (!previous) return '';
      return `<tr class="daily-split"><th scope="row">${signs[i]}</th><td>${previous.points}</td><td>${record.points}</td>
        <td>${rules.signed(record.after - previous.after)}</td></tr>`;
    }).join('');
    return `${heading}${goal}<h3>上次最佳 ${currentBest.score} 分</h3>` + (rows
      ? `<table><thead><tr><th>站点</th><th>上次</th><th>这次</th><th>余额差</th></tr></thead><tbody>${rows}</tbody></table>` : '');
  }

  $('daily-open').onclick = () => show(localDay());
  $('daily-prev').onclick = () => show(shiftDay(preview.date, -1));
  $('daily-forward').onclick = () => show(shiftDay(preview.date, 1));
  $('daily-today').onclick = () => show(localDay());
  $('daily-jump').onsubmit = event => {
    event.preventDefault();
    const date = $('daily-picker').value;
    if (!dailyOffer(date)) return;
    show(date);
    dialog.scrollTop = 0;
    $('daily-date').focus({ preventScroll:true });
  };
  $('daily-link').onclick = event => event.target.select();
  $('daily-close').onclick = () => dialog.close();
  $('daily-start').onclick = () => start(false);
  $('daily-resume').onclick = () => start(true);
  $('daily-leave').onclick = leave;
  dialog.addEventListener('close', () => {
    if (active || dialog.open) return;
    const link = new URL(location.href);
    if (link.searchParams.has('daily')) {
      link.searchParams.delete('daily');
      history.replaceState(null, '', link);
    }
    $('daily-open').focus({ preventScroll:true });
  });
  function followLink() {
    const day = dailyOffer(new URL(location.href).searchParams.get('daily'));
    if (day) show(day.date);
  }
  const title = run => dailyVerdict(active, run).complete ? '双章齐了！' : '新手通关，双章未齐';
  return { followLink, reset, record, receipt, objective, progress, title, get day() { return active; } };
}
