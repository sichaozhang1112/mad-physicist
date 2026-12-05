(() => {
  const form = document.getElementById('studies');
  const fields = form.elements;
  const canvas = document.getElementById('preview');
  const summary = document.getElementById('selection');
  const pause = document.getElementById('pause');
  const copy = document.getElementById('copy');
  const placements = {
    corners: ['A', 'Two short arms hook around opposite corners.'],
    edge: ['B', 'Two long arms thread over and under the rim.'],
    behind: ['C', 'The arms hide on the back. Two tips peek past the edges.']
  };
  const motions = {
    tip: ['1', 'The stems hold still as the tips curl inward and unfurl.'],
    wave: ['2', 'A bend travels from the base of each arm to its tip.'],
    grip: ['3', 'Each arm reaches, tightens its grip, holds, then lets go.']
  };
  const offline = location.protocol === 'file:';
  const params = new URLSearchParams(offline ? location.hash.slice(1) : location.search);
  const choices = {};
  for (const scene of ['letter', 'credits']) {
    const pair = params.get(scene);
    choices[scene] = /^[ABC][123]$/.test(pair) ? pair : 'A1';
  }
  const initialScene = params.get('scene');
  if (['sealed', 'open', 'credits'].includes(initialScene)) fields.scene.value = initialScene;

  const sceneKey = () => fields.scene.value === 'credits' ? 'credits' : 'letter';
  const selection = () => 'Letter ' + choices.letter + ' · Credits ' + choices.credits;
  function restoreChoices() {
    const pair = choices[sceneKey()];
    fields.placement.value = Object.keys(placements).find((key) => placements[key][0] === pair[0]);
    fields.motion.value = Object.keys(motions).find((key) => motions[key][0] === pair[1]);
  }
  function saveLink() {
    const url = new URL(location.href);
    const state = new URLSearchParams({ ...choices, scene: fields.scene.value });
    if (offline) url.hash = state.toString();
    else url.search = state.toString();
    history.replaceState(null, '', url);
  }
  let study;
  function showChoices() {
    const { scene, placement, motion } = fields;
    document.getElementById('placementNote').textContent = placements[placement.value][1];
    document.getElementById('motionNote').textContent = motions[motion.value][1];
    const visibleScene = { sealed: 'sealed letter', open: 'open letter', credits: 'credit plaque' }[scene.value];
    canvas.setAttribute('aria-label', 'Tendrils on the ' + visibleScene + '. ' +
      placements[placement.value][1] + ' ' + motions[motion.value][1]);
    summary.textContent = selection();
    copy.textContent = 'Copy choices';
    study?.show(scene.value, placement.value, motion.value);
  }

  let paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  restoreChoices();
  try {
    study = window.createTendrilStudy(canvas);
    study.setPaused(paused);
    pause.textContent = paused ? 'Play' : 'Pause';
    showChoices();
  } catch (error) {
    console.error(error);
    document.getElementById('previewError').hidden = false;
    for (const input of form.querySelectorAll('input, button')) input.disabled = true;
    return;
  }
  form.addEventListener('change', (event) => {
    if (event.target.name === 'scene') restoreChoices();
    else choices[sceneKey()] = placements[fields.placement.value][0] + motions[fields.motion.value][0];
    showChoices();
    saveLink();
  });
  pause.addEventListener('click', () => {
    paused = !paused;
    study.setPaused(paused);
    pause.textContent = paused ? 'Play' : 'Pause';
  });
  document.getElementById('replay').addEventListener('click', () => study.replay());
  copy.addEventListener('click', async () => {
    const value = selection();
    try {
      await navigator.clipboard.writeText(value);
      if (value !== selection()) return;
      summary.textContent = value;
      copy.textContent = 'Copied';
    } catch {
      if (value !== selection()) return;
      const field = document.createElement('textarea');
      field.value = value;
      field.readOnly = true;
      field.setAttribute('aria-label', 'Your choices');
      summary.replaceChildren(field);
      field.focus();
      field.select();
    }
  });
})();
