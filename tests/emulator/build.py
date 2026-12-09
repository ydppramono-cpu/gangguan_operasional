import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../../tools'))
from html_include import expand
html = expand(os.path.join(HERE, '../../src'),'Index')
# Tema v4.2 disuntik seperti doGet → temaInject_ (src/36_TemaPasang.gs), agar emulator = tampilan produksi.
import re as _re
_tp = os.path.join(HERE, '../../src/Tema.html')
if os.path.exists(_tp) and os.environ.get('TANPA_TEMA') != '1':
    t = open(_tp, encoding='utf-8').read(); i = t.find('<!--KAI-TEMA-SPLIT-->'); lw = len('<!--KAI-TEMA-SPLIT-->')
    if i < 0: m = _re.search(r'<style[^>]*id=["\']kai-tema["\']', t, _re.I); i = m.start() if m else -1; lw = 0
    if i >= 0:
        mh = _re.search(r'<head[^>]*>', html, _re.I); h0 = mh.end() if mh else 0; h1 = html.lower().rfind('</head>'); h1 = h0 if h1 < h0 else h1
        html = html[:h0] + '\n' + t[:i] + html[h0:h1] + t[i + lw:] + html[h1:]
api = open(os.path.join(HERE, 'api.json')).read()
mock = """<script>
window.__API = %s;
(function(){
  var q = new URLSearchParams(location.search), par = {}; q.forEach(function(v,k){ par[k]=v; });
  function mk(sf, ff){ return new Proxy({}, { get: function(t,k){
    if (k==='withSuccessHandler') return function(f){ return mk(f, ff); };
    if (k==='withFailureHandler') return function(f){ return mk(sf, f); };
    if (k==='withUserObject') return function(){ return mk(sf, ff); };
    return function(){ var r = window.__API[k]; if (r && r.__byArg) r = r[arguments[0]]; window.__calls=(window.__calls||[]).concat([k]);
      setTimeout(function(){ if (r===undefined) { (ff||function(){})(new Error('mock: '+k+' tidak ada')); } else sf && sf(JSON.parse(JSON.stringify(r))); }, 20); };
  }}); }
  window.google = { script: { run: mk(null,null), url: { getLocation: function(cb){ setTimeout(function(){ cb({ parameter: par, parameters: {}, hash: '' }); }, 0); } },
    history: { push: function(){}, replace: function(){}, setChangeHandler: function(){} }, host: { close: function(){}, setHeight: function(){} } } };
})();
</script>""" % api
html = html.replace('<head>', '<head>' + mock, 1)
open(os.path.join(HERE, 'app.html'), 'w').write(html)
