'use strict';
// Keep the original engine, save handlers and controls. Move live controls once.
window.createDriveScreen = function ({pause, isPaused}) {
  const by = id => document.getElementById(id);
  const body = document.body;
  const deck = document.createElement('section');
  deck.id = 'drive';
  deck.hidden = true;
  deck.tabIndex = -1;
  deck.setAttribute('aria-label','運転台');
  deck.innerHTML = `
    <div class="journey">
      <div class="route53"><small id="line53"></small><div id="journey53"></div></div>
      <div id="aspect53"></div><div id="tools53"><button id="details53">設定・詳細</button></div>
    </div>
    <div id="view53">
      <div id="guidance53"></div>
      <div id="prompt53"><strong id="tip53"></strong></div>
      <div id="arrival53"></div>
    </div>
    <div id="strip53"></div>
    <div class="controls53">
      <div class="meters53">
        <div id="pace53"><span>速度 <small>km/h</small></span></div>
        <div id="cap53"><span>制限</span></div>
        <div id="safe53"><span>目安</span><b id="advice53"></b></div>
        <div id="dist53"><span>残り距離</span></div>
        <div id="gear53"><span>ノッチ</span></div>
      </div>
      <div id="master53">
        <div class="range53"><span>制動</span><span>惰行</span><span>加速</span></div>
        <div id="lever53"></div>
      </div>
    </div>`;
  body.append(deck);
  const move = (to,...ids) => by(to).append(...ids.map(by));
  const setup = by('setup');
  const infoPanel = by('cabDash').closest('section.panel');
  const resume = document.createElement('button');
  resume.id = 'resume53';
  resume.textContent = '運転台に戻る';
  resume.hidden = true;
  body.prepend(resume);
  const quick = document.createElement('button');
  quick.className = 'primary';
  quick.id = 'quick53';
  quick.textContent = '運転台に入る';
  quick.onclick = () => by('start').click();
  const title = document.querySelector('main h1');
  title.append(quick);
  const mirror = () => { quick.disabled = by('start').disabled; };
  new MutationObserver(mirror).observe(by('start'), {attributes:true,attributeFilter:['disabled']});
  mirror();
  const career = by('cabCareer');
  setup.after(career);
  by('cabConsolePanel').open = false;
  // Separate optional setup and telemetry from the full-height driving screen.
  const options = document.createElement('details');
  options.id = 'tripOptions53';
  options.innerHTML = '<summary>天候・ダイヤ・難易度などの詳細設定</summary>';
  const row = setup.querySelector('.row');
  const secondary = document.createElement('div');
  secondary.className = 'row';
  secondary.append(...Array.from(row.children).slice(8));
  options.append(secondary);
  row.after(options);
  const extra = document.createElement('details');
  extra.innerHTML = '<summary>車両別の計器・運行行程表・コントローラー</summary>';
  infoPanel.before(extra);
  extra.append(infoPanel);
  setup.before(by('result'));
  by('result').tabIndex = -1;
  setup.before(by('cabMissionLive'));
  by('cabMissionLive').hidden = true;
  move('journey53','from','to');
  move('aspect53','signal');
  by('tools53').prepend(by('cabHorn'),by('pause'));
  by('view53').prepend(by('scene'));
  move('prompt53','primary');
  move('arrival53','cabOps','stationService');
  move('view53','incident');
  move('strip53','progress');
  for (const [id,source] of Object.entries({pace:'speed',cap:'limit',dist:'distance',gear:'notch'})) move(id+'53',source);
  const keys = document.querySelector('.notches');
  by('lever53').before(keys);
  move('lever53','cabBrake','cabLever','cabNeutral');
  // Vehicle-specific paired controls stay available alongside the main handle.
  by('master53').append(by('cabDualControls'));
  by('cabConsolePanel').querySelector(':scope > small').textContent = '運転中の計器を確認できます。操作は運転台で行います。';
  by('warn').textContent = '減速してください';
  by('guidance53').append(by('warn'),by('status'));
  by('scene').querySelectorAll(':scope > svg').forEach(svg=>svg.setAttribute('preserveAspectRatio','none'));
  const note = by('cabFeedback');
  by('cabMissionLive').after(note);
  const remaining = by('distance');
  const show = (id,value) => { if(by(id).textContent!==value) by(id).textContent = value; };
  let restore = false;
  function open() {
    by('cabMissionLive').hidden = false;
    resume.hidden = true;
    deck.hidden = false;
    body.classList.add('driving53');
    deck.focus({preventScroll:true});
  }
  function leave() {
    deck.hidden = true;
    body.classList.remove('driving53');
    window.scrollTo(0,0);
  }
  by('details53').onclick = () => {
    restore = !isPaused();
    if (restore) pause();
    leave();
    resume.hidden = false;
    extra.open = true;
    resume.focus({preventScroll:true});
  };
  resume.onclick = () => {
    setup.open = false;
    open();
    if(restore && isPaused()) pause();
  };
  function sync(s) {
    if (s.phase === 'complete') {
      if(!deck.hidden) {
        leave();
        by('result').focus({preventScroll:true});
        by('result').scrollIntoView({block:'start'});
      }
      return;
    }
    const phase = s.phase;
    if(deck.dataset.phase!==phase) {
      deck.dataset.phase = phase;
      if(phase==='station') by('stationService').append(by('prompt53'));
      else by('view53').append(by('prompt53'));
    }
    by('arrival53').hidden = phase!=='station';
    by('prompt53').hidden = by('primary').hidden;
    show('tip53', phase==='ready'?'発車後、P1〜P4で加速':phase==='retry'?s.log:'');
    show('line53',by('trainName').textContent+'　'+by('cabWeather').textContent+'　'+
        (s.schedule?by('cabTimetableClock').textContent:by('cabElapsed').textContent));
    show('advice53',by('cabSafeSpeed').textContent.split(' ')[0]);
    by('pace53').dataset.over=by('cabSpeedReadout').dataset.over;
    const signal = s.signal && !s.signal.released;
    const dest = by('target').textContent;
    const d = (signal?s.signal.at:s.stops[s.leg+1].metres)-s.x;
    show('distance', (Math.abs(d)<30 ? d.toFixed(1) : Math.round(d))+' m');
    remaining.parentNode.firstElementChild.textContent = signal?'停止信号まで':dest.endsWith('（通過）')?'通過まで':'停車まで';
    by('dist53').dataset.stop=String(!!signal);
    by('guidance53').hidden = phase==='incident' || phase==='station' || phase==='retry';
    by('status').hidden = !by('warn').hidden || phase==='ready';
    if(phase==='ready' && isPaused()) show('tip53','一時停止中');
    if(phase==='running' && !isPaused() && !by('status').hidden && s.log.startsWith('発車') && s.v>1)
      show('status',by('cabAnnouncement').textContent);
    by('master53').inert = phase!=='running'||isPaused();
  }
  return {open,sync};
};
