/* ARCHGRID STUDIO — capability boot.
   Runs before first paint (external file, CSP-safe) to set the render tier so
   there is no flash of 3D chrome and no layout shift. Never blocks rendering. */
(function () {
  var html = document.documentElement;
  html.classList.remove('no-js');
  html.classList.add('js');

  var reduceMotion = false;
  try {
    reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) {}

  var stored = null;
  try {
    stored = window.localStorage.getItem('archgrid:reduce-effects');
  } catch (e) {}

  var reduced = stored === 'true' || (stored === null && reduceMotion);

  // WebGL2 probe on a throwaway canvas.
  var webgl2 = false;
  try {
    var probe = document.createElement('canvas');
    webgl2 = !!(window.WebGL2RenderingContext && probe.getContext('webgl2'));
    var gl = probe.getContext('webgl2');
    if (gl && gl.getExtension) gl.getExtension('WEBGL_lose_context');
  } catch (e) {}

  var saveData = false;
  try {
    var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    saveData = !!(conn && conn.saveData);
  } catch (e) {}

  var mem = typeof navigator.deviceMemory === 'number' ? navigator.deviceMemory : 8;
  var coarse = false;
  try {
    coarse = window.matchMedia('(pointer: coarse)').matches;
  } catch (e) {}

  var tier = 0;
  if (webgl2 && !saveData && mem >= 4) tier = 2;
  else if (mem >= 2) tier = 1;
  if (reduced) tier = 0;

  html.dataset.tier = String(tier);
  html.dataset.motion = reduced ? 'reduced' : 'full';
  html.dataset.reduceEffects = reduced ? 'true' : 'false';
  html.dataset.webgl = webgl2 ? '2' : 'none';
  html.dataset.pointer = coarse ? 'coarse' : 'fine';
  document.documentElement.style.setProperty('--vh', window.innerHeight * 0.01 + 'px');
})();
