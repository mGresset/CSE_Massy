/* Recherche locale dans le manuel, y compris depuis un fichier ouvert hors ligne. */
(function () {
  'use strict';
  var input = document.getElementById('guide-search'), result = document.getElementById('guide-result');
  var empty = document.getElementById('guide-empty'), links = document.querySelectorAll('.guide-menu nav a');
  function fold(text) { return text.toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  var chapters = Array.from(links, function (link) {
    var section = document.getElementById(link.hash.slice(1));
    return {link:link, section:section, text:fold(section.textContent)};
  });
  function search() {
    var words = fold(input.value.trim()).split(/\s+/).filter(Boolean), count = 0;
    chapters.forEach(function (c) {
      var show = words.every(function (word) { return c.text.includes(word); });
      c.link.hidden = c.section.hidden = !show;
      if (show) count++;
    });
    result.textContent = words.length ? count + ' chapitre' + (count > 1 ? 's' : '') + ' sur ' + chapters.length : '';
    empty.hidden = count > 0;
  }
  input.addEventListener('input', search);
  document.getElementById('guide-clear').addEventListener('click', function () { input.value = ''; search(); input.focus(); });
  window.addEventListener('hashchange', function () {
    var target = document.getElementById(location.hash.slice(1));
    if (target && target.closest('.guide-section[hidden]')) {
      input.value = '';
      search();
      target.scrollIntoView();
    }
  });
  var back = new URLSearchParams(location.search).has('demo') ? 'index.html?demo=1' : 'index.html';
  document.querySelector('.guide-top .brand').href = back;
  var returnLink = document.getElementById('guide-back');
  returnLink.href = back;
  if (document.referrer) {
    var previous = new URL(document.referrer), here = new URL('.', location.href);
    if (previous.origin === location.origin && [here.pathname,here.pathname+'index.html',here.pathname+'mel.html'].includes(previous.pathname))
      returnLink.addEventListener('click', function (e) { if (!e.ctrlKey && !e.metaKey && history.length > 1) { e.preventDefault(); history.back(); } });
  }
})();
