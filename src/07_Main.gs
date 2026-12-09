/**
 * 07_Main.gs — titik masuk web app dan perangkai berkas HTML modular.
 */
function doGet() {
  var t0 = Date.now(), out = HtmlService.createTemplateFromFile('Index').evaluate();
  // Lama perakitan halaman di server, dibaca browser untuk "Waktu muat" (Metodologi). Tanpa data pengguna.
  var html = out.getContent().replace('__KAI_RENDER_MS__', String(Date.now() - t0));
  // KAI-TEMA: lapisan desain dari Tema.html (TemaPasang.gs). Jangan dihapus saat memperbarui Code/Index.
  if (typeof temaInject_ === 'function') html = temaInject_(html);
  out.setContent(html);
  return out
    .setTitle('Gangguan Operasional · KAI')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

/** Dipakai di HTML: <?!= include('Css.Tokens'); ?> — dievaluasi sebagai template agar include bisa bertingkat. */
function include(name) {
  // Dipanggil template server; bila dipanggil browser, hanya nama parsial baku yang diterima (daftar pola tertutup).
  if (!/^(?:Index|(?:Css|Ui|Js|View|Part)\.[A-Za-z0-9]+)$/.test(String(name))) throw new Error('Parsial tidak dikenal.');
  return HtmlService.createTemplateFromFile(name).evaluate().getContent();
}
