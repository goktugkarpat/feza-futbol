/* Feza Futbol — SES: önceden kaydedilmiş Türkçe anlatıcı (sesler/*.mp3, tr-TR-EmelNeural; gen_voice.py ile üretilir)
   + kodla üretilen (WebAudio) müzik, efektler ve tribün.
   ?sessiz ile hiçbir ses düğümü kurulmaz (AudioContext ve Audio hiç açılmaz).
   Düzeyler: anlatıcı en önde · efektler orta · müzik ve tribün arkada; anlatıcı konuşurken müzik/tribün kısılır.
   Anlatıcı: aynı anda tek cümle; önceliği yüksek olan (gol) konuşanı keser, düşük öncelikli söz susulur ya da atlanır;
   her olay türünün 2–6 çeşidi var, art arda aynısı gelmez. Övgü ara sıra.
   Dışa açık: SES.ac() (ilk dokunuşta ses kilidini açar), SES.rakipSec(ad), SES.tik(), SES.acik(bool?), SES.soyle(havuz),
   SES.muzik(kip, tema?), SES.efekt.<ad>(), SES.KAYITLAR (dinleme sayfası için). */
const SES = (() => {
  'use strict';
  const URLP = new URLSearchParams(location.search);
  const sessiz = URLP.has('sessiz');
  const TEMALAR = ['ayi', 'penguen', 'tavsan'];
  let tema = TEMALAR.indexOf(URLP.get('rakip')) >= 0 ? URLP.get('rakip') : 'ayi';

  /*SESLER*/
  const CUMLE = {
    giris_1: "Feza Futbol'a hoş geldin!",
    giris_2: 'Hoş geldin Feza! Hadi maç yapalım!',
    giris_3: "Feza Futbol'a hoş geldin! Rakibini seç!",
    tekrar_1: 'Bir maç daha yapalım mı?',
    tekrar_2: 'Haydi, yeni bir maç!',
    rakip_ayi_1: 'Ayıcıklar!',
    rakip_ayi_2: 'Pelüş ayıcıklar!',
    rakip_penguen_1: 'Penguenler!',
    rakip_penguen_2: 'Paytak penguenler!',
    rakip_tavsan_1: 'Tavşanlar!',
    rakip_tavsan_2: 'Zıp zıp tavşanlar!',
    tanitim_ayi_1: 'Bugün Ayıcıklarla oynuyoruz!',
    tanitim_ayi_2: 'Ayıcıklar sahaya çıktı!',
    tanitim_penguen_1: 'Bugün Penguenlerle oynuyoruz!',
    tanitim_penguen_2: 'Penguenler sahaya çıktı!',
    tanitim_tavsan_1: 'Bugün Tavşanlarla oynuyoruz!',
    tanitim_tavsan_2: 'Tavşanlar sahaya çıktı!',
    tanitim_ayi_3: 'Ayıcıklara karşı maç başladı, haydi Feza!',
    tanitim_ayi_4: 'Pelüş ayıcıklarla maç başlıyor!',
    tanitim_penguen_3: 'Penguenlere karşı maç başladı, haydi Feza!',
    tanitim_penguen_4: 'Paytak penguenlerle maç başlıyor!',
    tanitim_tavsan_3: 'Tavşanlara karşı maç başladı, haydi Feza!',
    tanitim_tavsan_4: 'Zıp zıp tavşanlarla maç başlıyor!',
    ogret_surukle_1: 'Parmağını sürükle, Feza koşsun!',
    ogret_surukle_2: 'Parmağını ekranda kaydır, Feza oraya koşsun!',
    ogret_sut_1: 'Kırmızı düğmeye bas, şut çek!',
    ogret_sut_2: 'Kaleye yaklaşınca kırmızı düğmeye bas!',
    ogret_pas_1: 'Mavi düğmeye bas, arkadaşına pas ver!',
    ogret_pas_2: 'Mavi düğme pas verir, hadi dene!',
    ogret_kap_1: 'Turuncu düğmeye bas, topu kap!',
    basla_1: 'Düdük çaldı, maç başladı!',
    basla_2: 'Maç başladı! Haydi Feza!',
    basla_3: 'Hadi bakalım, top oyunda!',
    ikinci_1: 'İkinci yarı başladı!',
    ikinci_2: 'Haydi, ikinci yarı!',
    ikinci_3: 'Top yine oyunda, haydi!',
    top_feza_1: 'Feza topu aldı!',
    top_feza_2: "Top Feza'da!",
    top_feza_3: 'Feza topla koşuyor!',
    top_feza_4: 'Haydi Feza, kaleye koş!',
    top_piril_1: 'Pırıl topu aldı!',
    top_piril_2: "Top Pırıl'da!",
    top_piril_3: 'Pırıl uçarak geldi!',
    top_bilbo_1: 'Bilbo topu yakaladı!',
    top_bilbo_2: "Top Bilbo'da!",
    top_bilbo_3: 'Bilbo topu kaptı, hav hav!',
    top_baba_1: 'Baba topu aldı!',
    top_baba_2: "Top Baba'da!",
    top_baba_3: 'Baba topla geliyor!',
    top_hala_1: 'Halası topu aldı!',
    top_hala_2: 'Top halada!',
    top_hala_3: "Feza'nın halası topla koşuyor!",
    pas_1: 'Güzel pas!',
    pas_2: 'Harika pas!',
    pas_3: 'Tam ayağına!',
    pas_4: 'Ne güzel paslaştınız!',
    pas_5: 'Pas geldi!',
    kapma_1: 'Topu kaptık!',
    kapma_2: 'Top yine bizde!',
    kapma_3: 'Kaptı!',
    kapma_4: 'Hop, top bizim!',
    sut_1: 'Şut!',
    sut_2: 'Ve şut!',
    sut_3: 'Kaleye vurdu!',
    sut_4: 'Güçlü bir şut!',
    kafa_1: 'Kafa vuruşu!',
    kafa_2: 'Pırıl kafayla vurdu!',
    kafa_3: 'Pırıl uçtu, kafa!',
    gol_feza_1: 'Goool! Feza attı!',
    gol_feza_2: 'Goool! Harika şut Feza!',
    gol_feza_3: 'Gol! Feza attı, çok güzel!',
    gol_feza_4: "Goool! Feza'dan müthiş gol!",
    gol_piril_1: 'Goool! Pırıl kafayla attı!',
    gol_piril_2: 'Pırıl uçtu, kafayla gol!',
    gol_piril_3: "Goool! Pırıl'dan kafa golü!",
    gol_baba_1: 'Goool! Baba attı!',
    gol_baba_2: "Gol! Baba'dan güzel şut!",
    gol_hala_1: 'Goool! Halası attı!',
    gol_hala_2: 'Gol! Haladan güzel şut!',
    gol_bilbo_1: 'Goool! Bilbo bile gol attı!',
    gol_bilbo_2: 'Gol! Bilbo koştu, attı!',
    gol_biz_1: 'Goool!',
    gol_biz_2: 'Gol oldu! Çok güzel!',
    gol_yildiz_1: 'Yıldız Şutu! Goool!',
    gol_yildiz_2: 'Vay! Yıldız Şutu ile gol!',
    gol_yildiz_3: 'Goool! Yıldızlı müthiş şut!',
    gol_yildiz_4: 'Vay vay vay! Yıldız Şutu, gol!',
    gol_yildiz_5: 'İnanılmaz! Yıldız gibi bir gol!',
    gol_yildiz_6: 'Goool! Yıldızlar parladı, top ağlarda!',
    gol_ayi_1: 'Ayıcıklar da attı, hadi Feza!',
    gol_ayi_2: 'Ayıcıklar gol attı. Hadi bakalım Feza!',
    gol_ayi_3: 'Ayıcıklar da attı! Sorun yok, haydi!',
    gol_penguen_1: 'Penguenler de attı, hadi Feza!',
    gol_penguen_2: 'Penguenler gol attı. Hadi bakalım Feza!',
    gol_penguen_3: 'Penguenler de attı! Sorun yok, haydi!',
    gol_tavsan_1: 'Tavşanlar da attı, hadi Feza!',
    gol_tavsan_2: 'Tavşanlar gol attı. Hadi bakalım Feza!',
    gol_tavsan_3: 'Tavşanlar da attı! Sorun yok, haydi!',
    kurtaris_1: 'Bilbo kurtardı!',
    kurtaris_2: 'Hav hav! Bilbo kurtardı!',
    kurtaris_3: 'Süper kurtarış Bilbo!',
    kurtaris_4: 'Bilbo topu tuttu!',
    kurtaris_5: 'Bilbo uçtu, topu kaptı!',
    kurtaris_6: 'Hav hav! Kaleyi Bilbo koruyor!',
    kurtarisR_1: 'Kaleci tuttu, bir daha dene!',
    kurtarisR_2: 'Çok az kaldı!',
    kurtarisR_3: 'Kaleci yakaladı!',
    direk_1: 'Direkten döndü!',
    direk_2: 'Top direğe çarptı!',
    direk_3: 'Vay, direğe çarptı!',
    yildiz_hazir_1: 'Yıldız Şutu hazır, şut düğmesine bas!',
    yildiz_hazir_2: 'Yıldız doldu! Şut düğmesine bas!',
    yildiz_hazir_3: 'Yıldız Şutu zamanı! Şut düğmesine bas!',
    yildiz_sut_1: 'Yıldız Şutu!',
    yildiz_sut_2: 'İşte Yıldız Şutu!',
    yildiz_sut_3: 'Vay, yıldız gibi şut!',
    devre_1: 'Devre arası! Biraz dinlenelim.',
    devre_2: 'İlk yarı bitti, su içme zamanı!',
    devre_3: 'Devre arası! Çok güzel oynuyorsun.',
    devre_4: 'Devre arası! İkinci yarıda da böyle devam!',
    devre_5: 'Biraz su iç, sonra yine oynayalım!',
    izle_1: 'Bir daha izleyelim!',
    izle_2: 'Bu golü bir daha izleyelim!',
    izle_3: 'Bakalım nasıl oldu?',
    altin_1: 'Altın Gol! İlk golü atan kazanır!',
    altin_2: 'Altın Gol zamanı! İlk gol kazanır!',
    kupa_1: 'Kupayı kazandık!',
    kupa_2: 'Maç bitti! Kupa bizim!',
    kupa_3: "Şampiyon Feza'nın Yıldızları!",
    tesekkur_1: 'Harika maçtı Feza!',
    tesekkur_2: 'Teşekkürler Feza, çok güzel oynadın!',
    tesekkur_3: 'Ne güzel maçtı! Bravo takım!',
    ovgu_1: 'Aferin Feza!',
    ovgu_2: 'Çok güzel oynuyorsun!',
    ovgu_3: 'Süpersin!',
    ovgu_4: 'Bravo Feza!',
    ovgu_5: 'Ne güzel koştun!',
    ovgu_6: 'Harikasın!',
    surpriz_ordek_1: 'Bak bak, sahada bir ördek!',
    surpriz_ordek_2: 'Vay, ördek de maça geldi!',
    surpriz_kelebek_1: 'Bak bak, bir kelebek!',
    surpriz_kelebek_2: 'Kelebek de oynamak istiyor!',
    surpriz_1: 'Bak bak, sahaya kim geldi?',
    ucarak_1: 'Uçarak kurtardı!',
    ucarak_2: 'Müthiş kurtarış!',
    ucarak_bilbo_1: 'Bilbo uçarak kurtardı!',
    ucarak_bilbo_2: 'Vay! Bilbo uçtu, topu çeldi!',
    ucarakR_1: 'Kaleci uçtu! Bir daha dene!',
    ucarakR_2: 'Ne kurtarış! Haydi, tekrar dene!',
    gol_kafa_1: 'Goool! Kafa golü!',
    gol_kafa_2: 'Kafayla gol! Harika!',
    gol_kafa_3: 'Goool! Kafayla vurdu, gol oldu!',
    gol_ucankafa_1: 'Uçan kafa! İnanılmaz!',
    gol_ucankafa_2: 'Goool! Uçarak kafayla attı!',
    gol_ucankafa_3: 'Vay! Uçan kafa golü!',
    ucankafa_1: 'Uçan kafa!',
    ucankafa_2: 'Vay, uçarak kafa vurdu!',
    kafa_4: 'Kafayla vurdu!',
    orta_1: 'Harika orta!',
    orta_2: 'Güzel orta!',
    orta_3: 'Orta geldi, haydi kafa!'
  };
  /*SESLER-SON*/

  // havuzlar: "gol_feza_2" → "gol_feza"
  const HAVUZ = {};
  for (const k in CUMLE) { const h = k.replace(/_\d+$/, ''); (HAVUZ[h] = HAVUZ[h] || []).push(k); }
  const ONCELIK = { gol: 5, kupa: 4, altin: 4, devre: 3, basla: 3, ikinci: 3, yildiz_hazir: 3, giris: 3, tekrar: 3, rakip: 3, tanitim: 3,
    kurtaris: 2, kurtarisR: 2, ucarak: 2, ucarakR: 2, ucankafa: 1, orta: 1, direk: 2, yildiz_sut: 2, surpriz: 2, sut: 1, kafa: 1, pas: 1, kapma: 1, top: 0, ovgu: 0 };
  const oncelik = h => { const b = h.split('_')[0]; return ONCELIK[h] !== undefined ? ONCELIK[h] : (ONCELIK[b] !== undefined ? ONCELIK[b] : 1); };

  const BIZ = { feza: 1, piril: 1, bilbo: 1, baba: 1, hala: 1 };
  const bizden = kim => !!BIZ[kim];

  // ---------------------------------------------------------------- sessiz: boş kabuk
  const bos = () => {};
  // test: ?sessiz&seskayit → hiç ses çalmadan, hangi sözün/efektin/müziğin ne zaman çalacağını SES.gunluk()'e yazar
  const kuru = sessiz && URLP.has('seskayit');
  const GUNLUK = [];
  const yaz = (tur, ad) => { if (kuru && GUNLUK.length < 3000) GUNLUK.push([+(performance.now() / 1000).toFixed(2), tur, ad]); };
  if (sessiz && !kuru) {
    const ef = new Proxy({}, { get: () => bos });
    return { sessiz: true, acikMi: () => false, ogret: bos, tekrar: bos, ac: bos, kilitAc: bos, ayarla: bos, sesAyarla: bos, kapat: bos, rakipSec: bos, tik: bos, acik: () => false, soyle: bos, muzik: bos,
      efekt: ef, KAYITLAR: CUMLE, HAVUZ, bilgi: () => ({ sessiz: true }) };
  }

  // ---------------------------------------------------------------- ses grafiği
  let ac = null, G = null, acikMi = true;
  function kur(c) {
    const g = { ctx: c };
    const kaz = (v, hedef) => { const n = c.createGain(); n.gain.value = v; if (hedef) n.connect(hedef); return n; };
    // ana çıkış: sıkıştırıcı + yumuşak sınırlayıcı
    const sinir = c.createWaveShaper(), egri = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); egri[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35)); }
    sinir.curve = egri; sinir.connect(c.destination);
    const komp = c.createDynamicsCompressor();
    komp.threshold.value = -18; komp.knee.value = 10; komp.ratio.value = 4; komp.attack.value = 0.005; komp.release.value = 0.2;
    komp.connect(sinir);
    g.ana = kaz(0.75, komp);
    g.muzikKis = kaz(1, g.ana); g.efektKis = kaz(1, g.ana); g.tribunKis = kaz(1, g.ana);
    const sicak = c.createBiquadFilter(), yumusak = c.createBiquadFilter();
    sicak.type = 'lowshelf'; sicak.frequency.value = 220; sicak.gain.value = 2;
    yumusak.type = 'highshelf'; yumusak.frequency.value = 5000; yumusak.gain.value = -3.5;   // biraz daha parlak (neşeli), ama tiz batmasın
    sicak.connect(yumusak); yumusak.connect(g.muzikKis);
    g.yavasSuz = c.createBiquadFilter(); g.yavasSuz.type = 'lowpass'; g.yavasSuz.frequency.value = 18000; g.yavasSuz.connect(sicak);   // gol tekrarında boğuklaşır
    g.muzik = kaz(0, g.yavasSuz);                  // kip düzeyi (muzikMod ayarlar)
    g.efekt = kaz(0.62, g.efektKis);
    g.bando = kaz(1, g.efekt);                     // gol bandosu: konuşma sırasında ayrıca kısılır
    g.tribun = kaz(0.5, g.tribunKis);
    // hafif yankı
    g.yanki = kaz(0.25); const gec = c.createDelay(0.5), geri = kaz(0.25), yum = c.createBiquadFilter();
    gec.delayTime.value = 0.19; yum.type = 'lowpass'; yum.frequency.value = 2800;
    g.yanki.connect(gec); gec.connect(yum); yum.connect(geri); geri.connect(gec); yum.connect(g.ana);
    g.parlak = kaz(1, g.efekt); g.parlak.connect(g.yanki);   // ışıltılı efektler yankılı
    // gürültü tamponu (2 sn)
    const n = c.sampleRate * 2, tampon = c.createBuffer(1, n, c.sampleRate), v = tampon.getChannelData(0); let s = 12345;
    for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; v[i] = s / 0x3fffffff - 1; }
    g.gurultu = tampon;
    // tribün uğultusu: sürekli, alçak, yavaş dalgalanan kalabalık
    const kay = c.createBufferSource(), b1 = c.createBiquadFilter(), b2 = c.createBiquadFilter(), uk = kaz(0, g.tribun);
    kay.buffer = tampon; kay.loop = true;
    b1.type = 'bandpass'; b1.frequency.value = 520; b1.Q.value = 0.7;
    b2.type = 'lowpass'; b2.frequency.value = 1300;
    kay.connect(b1); b1.connect(b2); b2.connect(uk); kay.start();
    const lfo = c.createOscillator(), lk = kaz(0.012, uk.gain); lfo.frequency.value = 0.23; lfo.connect(lk); lfo.start();
    g.ugultu = uk;
    return g;
  }
  // tek nota. o: tip, guc, at, tut (>0 süre boyunca tutulur), f2+kay (perde kayması), vib (titreşim Hz), vibD
  function ton(g, hedef, t, f, sure, o) {
    const c = g.ctx, os = c.createOscillator(), k = c.createGain(), at = o.at || 0.008;
    os.type = o.tip || 'sine'; os.frequency.setValueAtTime(f, t);
    if (o.f2) os.frequency.exponentialRampToValueAtTime(o.f2, t + (o.kay || sure));
    let lfo = null;
    if (o.vib) { lfo = c.createOscillator(); const lk = c.createGain(); lfo.frequency.value = o.vib; lk.gain.setValueAtTime(o.vibD || f * 0.02, t); if (o.vibSon !== undefined) lk.gain.linearRampToValueAtTime(o.vibSon, t + sure); lfo.connect(lk); lk.connect(os.frequency); lfo.start(t); }
    k.gain.setValueAtTime(0, t); k.gain.linearRampToValueAtTime(o.guc, t + at);
    let son;
    if (o.tut) { k.gain.setTargetAtTime(o.guc * o.tut, t + at, 0.05); k.gain.setTargetAtTime(0, Math.max(t + at, t + sure), 0.04); son = Math.max(t + at, t + sure) + 0.3; }
    else { k.gain.setTargetAtTime(0, t + at, sure / 4); son = t + at + sure * 1.7 + 0.06; }
    let son2 = os;
    if (o.suz) { const sz = c.createBiquadFilter(); sz.type = 'lowpass'; sz.frequency.value = o.suz; os.connect(sz); sz.connect(k); son2 = sz; } else os.connect(k);
    k.connect(hedef); os.start(t); os.stop(son); if (lfo) lfo.stop(son);
    os.onended = () => { os.disconnect(); k.disconnect(); if (son2 !== os) son2.disconnect(); };
    return os;
  }
  // süzülmüş gürültü. o: tip, f, f2, q, guc, at, tut
  function his(g, hedef, t, sure, o) {
    const c = g.ctx, kay = c.createBufferSource(), suz = c.createBiquadFilter(), k = c.createGain(), at = o.at || 0.004;
    kay.buffer = g.gurultu; kay.loop = true;
    suz.type = o.tip || 'highpass'; suz.frequency.setValueAtTime(o.f, t); if (o.f2) suz.frequency.exponentialRampToValueAtTime(o.f2, t + sure); suz.Q.value = o.q || 0.7;
    k.gain.setValueAtTime(0, t); k.gain.linearRampToValueAtTime(o.guc, t + at);
    let son;
    if (o.tut) { k.gain.setValueAtTime(o.guc, t + Math.max(at, sure * o.tut)); k.gain.linearRampToValueAtTime(0, t + sure); son = t + sure + 0.05; }
    else { k.gain.setTargetAtTime(0, t + at, sure / 4); son = t + at + sure * 1.6 + 0.05; }
    kay.connect(suz); suz.connect(k); k.connect(hedef); kay.start(t, Math.random() * 1.5); kay.stop(son);
    kay.onended = () => { kay.disconnect(); suz.disconnect(); k.disconnect(); };
  }
  // ünlü sesi (çocuk/hayvan sesi): testere dalga + biçimlendirici süzgeçler. fm: [[frekans, q, kazanç], ...]
  function unlu(g, hedef, t, f0, f1, sure, fm, guc, o) {
    o = o || {};
    const c = g.ctx, os = c.createOscillator(), k = c.createGain(), topla = c.createGain(), suzler = [];
    os.type = 'sawtooth'; os.frequency.setValueAtTime(f0, t); os.frequency.exponentialRampToValueAtTime(f1, t + sure * (o.kay || 0.9));
    let lfo = null;
    if (o.vib) { lfo = c.createOscillator(); const lk = c.createGain(); lfo.frequency.value = o.vib; lk.gain.value = f0 * 0.03; lfo.connect(lk); lk.connect(os.frequency); lfo.start(t); }
    for (const [f, q, kz] of fm) { const b = c.createBiquadFilter(), bk = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; bk.gain.value = kz; os.connect(b); b.connect(bk); bk.connect(topla); suzler.push(b, bk); }
    topla.connect(k);
    if (o.pan !== undefined && c.createStereoPanner) { const pn = c.createStereoPanner(); pn.pan.value = o.pan; k.connect(pn); pn.connect(hedef); suzler.push(pn); }
    else k.connect(hedef);
    const at = o.at || 0.03;
    k.gain.setValueAtTime(0, t); k.gain.linearRampToValueAtTime(guc, t + at); k.gain.setValueAtTime(guc, t + Math.max(at, sure * 0.6)); k.gain.linearRampToValueAtTime(0, t + sure);
    os.start(t); os.stop(t + sure + 0.05); if (lfo) lfo.stop(t + sure + 0.05);
    os.onended = () => { os.disconnect(); topla.disconnect(); k.disconnect(); suzler.forEach(x => x.disconnect()); };
  }
  const mf = m => 440 * Math.pow(2, (m - 69) / 12);
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---------------------------------------------------------------- efektler
  const UNLU_A = [[850, 5, 1], [1300, 6, 0.6], [2800, 8, 0.25]];   // "yaaay"
  const UNLU_O = [[480, 5, 1], [820, 6, 0.55], [2600, 8, 0.15]];   // "ooo"
  const E = {
    duduk(g, t, tur) {                                        // hakem düdüğü: titreşimli tiz ıslık
      const dizi = tur === 'devre' ? [[0, 0.28], [0.38, 0.5]] : tur === 'bitis' ? [[0, 0.22], [0.3, 0.22], [0.6, 0.85]] : tur === 'kisa' ? [[0, 0.3]] : [[0, 0.65]];
      for (const [d, s] of dizi) {
        ton(g, g.efekt, t + d, 2600, s, { guc: 0.16, at: 0.02, tut: 0.85, vib: 30, vibD: 130 });       // biraz daha pes ve yumuşak (çocuk kulağı)
        ton(g, g.efekt, t + d, 5200, s, { guc: 0.012, at: 0.02, tut: 0.8, vib: 30, vibD: 260 });
        his(g, g.efekt, t + d, s, { tip: 'bandpass', f: 2600, q: 4, guc: 0.04, tut: 0.85 });
      }
    },
    pas(g, t, guc) {                                          // yumuşak, yuvarlak "tup" (her seferinde perdesi biraz farklı)
      const k = 0.55 + 0.45 * Math.min(1, guc || 0.5), p = rnd(0.94, 1.07);
      ton(g, g.efekt, t, 245 * p, 0.08, { f2: 125 * p, kay: 0.06, guc: 0.4 * k, at: 0.003 });
      his(g, g.efekt, t, 0.025, { tip: 'bandpass', f: 1500 * p, q: 1.4, guc: 0.12 * k, at: 0.001 });
      his(g, g.efekt, t + 0.02, 0.16, { tip: 'bandpass', f: 1100, f2: 600, q: 1.2, guc: 0.035 * k, at: 0.03 });   // topun uçuşu: çok hafif "fff"
    },
    sut(g, t, guc) {                                          // güçlü, tok "PAT" + derin gümleme + uçan topun "fiuuu"su (güce göre)
      const gg = Math.min(1, guc === undefined ? 0.7 : guc), k = 0.5 + 0.5 * gg, p = rnd(0.95, 1.05);
      his(g, g.efekt, t, 0.014, { tip: 'bandpass', f: 2600 * p, q: 1.1, guc: 0.3 * k, at: 0.0008 });     // deri "çat"
      ton(g, g.efekt, t, 175 * p, 0.13, { f2: 55, kay: 0.1, guc: 0.72 * k, at: 0.002 });                   // gövde
      ton(g, g.efekt, t, 68, 0.2, { f2: 42, kay: 0.18, guc: 0.32 * k, at: 0.004 });                        // derin gümleme
      his(g, g.efekt, t, 0.05, { tip: 'lowpass', f: 3000, q: 0.8, guc: 0.3 * k, at: 0.001 });
      his(g, g.efekt, t + 0.03, 0.3 + 0.25 * gg, { tip: 'bandpass', f: 1300 + 500 * gg, f2: 380, q: 2.2, guc: (0.06 + 0.09 * gg) * k, at: 0.05 });   // fiuuu
    },
    al(g, t, n) {                                             // pas arkadaşa ulaştı: yumuşak "tup" + küçük neşeli "dıng-dıng";
      ton(g, g.efekt, t, 190, 0.05, { f2: 120, kay: 0.04, guc: 0.16, at: 0.003 });   // art arda paslarda (n) her seferinde bir basamak yükselir
      const u = [0, 2, 4, 5, 7][Math.min(4, Math.max(0, (n | 0) - 1))];
      ton(g, g.parlak, t + 0.02, mf(88 + u), 0.16, { guc: 0.05, at: 0.002 });
      ton(g, g.parlak, t + 0.085, mf(93 + u), 0.24, { guc: 0.055, at: 0.002 });
    },
    heyecan(g, t) {                                           // şut kaleye giderken tribün "oooooh" diye yükselir (kısa)
      his(g, g.tribun, t, 1.3, { tip: 'bandpass', f: 520, f2: 950, q: 0.7, guc: 0.2, at: 0.45, tut: 0.55 });
      for (let i = 0; i < 5; i++) { const f = rnd(260, 400); unlu(g, g.tribun, t + rnd(0, 0.12), f, f * rnd(1.25, 1.4), rnd(0.9, 1.2), UNLU_O, 0.035, { at: 0.35, kay: 1, vib: rnd(4, 6), pan: rnd(-0.7, 0.7) }); }
    },
    yey(g, t) {                                               // top kapınca birkaç çocuk "yey!" (küçük, kısa)
      for (let i = 0; i < 3; i++) { const f = rnd(380, 520); unlu(g, g.tribun, t + i * 0.06, f, f * 1.3, 0.32, UNLU_A, 0.13, { at: 0.03, vib: 7, pan: rnd(-0.6, 0.6) }); }
    },
    kafa(g, t) {                                              // hafif "bop" (perdesi her seferinde biraz farklı)
      const p = rnd(0.93, 1.08);
      ton(g, g.efekt, t, 360 * p, 0.08, { f2: 190 * p, kay: 0.06, guc: 0.4, at: 0.002 });
      his(g, g.efekt, t, 0.025, { tip: 'bandpass', f: 2200 * p, q: 1.2, guc: 0.1, at: 0.001 });
    },
    yildiz(g, t) { E.toplan(g, t); E.yildizVur(g, t + 0.3); },   // dinleme sayfası için: toplanma + vuruş
    toplan(g, t) {                                            // Yıldız Şutu "toplanma" (0,3 sn): ışıltılar içeri çekilir, ses yükselip tam vuruşta doruğa varır
      ton(g, g.parlak, t, 420, 0.3, { f2: 1900, kay: 0.3, guc: 0.11, tut: 0.9, at: 0.25, tip: 'triangle' });
      his(g, g.efekt, t, 0.3, { tip: 'bandpass', f: 500, f2: 3400, q: 1.6, guc: 0.15, tut: 0.95, at: 0.27 });
      [100, 96, 91, 88, 84].forEach((m, i) => ton(g, g.parlak, t + 0.05 * i, mf(m), 0.12, { guc: 0.045, at: 0.002 }));
    },
    yildizVur(g, t) {                                         // parlak "pat" + ışıltılı kuyruk
      E.sut(g, t, 1);
      ton(g, g.efekt, t, 90, 0.3, { f2: 40, kay: 0.25, guc: 0.35, at: 0.003 });
      his(g, g.efekt, t + 0.03, 0.7, { tip: 'highpass', f: 5000, f2: 2500, q: 0.7, guc: 0.06 });
      [96, 100, 103, 108].forEach((m, i) => ton(g, g.parlak, t + 0.08 + 0.07 * i, mf(m), 0.4, { guc: 0.05, at: 0.003 }));
    },
    tap(g, t) {                                               // kalecinin topu elle yakalaması: tok, kısa "tap"
      const p = rnd(0.94, 1.06);
      ton(g, g.efekt, t, 230 * p, 0.07, { f2: 120 * p, kay: 0.05, guc: 0.4, at: 0.001 });
      his(g, g.efekt, t, 0.05, { tip: 'bandpass', f: 1300 * p, q: 1.8, guc: 0.3, at: 0.001 });
      his(g, g.efekt, t + 0.005, 0.03, { tip: 'highpass', f: 4000, guc: 0.06, at: 0.001 });
    },
    vuuss(g, t) {                                             // uçarak atlayış / uçan kafa: kısa, yumuşak hava "vuuşş"
      his(g, g.efekt, t, 0.34, { tip: 'bandpass', f: 700, f2: 2100, q: 1.6, guc: 0.22, at: 0.12, tut: 0.5 });
      his(g, g.efekt, t + 0.05, 0.26, { tip: 'bandpass', f: 1600, f2: 520, q: 1.3, guc: 0.1, at: 0.08 });
    },
    yereDus(g, t) {                                           // yere iniş: yumuşak, tok "pof" (sert değil)
      ton(g, g.efekt, t, 120, 0.12, { f2: 62, kay: 0.1, guc: 0.32, at: 0.004 });
      his(g, g.efekt, t, 0.12, { tip: 'lowpass', f: 700, f2: 300, q: 0.7, guc: 0.16, at: 0.003 });
      his(g, g.efekt, t + 0.03, 0.22, { tip: 'bandpass', f: 1800, q: 0.9, guc: 0.025, at: 0.02 });   // çim hışırtısı
    },
    eldiven(g, t) {                                           // eldivenle topa değme: parlak, kısa "şap" (tap'tan daha net)
      his(g, g.efekt, t, 0.035, { tip: 'bandpass', f: 2200, q: 1.5, guc: 0.45, at: 0.0008 });
      ton(g, g.efekt, t, 300, 0.06, { f2: 150, kay: 0.05, guc: 0.4, at: 0.001 });
      his(g, g.efekt, t + 0.004, 0.06, { tip: 'bandpass', f: 900, q: 1.2, guc: 0.12, at: 0.001 });
    },
    oooh(g, t) {                                              // uçarak kurtarışta tribün "ooooh!" (heyecan'dan kısa ve inen)
      his(g, g.tribun, t, 1.1, { tip: 'bandpass', f: 900, f2: 520, q: 0.7, guc: 0.18, at: 0.12, tut: 0.45 });
      for (let i = 0; i < 6; i++) { const f = rnd(300, 440); unlu(g, g.tribun, t + rnd(0, 0.08), f * 1.25, f * 0.92, rnd(0.8, 1.05), UNLU_O, 0.04, { at: 0.1, kay: 0.9, vib: rnd(4, 6), pan: rnd(-0.7, 0.7) }); }
    },
    ucarakKurtar(g, t) { E.vuuss(g, t); E.eldiven(g, t + 0.2); E.yereDus(g, t + 0.42); E.oooh(g, t + 0.25); },   // dinleme sayfası için hepsi bir arada
    ucanKafa(g, t) { E.vuuss(g, t); E.kafa(g, t + 0.18); E.yereDus(g, t + 0.45); },
    dalga(g, t) {                                             // tribün dalgası: soldan sağa yuvarlanan "yaaay", çocuk ve hayvan sesleri
      for (let i = 0; i < 10; i++) {
        const d = i * 0.17, f = rnd(320, 520), pan = -0.9 + 1.8 * i / 9;
        unlu(g, g.tribun, t + d, f, f * rnd(1.2, 1.4), rnd(0.55, 0.8), UNLU_A, 0.09, { at: 0.07, vib: rnd(5, 8), pan });
        if (i % 3 === 1) unlu(g, g.tribun, t + d + 0.05, f * 0.8, f * 1.1, 0.5, UNLU_A, 0.035, { at: 0.05, vib: 7, pan });
      }
      his(g, g.tribun, t, 2.2, { tip: 'bandpass', f: 650, f2: 1150, q: 0.6, guc: 0.3, at: 0.3, tut: 0.55 });
      for (let i = 0; i < 14; i++) his(g, g.tribun, t + 0.3 + rnd(0, 1.8), 0.045, { tip: 'bandpass', f: rnd(1200, 2200), q: 1.2, guc: 0.16, at: 0.001 });
      unlu(g, g.tribun, t + 0.6, 520, 430, 0.13, [[1000, 4, 1], [2300, 6, 0.4]], 0.05, { at: 0.01, pan: -0.4 });   // "vak"
      unlu(g, g.tribun, t + 1.1, 380, 360, 0.45, UNLU_A, 0.035, { vib: 9, at: 0.03, pan: 0.5 });                    // "mee"
    },
    yavas(g, t) {                                             // gol tekrarı girişi: aşağı süzülen ağır çekim "vuuumm"
      ton(g, g.parlak, t, 900, 0.9, { f2: 180, kay: 0.85, guc: 0.1, tut: 0.7, at: 0.05, tip: 'triangle' });
      his(g, g.efekt, t, 0.9, { tip: 'bandpass', f: 2400, f2: 300, q: 1.4, guc: 0.12, tut: 0.7, at: 0.1 });
      ton(g, g.efekt, t + 0.1, 70, 1.0, { f2: 45, kay: 0.9, guc: 0.25, tut: 0.6, at: 0.15 });
    },
    ag(g, t, guc) {                                           // file "fşşş"
      const k = 0.5 + 0.5 * Math.min(1, guc === undefined ? 0.8 : guc);
      his(g, g.efekt, t, 0.65, { tip: 'bandpass', f: 2000, f2: 900, q: 0.7, guc: 0.32 * k, at: 0.03 });   // yumuşak "fşşş" (cızırtısız)
      his(g, g.efekt, t, 0.4, { tip: 'bandpass', f: 4200, q: 0.8, guc: 0.03 * k, at: 0.02 });
    },
    direk(g, t) {                                             // komik "boing" + metal çınlaması
      [1250, 1870, 2630].forEach((f, i) => ton(g, g.efekt, t, f, 0.5, { guc: 0.07 / (i + 1), at: 0.001 }));
      ton(g, g.efekt, t + 0.02, 150, 0.9, { tip: 'triangle', f2: 260, kay: 0.8, guc: 0.32, tut: 0.7, at: 0.004, vib: 11, vibD: 45, vibSon: 0 });
      ton(g, g.efekt, t + 0.02, 300, 0.9, { f2: 520, kay: 0.8, guc: 0.08, tut: 0.6, at: 0.004, vib: 11, vibD: 90, vibSon: 0 });
    },
    sekme(g, t, guc) {
      const k = Math.min(1, Math.max(0.15, guc || 0.4)), p = rnd(0.9, 1.1);
      ton(g, g.efekt, t, 150 * p, 0.06, { f2: 85 * p, kay: 0.05, guc: 0.3 * k, at: 0.002 });
    },
    kapma(g, t) {                                             // "vuup": yukarı kayan yumuşak ses + küçük "pop"
      ton(g, g.efekt, t, 260, 0.16, { f2: 880, kay: 0.14, guc: 0.2, tut: 0.6, at: 0.03, tip: 'triangle' });
      ton(g, g.efekt, t, 520, 0.16, { f2: 1760, kay: 0.14, guc: 0.04, tut: 0.5, at: 0.03 });
      his(g, g.efekt, t, 0.14, { tip: 'bandpass', f: 700, f2: 2200, q: 1.5, guc: 0.07, at: 0.04 });
      ton(g, g.efekt, t + 0.15, 1150, 0.05, { guc: 0.08, at: 0.002 });
    },
    havla(g, t) {                                             // Bilbo: sevimli kısa "hav hav"
      for (const d of [0, 0.2]) {
        unlu(g, g.efekt, t + d, 620, 380, 0.12, [[950, 4, 1], [1900, 6, 0.5], [3000, 8, 0.2]], 0.34, { at: 0.008, kay: 1 });
        his(g, g.efekt, t + d, 0.05, { tip: 'bandpass', f: 1500, q: 1.5, guc: 0.06, at: 0.003 });
      }
    },
    piril(g, t) {                                             // bebek ejderha: "pırrıp" cıvıltısı
      ton(g, g.parlak, t, 820, 0.14, { f2: 1700, kay: 0.12, guc: 0.18, at: 0.01, tip: 'triangle' });
      ton(g, g.parlak, t + 0.15, 1500, 0.22, { f2: 1250, kay: 0.2, guc: 0.1, at: 0.01, tip: 'triangle', vib: 26, vibD: 90, tut: 0.7 });
      unlu(g, g.efekt, t + 0.02, 300, 340, 0.22, [[700, 3, 0.6], [1500, 5, 0.3]], 0.05, { vib: 30 });
    },
    fanfar(g, t, buyuk) {                                     // gol: kısa bando sesi
      const bando = (an, m, sure, guc) => {                  // ayrı kanal: anlatıcı "Goool!" derken bando daha çok kısılır (söz net duyulsun)
        ton(g, g.bando, an, mf(m), sure, { tip: 'sawtooth', guc: guc * 0.5, at: 0.02, tut: 0.8, suz: 2200 });
        ton(g, g.bando, an, mf(m) * 1.003, sure, { tip: 'square', guc: guc * 0.18, at: 0.025, tut: 0.8, suz: 1600 });
      };
      ton(g, g.parlak, Math.max(0, t - 0.12), 520, 0.3, { tip: 'triangle', f2: 1560, kay: 0.26, guc: 0.07, tut: 0.8, at: 0.03, vib: 7, vibD: 18 });   // neşeli "fiyuup" düdüğü
      const n = [[0, 67, 0.11], [0.12, 72, 0.11], [0.24, 76, 0.11], [0.36, 79, 0.09], [0.48, 76, 0.07], [0.56, 79, 0.2]];   // ta-ta-ta-ta-ti-TAA
      n.forEach(([d, m, s]) => bando(t + d, m, s, 0.16));
      const son = t + 0.8, sure = buyuk ? 1.4 : 1.0;
      [72, 76, 79, 84].forEach(m => bando(son, m, sure, 0.11));
      ton(g, g.efekt, son, mf(48), sure, { tip: 'triangle', guc: 0.17, tut: 0.7, at: 0.02 });
      ton(g, g.efekt, son - 0.12, mf(43), 0.12, { tip: 'triangle', guc: 0.14, at: 0.01 });                                         // bas "pom-POM"
      for (let i = 0; i < 6; i++) his(g, g.efekt, t + 0.05 * i, 0.05, { tip: 'bandpass', f: 1800, q: 0.8, guc: 0.05 + 0.01 * i });   // trampet tirleşi
      his(g, g.efekt, son, 1.2, { tip: 'bandpass', f: 6500, q: 0.7, guc: 0.05 });                                                    // zil (yumuşak, cızırtısız)
      [96, 100, 103, 108, 112].slice(0, buyuk ? 5 : 3).forEach((m, i) => ton(g, g.parlak, son + 0.1 + 0.08 * i, mf(m), 0.4, { guc: buyuk ? 0.04 : 0.03, at: 0.003 }));   // çan ışıltısı
    },
    cosku(g, t, guc) {                                        // tribün coskusu: çocuk "yaaay" sesleri + kalabalık
      guc = guc || 1;
      his(g, g.tribun, t, 2.4, { tip: 'bandpass', f: 700, f2: 1100, q: 0.6, guc: 0.22 * guc, at: 0.25, tut: 0.45 });
      for (let i = 0; i < 9; i++) {
        const f = rnd(300, 540), d = rnd(0, 0.5), s = rnd(0.7, 1.3);
        unlu(g, g.tribun, t + d, f, f * rnd(1.15, 1.35), s, UNLU_A, 0.05 * guc, { at: 0.08, vib: rnd(5, 8) });
      }
      for (let i = 0; i < 14; i++) his(g, g.tribun, t + 0.4 + rnd(0, 1.8), 0.03, { tip: 'bandpass', f: rnd(1200, 2200), q: 1.2, guc: 0.08 * guc, at: 0.001 });   // alkış
      // hayvan seyirciler: bir "vak", bir "mee"
      unlu(g, g.tribun, t + 0.5, 520, 430, 0.13, [[1000, 4, 1], [2300, 6, 0.4]], 0.05, { at: 0.01 });
      unlu(g, g.tribun, t + 0.75, 380, 360, 0.45, UNLU_A, 0.035, { vib: 9, at: 0.03 });
    },
    ooo(g, t) {                                               // direkte tribün "ooo"
      for (let i = 0; i < 7; i++) { const f = rnd(230, 360); unlu(g, g.tribun, t + rnd(0, 0.15), f, f * 0.78, rnd(0.8, 1.1), UNLU_O, 0.08, { at: 0.08, kay: 1 }); }
    },
    alkis(g, t) {                                             // rakip golünde nazik alkış
      for (let i = 0; i < 12; i++) his(g, g.tribun, t + rnd(0, 1.1), 0.045, { tip: 'bandpass', f: rnd(1300, 2100), q: 1.2, guc: 0.22, at: 0.001 });
    },
    rakipGol(g, t) {                                          // yumuşak, üzmeyen iniş: "tı-rı-rın"
      [79, 76, 72, 74].forEach((m, i) => ton(g, g.parlak, t + i * 0.13, mf(m), 0.3, { tip: 'triangle', guc: 0.08, at: 0.006 }));
    },
    yildizDoldu(g, t) {                                       // ışıltılı çan dizisi
      [84, 88, 91, 96, 100].forEach((m, i) => { ton(g, g.parlak, t + i * 0.07, mf(m), 0.5, { guc: 0.07, at: 0.003 }); ton(g, g.parlak, t + i * 0.07, mf(m) * 2.76, 0.2, { guc: 0.015, at: 0.002 }); });
    },
    kupa(g, t) {                                              // uzun tören bandosu
      const bando = (an, m, sure, guc) => { ton(g, g.efekt, an, mf(m), sure, { tip: 'sawtooth', guc: guc * 0.5, at: 0.02, tut: 0.8, suz: 2200 }); ton(g, g.efekt, an, mf(m) * 1.004, sure, { tip: 'square', guc: guc * 0.16, at: 0.025, tut: 0.8, suz: 1500 }); };
      const n = [[0, 67, .14], [.16, 67, .14], [.32, 67, .14], [.48, 72, .45], [1.0, 71, .14], [1.16, 72, .14], [1.32, 74, .14], [1.48, 76, .5]];
      n.forEach(([d, m, s]) => bando(t + d, m, s, 0.15));
      const son = t + 2.05;
      [72, 76, 79, 84].forEach(m => bando(son, m, 1.6, 0.1));
      ton(g, g.efekt, son, mf(36), 1.6, { tip: 'triangle', guc: 0.3, tut: 0.7 });
      his(g, g.efekt, son, 1.8, { tip: 'highpass', f: 5200, q: 0.6, guc: 0.1 });
      [96, 100, 103, 108, 112].forEach((m, i) => ton(g, g.parlak, son + 0.15 + 0.09 * i, mf(m), 0.5, { guc: 0.04, at: 0.003 }));
      E.cosku(g, son, 1);
    },
    ordek(g, t) { for (const d of [0, 0.22]) unlu(g, g.efekt, t + d, 560, 430, 0.14, [[1000, 4, 1], [2300, 6, 0.45]], 0.16, { at: 0.01 }); },
    kelebek(g, t) { [91, 96, 93, 98].forEach((m, i) => ton(g, g.parlak, t + i * 0.11, mf(m), 0.3, { guc: 0.05, at: 0.005 })); },
    tik(g, t) { ton(g, g.efekt, t, 900, 0.05, { f2: 1300, kay: 0.04, guc: 0.12, at: 0.002 }); },
    saniye(g, t) { ton(g, g.efekt, t, 1250, 0.04, { guc: 0.1, at: 0.001 }); ton(g, g.efekt, t, 3300, 0.015, { guc: 0.02, at: 0.001 }); },
    rakip(g, t, ad) {                                         // rakip kartı: hayvana özgü küçük ses
      if (ad === 'penguen') { unlu(g, g.efekt, t, 680, 560, 0.16, [[900, 4, 1], [1700, 6, 0.5]], 0.14, { at: 0.01 }); unlu(g, g.efekt, t + 0.2, 720, 600, 0.2, [[900, 4, 1], [1700, 6, 0.5]], 0.12, { at: 0.01 }); }
      else if (ad === 'tavsan') { for (let i = 0; i < 3; i++) ton(g, g.efekt, t + i * 0.13, 380 + i * 90, 0.1, { f2: 900 + i * 150, kay: 0.08, guc: 0.13, at: 0.003 }); }
      else unlu(g, g.efekt, t, 170, 140, 0.5, UNLU_O, 0.2, { at: 0.06, vib: 5 });   // ayıcık: sevimli "hımmm"
      E.tik(g, t);
    }
  };
  // şut gücü dolma sesi (canlıda sarjIzle sürer; E.sarj dinleme/ölçüm için 0,9 sn'lik örnek)
  const SARJ = {
    basla(g, t) {
      const c = g.ctx, os = c.createOscillator(), os2 = c.createOscillator(), k = c.createGain(), k2 = c.createGain();
      os.type = 'triangle'; os.frequency.value = 330; os2.frequency.value = 660; k2.gain.value = 0.25;
      os.connect(k); os2.connect(k2); k2.connect(k); k.connect(g.efekt); k.gain.setValueAtTime(0, t); k.gain.setTargetAtTime(0.07, t, 0.05);
      os.start(t); os2.start(t);
      return { os, os2, k, k2 };
    },
    ayar(s, v, t) { const f = 330 * Math.pow(2, Math.min(1, v) * 1.25); s.os.frequency.setTargetAtTime(f, t, 0.04); s.os2.frequency.setTargetAtTime(f * 2, t, 0.04); },
    bitir(s, t) {
      s.k.gain.cancelScheduledValues(t); s.k.gain.setValueAtTime(s.k.gain.value, t); s.k.gain.setTargetAtTime(0, t, 0.025);
      s.os.onended = () => { s.os.disconnect(); s.os2.disconnect(); s.k2.disconnect(); s.k.disconnect(); };
      s.os.stop(t + 0.2); s.os2.stop(t + 0.2);
    }
  };
  E.sarj = (g, t) => { const s = SARJ.basla(g, t); for (let i = 0; i <= 16; i++) SARJ.ayar(s, 0.22 + i * 0.05, t + i * 0.05);
    s.k.gain.setTargetAtTime(0, t + 0.85, 0.025); s.os.stop(t + 1.05); s.os2.stop(t + 1.05); s.os.onended = () => { s.os.disconnect(); s.os2.disconnect(); s.k2.disconnect(); s.k.disconnect(); };
    E.sut(g, t + 0.86, 1); };
  const E_ASIL = Object.assign({}, E);
  if (kuru) for (const ad in E) E[ad] = (g, t, a) => yaz('efekt', typeof a === 'string' || typeof a === 'number' ? ad + ':' + a : ad);
  // test ölçümü (hoparlöre hiç gitmez): bir efekti ya da müzik kipini çevrimdışı çizer → {tepe, ort, tiz} dB
  async function cevrimdisiOlc(ad, sure, a, ham) {
    const hz = 44100, c = new OfflineAudioContext(1, Math.ceil(hz * sure), hz), g = kur(c);
    g.ugultu.gain.value = ad === 'ugultu' ? 0.05 : 0;
    const yedek = Object.assign({}, E); Object.assign(E, E_ASIL);
    try {
      if (KIPLER[ad]) { g.muzik.gain.value = KIPLER[ad].guc; const k = KIPLER[ad], sd = 15 / k.bpm; for (let n = 0, t = 0.05; t < sure - 0.1; n++, t += sd) adim(g, k, n, t, sd, a || 'ayi'); }
      else if (E[ad]) E[ad](g, 0.05, a);
    } finally { Object.assign(E, yedek); }
    const v = (await c.startRendering()).getChannelData(0);
    let tepe = 0, top = 0, tiz = 0, onceki = 0, n = 0;
    for (let i = 0; i < v.length; i++) { const x = v[i], d = x - onceki; onceki = x; tepe = Math.max(tepe, Math.abs(x)); if (Math.abs(x) > 1e-4) { top += x * x; tiz += d * d; n++; } }
    const db = x => +(10 * Math.log10(x + 1e-12)).toFixed(1);
    const r = { tepe: db(tepe * tepe), ort: db(top / Math.max(1, n)), tiz: db(tiz / Math.max(1e-12, top)) };
    if (ham) r.ham = Array.from(v, x => Math.round(x * 32767));   // test: ham örnekler (wav'a yazıp ffmpeg ile incelemek için)
    return r;
  }

  // ---------------------------------------------------------------- müzik
  // 16 ölçülük ezgi (8'lik notalar, null = sus), akorlar ölçü başına. Neşeli marş/çizgi film havası.
  const _ = null;
  const EZGI = [
    67, 72, 72, 74, 76, _, 72, _,   77, _, 76, 74, 72, _, 69, _,   71, 74, 74, 76, 77, _, 74, _,   76, _, 72, _, 67, _, _, _,
    69, 72, 76, _, 76, 74, 72, _,   72, 74, 77, _, 77, 76, 74, _,   74, 76, 79, _, 77, 76, 74, 71,  72, _, 79, _, 72, _, _, _,
    81, _, 79, 77, 76, _, 77, _,    79, _, 76, 72, 76, _, _, _,     74, 76, 77, 79, 77, 76, 74, _,  76, 74, 72, _, 67, _, _, _,
    77, _, 81, _, 79, 77, 76, _,    76, _, 79, _, 76, 74, 72, _,    71, _, 74, _, 79, _, 77, 74,    72, _, 76, 79, 84, _, _, _
  ];
  const AKOR = ['C', 'F', 'G', 'C', 'Am', 'F', 'G', 'C', 'F', 'C', 'G', 'C', 'F', 'C', 'G', 'C'];
  const AK = { C: [48, [60, 64, 67], 55], F: [41, [60, 65, 69], 48], G: [43, [59, 62, 67], 50], Am: [45, [60, 64, 69], 52] };
  // giriş ekranı: ayrı, daha zıpzıp bir ezgi (8 ölçü, C–Am–F–G), marimba + el çırpma
  const EZGI_G = [
    72, 76, 79, 76, 72, _, 67, _,   69, 72, 76, 72, 69, _, 64, _,   65, 69, 72, 74, 77, _, 76, 74,  74, _, 71, _, 67, _, 71, 74,
    79, _, 79, 81, 79, 76, 72, _,   76, _, 76, 77, 76, 72, 69, _,   77, _, 76, 74, 72, _, 69, 72,   74, _, 71, 74, 72, _, _, _
  ];
  const AKOR_G = ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G'];
  const TEMA_TR = { ayi: 0, penguen: 2, tavsan: -2 };
  const KIPLER = {
    baslik: { bpm: 118, guc: 0.3, davul: 0, akor: 1, giris: true },
    oyun: { bpm: 118, guc: 0.21, davul: 1, akor: 1, zip: 0.22, cirp: 1 },        // zip: hafif sekmeli (zıpzıp) ritim, cirp: el çırpma + zil
    altin: { bpm: 126, guc: 0.24, davul: 2, akor: 1, tr: 2, zip: 0.18, cirp: 1 },
    devre: { bpm: 96, guc: 0.21, davul: 0, akor: 0.7, yari: true, zip: 0.2 },
    kupa: { bpm: 118, guc: 0.23, davul: 1, akor: 1, zip: 0.22, cirp: 1 }
  };
  function calgi(g, t, m, sd, guc, tm) {                     // tema çalgısı
    const f = mf(m);
    if (tm === 'penguen') {                                   // zil / çan
      ton(g, g.muzik, t, f * 2, 0.7, { guc: guc * 0.55, at: 0.002 });
      ton(g, g.muzik, t, f * 2 * 2.76, 0.18, { guc: guc * 0.12, at: 0.001 });
      ton(g, g.muzik, t, f, 0.3, { guc: guc * 0.35, at: 0.003, tip: 'triangle' });
    } else if (tm === 'tavsan') {                             // flüt: yumuşak giriş, titreşim, nefes
      ton(g, g.muzik, t, f * 2, sd * 1.7, { guc: guc * 0.55, at: 0.035, tut: 0.85, vib: 5.5, vibD: f * 0.012 });
      ton(g, g.muzik, t, f * 4, sd * 1.7, { guc: guc * 0.05, at: 0.04, tut: 0.8 });
      his(g, g.muzik, t, 0.08, { tip: 'bandpass', f: f * 2, q: 3, guc: guc * 0.06, at: 0.01 });
    } else {                                                  // ksilofon
      ton(g, g.muzik, t, f * 2, 0.32, { guc: guc * 0.7, at: 0.001 });
      ton(g, g.muzik, t, f * 2 * 3.93, 0.07, { guc: guc * 0.16, at: 0.001 });
      ton(g, g.muzik, t, f * 2 * 10.2, 0.02, { guc: guc * 0.05, at: 0.001 });
    }
  }
  function adimGiris(g, n, t, sd) {                           // giriş ekranı ezgisi
    const olcu = (n >> 4) % 8, s = n & 15, [kok, ucl, bes] = AK[AKOR_G[olcu]];
    if (!(s & 1)) {
      const m = EZGI_G[olcu * 8 + (s >> 1)];
      if (m !== null) { const f = mf(m) * 2; ton(g, g.muzik, t, f, 0.28, { guc: 0.15, at: 0.002 }); ton(g, g.muzik, t, f * 4, 0.05, { guc: 0.03, at: 0.001 }); ton(g, g.muzik, t, f / 2, 0.2, { guc: 0.05, at: 0.003, tip: 'triangle' }); }
    }
    if (s === 0 || s === 6 || s === 8) ton(g, g.muzik, t, mf((s === 6 ? bes - 12 : kok)), sd * 2.2, { tip: 'triangle', guc: 0.28, at: 0.005, tut: 0.5 });   // zıplayan bas
    if (s === 4 || s === 12) { ucl.forEach(m => ton(g, g.muzik, t, mf(m), sd * 1.2, { tip: 'triangle', guc: 0.045, at: 0.003 })); his(g, g.muzik, t, 0.06, { tip: 'bandpass', f: 1500, q: 1, guc: 0.07, at: 0.001 }); his(g, g.muzik, t + 0.012, 0.05, { tip: 'bandpass', f: 1100, q: 1, guc: 0.05, at: 0.001 }); }   // el çırpma
    if (s & 1 && (s === 3 || s === 7 || s === 11 || s === 15)) his(g, g.muzik, t, 0.03, { tip: 'highpass', f: 6000, guc: 0.012 });   // marakas
    if (olcu === 7 && s >= 8 && !(s & 1)) ton(g, g.muzik, t, mf(84 + (s - 8)), 0.15, { guc: 0.03, at: 0.002 });   // döngü sonu küçük süzülüş
  }
  function adim(g, k, n, t, sd, tm) {                         // n: on altılık adım (0..255)
    if (k.giris) return adimGiris(g, n, t, sd);
    const olcu = (n >> 4) % 16, s = n & 15, tr = (TEMA_TR[tm] || 0) + (k.tr || 0);
    // son 20 saniye gerilim katmanı: sekizlik nabız basası, onaltılık zil, yükselen yüksek akor
    if (gerilim > 0 && !k.yari) {
      const ak = AK[AKOR[olcu]];
      if (!(s & 1)) ton(g, g.muzik, t, mf(ak[0] + 12 + tr), sd * 1.5, { tip: 'triangle', guc: 0.16 * gerilim, at: 0.004 });
      his(g, g.muzik, t, 0.02, { f: 8000, guc: (s & 3 ? 0.008 : 0.016) * gerilim });
      if (s === 0) ak[1].forEach(m => ton(g, g.muzik, t, mf(m + 12 + tr), sd * 15, { tip: 'triangle', guc: 0.035 * gerilim, at: sd * 8, tut: 0.9 }));
    }
    const [kok, ucl, bes] = AK[AKOR[olcu]];
    const tz = (s & 2) && k.zip ? t + sd * k.zip : t;          // zayıf 8'likler biraz geç: sekmeli, neşeli yürüyüş
    // ezgi (8'likler; adımın çift olanları)
    if (!(s & 1)) {
      const m = EZGI[olcu * 8 + (s >> 1)];
      if (m !== null && !(k.yari && (s & 2))) calgi(g, tz, m + tr, sd * 2, 0.22, tm);
    }
    // el çırpma (2. ve 4. vuruş) + zayıf 8'liklerde ince tef; her 4 ölçünün sonunda küçük çan süzülüşü
    if (k.cirp) {
      if (s === 4 || s === 12) { his(g, g.muzik, t, 0.05, { tip: 'bandpass', f: 1450, q: 1.1, guc: 0.055, at: 0.001 }); his(g, g.muzik, t + 0.011, 0.06, { tip: 'bandpass', f: 1050, q: 1.1, guc: 0.04, at: 0.001 }); }
      if (s & 2 && !(s & 1)) his(g, g.muzik, tz, 0.045, { tip: 'highpass', f: 7200, guc: 0.012, at: 0.002 });
      if (olcu % 4 === 3 && (s === 10 || s === 12 || s === 14)) ton(g, g.muzik, tz, mf(tr + (s === 10 ? 84 : s === 12 ? 88 : 91)), 0.25, { guc: 0.035, at: 0.002 });
    }
    // bas: marş "um-pa" (1. ve 3. vuruş)
    if (s === 0 || s === 8) ton(g, g.muzik, t, mf((s === 0 ? kok : bes - 12) + tr), sd * 3, { tip: 'triangle', guc: 0.3, at: 0.006, tut: 0.6 });
    // akor vuruşu (2. ve 4. vuruş), kısa ve yumuşak
    if (s === 4 || s === 12) ucl.forEach(m => ton(g, g.muzik, t, mf(m + tr), sd * 1.4, { tip: 'triangle', guc: 0.05 * k.akor, at: 0.004 }));
    // davul
    if (k.davul) {
      if (s === 0 || s === 8 || (k.davul > 1 && (s === 4 || s === 12))) ton(g, g.muzik, t, 140, 0.14, { f2: 50, kay: 0.08, guc: 0.32 });
      if (s === 4 || s === 12) his(g, g.muzik, t, 0.08, { tip: 'bandpass', f: 1800, q: 0.8, guc: 0.06 });
      if (!(s & 1)) his(g, g.muzik, tz, 0.025, { f: 7500, guc: s & 2 ? 0.015 : 0.025 });
      if (olcu % 4 === 3 && s >= 12) his(g, g.muzik, t, 0.05, { tip: 'bandpass', f: 1600, q: 0.8, guc: 0.035 });   // ölçü sonu tirleşi
    } else if (s === 0) his(g, g.muzik, t, 0.03, { f: 7000, guc: 0.012 });
  }
  let kip = null, adimNo = 0, sonraki = 0, kisik = false, muzikTema = tema, gerilim = 0, tempoKat = 1;
  function muzikMod(ad) {
    if (!ac || !G) { if (ad !== kip) yaz('muzik', ad || 'yok'); kip = ad; return; }
    if (ad === kip && muzikTema === tema) return;
    const t = ac.currentTime, k = G.muzik.gain;
    kip = ad; muzikTema = tema;
    k.cancelScheduledValues(t); k.setValueAtTime(k.value, t); k.setTargetAtTime(0, t, 0.08);
    if (ad && KIPLER[ad]) { adimNo = 0; sonraki = t + 0.35; k.setValueAtTime(0.0001, sonraki - 0.02); k.linearRampToValueAtTime(KIPLER[ad].guc * 0.4, sonraki + 0.05); k.linearRampToValueAtTime(KIPLER[ad].guc, sonraki + 1.2); }
  }
  function zamanla() {
    if (!canli()) return;
    kisAyar();
    if (!girdiGoruldu && typeof GIRDI !== 'undefined' && GIRDI && GIRDI.aktif) girdiGoruldu = true;
    atakIzle(); sarjIzle();
    if (!G || !kip || !KIPLER[kip]) return;
    const t = ac.currentTime, k = KIPLER[kip];
    if (sonraki < t - 0.05) sonraki = t + 0.05;
    while (sonraki < t + 0.2) { const sd = 15 / (k.bpm * (1 + 0.09 * gerilim) * tempoKat); adim(G, k, adimNo, sonraki, sd, tema); sonraki += sd; adimNo = (adimNo + 1) % 256; }
  }
  // tribün uğultusunun düzeyi
  let ugultuV = 0, atakT = 0;
  function ugultu(v) { if (v !== ugultuV) yaz('tribun', v.toFixed(3)); ugultuV = v; if (!G) return; const t = ac.currentTime, g = G.ugultu.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setTargetAtTime(v, t, 0.6); }
  // bizim takım topla rakip kaleye yaklaştıkça tribün uğultusu yavaşça kabarır (heyecan); top geri gidince yine sakinleşir
  function atakIzle() {
    if ((durum !== 'oyun' && durum !== 'altin') || tekrarAcik || mola) return;
    const z = zaman(); if (z - atakT < 0.4) return; atakT = z;
    const taban = durum === 'altin' ? 0.06 : 0.05; let v = taban;
    try { if (typeof OYUN !== 'undefined' && OYUN.topKonum && OYUN.hud().sahip === 'biz') { const x = OYUN.topKonum().x; if (x > 5) v = taban + 0.04 * Math.min(1, (x - 5) / 8); } } catch (_) { /* yok */ }
    v = Math.round(v * 100) / 100;
    if (v !== ugultuV) ugultu(v);
  }
  // ŞUT düğmesine uzun basınca: güç doldukça yükselen yumuşak "vııı" (bırakınca hemen söner; kısa dokunuşta hiç çalmaz)
  let sarj = null, sarjK = false;
  function sarjIzle() {
    let v = 0;
    try { if ((durum === 'oyun' || durum === 'altin') && !mola && typeof OYUN !== 'undefined') v = +OYUN.sutGuc || 0; } catch (_) { v = 0; }
    const dolu = v > 0.22;
    if (dolu && !sarjK) yaz('efekt', 'sarj');
    sarjK = dolu;
    if (!G) return;
    const t = ac.currentTime;
    if (dolu) { if (!sarj) sarj = SARJ.basla(G, t); SARJ.ayar(sarj, v, t); }
    else if (sarj) { SARJ.bitir(sarj, t); sarj = null; }
  }
  // gol tekrarı (ağır çekim): müzik yavaşlar ve boğuklaşır, tribün kısılır; 9 sn içinde kapanmazsa kendiliğinden biter
  let tekrarZ = 0, tekrarAcik = false, izleSay = 0;   // "bir daha izleyelim": ilk tekrarda, sonra seyrek (gol sözünü kesmez, sıraya girmez)
  function tekrarAyarla(acik) {
    acik = !!acik; if (acik === tekrarAcik) return; tekrarAcik = acik; clearTimeout(tekrarZ);
    tempoKat = acik ? 0.55 : 1;
    if (G) {
      const t = ac.currentTime, f = G.yavasSuz.frequency;
      f.cancelScheduledValues(t); f.setValueAtTime(f.value, t); f.exponentialRampToValueAtTime(acik ? 800 : 18000, t + (acik ? 0.4 : 0.8));
      ugultu(acik ? 0.015 : 0.05);
      if (acik) E.yavas(G, t + 0.012);
    }
    if (acik) { izleSay++; if (izleSay <= 1) soyle('izle', 3); else if (Math.random() < 0.3) soyle('izle', 2); tekrarZ = setTimeout(() => tekrarAyarla(false), 9000); }
  }
  // öğretici ipuçları (her biri sayfa başına en çok 2 kez, araları en az 12 sn)
  const ogretSay = {}, ogretT = {};
  function ogret(adim, zorla) {
    if (!HAVUZ['ogret_' + adim]) return false;
    const z = zaman();
    if (!zorla && (konusuyor() || (ogretSay[adim] || 0) >= 2 || z - (ogretT[adim] || -99) < 12)) return false;   // kendiliğinden ipucu sıraya girmez
    if (soyle('ogret_' + adim, 3)) { ogretSay[adim] = (ogretSay[adim] || 0) + 1; ogretT[adim] = z; return true; }
    return false;
  }
  const otoMu = () => { try { return !!(typeof FUTBOL !== 'undefined' && FUTBOL.bayrak && FUTBOL.bayrak.oto); } catch (_) { return false; } };
  // ara sıra müziği kısa süre kıs (fanfar, kupa)
  function muzikBas(sure, kat) {
    if (!G) return; const t = ac.currentTime, g = G.muzik.gain, hedef = kip && KIPLER[kip] ? KIPLER[kip].guc : 0;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setTargetAtTime(hedef * kat, t, 0.08); g.setTargetAtTime(hedef, t + sure, 0.5);
  }

  // ---------------------------------------------------------------- anlatıcı
  const kayit = {}; for (const k in CUMLE) kayit[k] = 'sesler/' + k + '.mp3';
  let oynatici = null, simdi = null, simdiP = -1, sesKaynak = '', sira = null, sonBitis = -99, mola = false;
  const sonCesit = {};
  const zaman = () => performance.now() / 1000;
  function konusuyor() { return !!(simdi && !simdi.paused && !simdi.ended); }
  function cesit(h) {                                         // havuzdan son çalınanlardan farklı bir kayıt
    const liste = HAVUZ[h]; if (!liste) return null;
    const once = sonCesit[h] || [], uygun = liste.filter(x => once.indexOf(x) < 0);
    const sec = (uygun.length ? uygun : liste)[(Math.random() * (uygun.length || liste.length)) | 0];
    sonCesit[h] = once.concat(sec).slice(-Math.max(1, Math.min(3, liste.length - 1)));
    return sec;
  }
  function kisAyar() {                                        // anlatıcı konuşurken müzik ve tribün kısılır, efekt biraz
    if (!G) return; const k = konusuyor(); if (k === kisik) return; kisik = k;
    const t = ac.currentTime;
    [[G.muzikKis, k ? 0.3 : 1], [G.tribunKis, k ? 0.45 : 1], [G.efektKis, k ? 0.75 : 1], [G.bando, k ? 0.6 : 1]].forEach(([n, v]) => {
      n.gain.cancelScheduledValues(t); n.gain.setValueAtTime(n.gain.value, t); n.gain.setTargetAtTime(v, t, k ? 0.06 : 0.35);
    });
  }
  // havuzdan söyle. p: öncelik (verilmezse tablodan). Konuşan cümleyi yalnız daha öncelikli olan keser;
  // öncelik ≥3 olan bekleyebilir (tek yer), daha düşük olan atlanır.
  function soyle(h, p) {
    if (!oynatici || !acikMi) return false;
    if (p === undefined) p = oncelik(h);
    if (konusuyor()) {
      // kısa söz ("Şut!") bitmek üzereyse yarıda kesme (kulağa kopuk gelir): gol dışındaki söz bitişini bekler
      const kalan = simdi._sonu ? simdi._sonu - zaman() : simdi.duration - simdi.currentTime;
      if (p > simdiP && p < 5 && kalan > 0 && kalan < 0.7) { if (!sira || sira.p <= p) sira = { h, p, an: zaman() }; return false; }
      if (p > simdiP || (p >= 3 && p === simdiP && h.split('_')[0] === 'rakip')) { /* keser */ }
      else { if (p >= 3 && (!sira || sira.p <= p)) sira = { h, p, an: zaman() }; return false; }
    }
    const k = cesit(h); if (!k) return false;
    sira = null;
    try {
      oynatici.pause(); oynatici.muted = false;
      if (sesKaynak !== kayit[k]) { sesKaynak = kayit[k]; oynatici.src = sesKaynak; }
      oynatici.currentTime = 0; simdi = oynatici; simdiP = p;
      if (!mola && !document.hidden) { const pr = oynatici.play(); if (pr && pr.catch) pr.catch(() => kisAyar()); }
    } catch (e) { /* çalınamadı */ }
    kisAyar();
    return true;
  }
  function bitti() {
    sonBitis = zaman(); simdiP = -1;
    const s = sira; sira = null;
    if (s && zaman() - s.an < 4) soyle(s.h, s.p); else kisAyar();
  }
  function sus() { sira = null; simdiP = -1; if (oynatici) { try { oynatici.pause(); } catch (e) { /* yok */ } } kisAyar(); }
  // gevezelik (p ≤ 1): kimse konuşmuyorken, son sözden en az `ara` sn sonra, olasılıkla
  function gevezelik(h, olasilik, ara) {
    if (!oynatici || konusuyor() || durum !== 'oyun') return false;
    if (zaman() - sonBitis < (ara || 2.5) || Math.random() > olasilik) return false;
    return soyle(h);
  }
  let ovguT = -99;
  function belkiOvgu() {                                      // övgü: seyrek ve çeşitli
    if (zaman() - ovguT < 35 || Math.random() > 0.18) return;
    if (gevezelik('ovgu', 1, 3)) ovguT = zaman();
  }

  // ---------------------------------------------------------------- açılış
  const canli = () => !!(ac && ac.state === 'running');
  let girisZ = 0, ilkSoz = false;
  function sahteOynatici() {                                  // seskayit: süre kadar "çalıyormuş" gibi davranır, ses yok
    const o = { paused: true, ended: false, muted: false, src: '', currentTime: 0, _z: 0, _l: {} };
    const ates = ad => (o._l[ad] || []).forEach(f => f());
    o.addEventListener = (ad, f) => { (o._l[ad] = o._l[ad] || []).push(f); };
    o.play = () => {
      clearTimeout(o._z); o.paused = false; o.ended = false;
      const k = (o.src.match(/(\w+)\.mp3$/) || [])[1] || '';
      if (!o.muted) yaz('soz', k);
      const s = (window.SES_SURE && window.SES_SURE[k]) || (0.4 + 0.065 * (CUMLE[k] || '').length);
      o._sonu = zaman() + s;
      o._z = setTimeout(() => { o.paused = true; o.ended = true; ates('ended'); }, s * 1000);
      ates('playing'); return Promise.resolve();
    };
    o.pause = () => { if (!o.paused) { clearTimeout(o._z); o.paused = true; if (!o.muted) yaz('kesildi', ''); ates('pause'); } };
    return o;
  }
  function hazirla() {
    if (kuru) {
      if (!oynatici) {
        oynatici = sahteOynatici(); oynatici._acik = true;
        oynatici.addEventListener('ended', bitti); oynatici.addEventListener('playing', kisAyar); oynatici.addEventListener('pause', kisAyar);
      }
      if (!ac) { ac = { state: 'running', suspend: bos, resume: bos, get currentTime() { return performance.now() / 1000; } }; setInterval(zamanla, 50); }
      return;
    }
    if (!oynatici) {
      oynatici = new Audio(); oynatici.preload = 'auto';
      oynatici.addEventListener('ended', bitti);
      oynatici.addEventListener('error', bitti);
      oynatici.addEventListener('playing', kisAyar);
      oynatici.addEventListener('pause', kisAyar);
    }
    if (ac) return;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      G = kur(ac);
      uyandir();
      setInterval(zamanla, 50);
      const k = kip; kip = null; muzikMod(k || 'baslik');
      ugultu(durum === 'oyun' || durum === 'altin' ? 0.05 : 0.02);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) { try { ac.suspend(); } catch (_) {} if (oynatici) try { oynatici.pause(); } catch (_) {} }
        else uyandir();
      });
      if (!ilkSoz && (durum === 'baslik' || !durum)) { ilkSoz = true; girisZ = setTimeout(() => { if ((durum === 'baslik' || !durum) && simdiP < 3) soyle('giris', 3); }, 300); }
    } catch (e) { ac = null; G = null; }
  }
  function uyandir() {
    if (ac && !mola && acikMi && !document.hidden && ac.state !== 'running') { try { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } catch (_) {} }
    // iOS (eski sürümler): dokunuş içinde çok kısa sessiz bir tampon çalınmadan ses motoru açılmayabilir; açılana dek her dokunuşta dene
    if (G && ac && ac.createBufferSource && !ac._kilitAcik) {
      try { const k = ac.createBufferSource(); k.buffer = ac.createBuffer(1, 1, 22050); k.connect(ac.destination); k.start(0); } catch (_) {}
      if (ac.state === 'running') ac._kilitAcik = true;
    }
    // iOS: ilk dokunuşta boş bir çalma ile oynatıcının kilidini aç (reddedilirse sonraki dokunuşta yeniden dener)
    if (oynatici && !oynatici._acik) {
      oynatici._acik = true;
      try {
        if (!konusuyor()) {
          if (!sesKaynak) { sesKaynak = kayit.giris_1; oynatici.src = sesKaynak; }
          oynatici.muted = true;
          const p = oynatici.play();
          const geri = () => { if (oynatici.muted) { try { oynatici.pause(); } catch (_) {} oynatici.muted = false; } };   // bu arada gerçek cümle başladıysa dokunma
          if (p && p.then) p.then(geri, () => { geri(); oynatici._acik = false; }); else geri();
        }
      } catch (_) {}
    }
  }
  for (const ad of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(ad, () => { if (!ac) hazirla(); else uyandir(); }, true);

  // ---------------------------------------------------------------- olaylar
  let toplanT = -9, tanitimT = -99, kurtarisT = -99, coskuT = -99, macBasT = -1, sutGoruldu = false, girdiGoruldu = false;
  let zincir = 0, pasKim = null, pasT = -9, heyecanT = -9, yeyT = -9, ucarakT = -9, eldivenT = -9, ooohT = -9, ucanKafaT = -9, kafaSesT = -9, ortaT = -9, vuussT = -9;
  let durum = null, oncekiDurum = null, sonTopKim = null, sonVurusT = -9, sekmeT = -9, kupaOldu = false, kupaZ = 0, devre = 1;
  const t0 = () => ac.currentTime + 0.012;
  function hudRakip() {
    try { if (typeof OYUN !== 'undefined' && OYUN.hud) { const r = OYUN.hud().rakip; if (TEMALAR.indexOf(r) >= 0) return r; } } catch (_) {}
    try { if (typeof FUTBOL !== 'undefined' && TEMALAR.indexOf(FUTBOL.rakip) >= 0) return FUTBOL.rakip; } catch (_) {}
    return null;
  }
  function temaGuncelle() { const r = hudRakip(); if (r && r !== tema) { tema = r; if (kip) muzikMod(kip); } }
  function durumDegisti(d) {
    oncekiDurum = durum; durum = d;
    if (d === 'mola') { mola = true; if (oynatici) try { oynatici.pause(); } catch (_) {} if (ac) try { ac.suspend(); } catch (_) {} return; }
    if (mola) {                                               // moladan dönüş: kaldığı yerden sürer, aynı durumu yeniden anlatmaz
      mola = false; uyandir();
      if (oncekiDurum === 'mola' && d !== 'baslik') { if (simdi && !simdi.ended && simdi.currentTime > 0) try { simdi.play(); } catch (_) {} return; }
    }
    temaGuncelle();
    if (d !== 'oyun') zincir = 0;
    if (d !== 'oyun' && d !== 'gol') gerilim = 0;
    if (d !== 'gol') tekrarAyarla(false);
    if (d === 'baslik') {
      sus(); kupaOldu = false; devre = 1; clearTimeout(kupaZ); muzikMod('baslik'); ugultu(0.02);
      if (ac && oncekiDurum && oncekiDurum !== 'baslik') soyle('tekrar');
    } else if (d === 'tanitim') {
      sus(); kupaOldu = false; devre = 1; izleSay = 0; muzikMod('baslik'); ugultu(0.04); clearTimeout(girisZ);
      if (ac) setTimeout(() => { if (durum === 'tanitim' && soyle('tanitim_' + tema)) tanitimT = zaman(); }, 250);
    } else if (d === 'oyun') {
      muzikMod('oyun'); ugultu(0.05);
    } else if (d === 'devre') {
      devre = 2; muzikMod('devre'); ugultu(0.03); soyle('devre');
    } else if (d === 'altin') {
      muzikMod('altin'); ugultu(0.06); if (oncekiDurum !== 'gol') soyle('altin', 4);
    } else if (d === 'bitti') {
      muzikMod(null); ugultu(0.04);
      clearTimeout(kupaZ); kupaZ = setTimeout(() => { if (durum === 'bitti') kupaYap(); }, 1800);
    }
  }
  function kupaYap(sonuc) {
    if (kupaOldu) return; kupaOldu = true;
    if (canli()) { E.kupa(G, t0()); muzikBas(3, 0); }
    const kazanan = (sonuc && sonuc.kazanan) || (window.OYUN && OYUN.kazanan);
    if (kazanan === 'biz') soyle('kupa', 4);
    setTimeout(() => { if (durum === 'bitti') muzikMod('kupa'); }, 3600);
    setTimeout(() => { if (durum === 'bitti') soyle('tesekkur', 3); }, 4200);   // maç sonu teşekkür
  }
  function bagla() {
    if (bagla.oldu || typeof OLAY === 'undefined' || !OLAY.on) return;
    bagla.oldu = true;
    const on = (ad, f) => OLAY.on(ad, v => { try { f(v || {}); } catch (e) { /* ses hatası oyunu durdurmasın */ } });
    on('durum', v => durumDegisti(typeof v === 'string' ? v : v.d || v.durum));
    let devreDudukZ = 0;
    on('duduk', o => {
      // maç sonunda oyun önce "devre" sonra hemen "bitiş" düdüğü gönderir: iki düdük üst üste çalmasın, yalnız bitiş çalsın
      if (o.tur === 'devre') { clearTimeout(devreDudukZ); devreDudukZ = setTimeout(() => { if (canli() && durum !== 'bitti') E.duduk(G, t0(), 'devre'); }, 40); }
      else { if (o.tur === 'bitis') clearTimeout(devreDudukZ); if (canli()) E.duduk(G, t0(), o.tur === 'basla' && oncekiDurum === 'gol' ? 'kisa' : o.tur); }
      if (o.tur === 'basla') {
        if (oncekiDurum === 'tanitim' || oncekiDurum === 'baslik' || oncekiDurum === null) {
          const tanitildi = zaman() - tanitimT < 25;               // rakip az önce tanıtıldıysa ikinci kez tanıtma
          soyle(!tanitildi && Math.random() < 0.7 && HAVUZ['tanitim_' + tema] ? 'tanitim_' + tema : 'basla', 3);   // maç başı: çoğunlukla rakibi tanıtan cümle
          ovguT = zaman() - 15; macBasT = zaman(); sutGoruldu = false;
        }
        else if (oncekiDurum === 'devre') soyle('ikinci');
      }
    });
    on('vurus', o => {
      const biz = bizden(o.kim);
      if (canli()) {
        const t = t0();
        if (o.tur === 'yildiz') E.yildizVur(G, Math.max(t, toplanT + 0.3));   // toplanma sesinin doruğuna denk gelsin
        else if (o.tur === 'sut' || o.tur === 'degaj') E.sut(G, t, o.guc);
        else if (o.tur === 'kafa') { if (zaman() - kafaSesT > 0.12) E.kafa(G, t); kafaSesT = zaman(); if (o.kim === 'piril') E.piril(G, t + 0.05); }
        else E.pas(G, t, o.guc);
      }
      sonVurusT = zaman();
      pasKim = biz && o.tur === 'pas' ? o.kim : null; pasT = sonVurusT;
      if (biz && (o.tur === 'sut' || o.tur === 'kafa') && canli() && sonVurusT - heyecanT > 3.5) { heyecanT = sonVurusT; E.heyecan(G, t0() + 0.08); }
      if (!biz) return;
      if (o.tur === 'sut' || o.tur === 'yildiz' || o.tur === 'kafa') sutGoruldu = true;
      if (o.tur === 'pas') setTimeout(() => { if (zaman() - ortaT > 0.3 && !gevezelik('pas', 0.35, 3)) belkiOvgu(); }, 0);   // orta ise "orta" cümlesi söylenir
      else if (o.tur === 'sut') gevezelik('sut', 0.25, 2.5);   // şutu "pat" sesi zaten anlatır; söz seyrek
      else if (o.tur === 'kafa') setTimeout(() => { if (zaman() - ucanKafaT > 0.5) gevezelik('kafa', 0.75, 1); }, 60);   // uçan kafaysa onun cümlesi söylenir
    });
    on('topAl', o => {
      const pastan = pasKim && o.kim !== pasKim && zaman() - pasT < 3.5; pasKim = null;
      if (!bizden(o.kim)) { sonTopKim = o.kim; zincir = 0; return; }
      if (pastan) { zincir++; if (canli()) E.al(G, t0(), zincir); }                     // pas arkadaşa ulaştı: küçük neşeli ses
      if (o.kim === 'piril' && canli() && Math.random() < 0.3) E.piril(G, t0());
      if (o.kim === 'feza' && !sutGoruldu && !otoMu() && durum === 'oyun' && zaman() - macBasT > 15 && !konusuyor() && ogret('sut')) { sonTopKim = o.kim; return; }
      // Bilbo topu çoğu kez kurtarışla alır; onu "kurtardı" sözü anlatır
      if (o.kim !== sonTopKim && o.kim !== 'bilbo') gevezelik('top_' + o.kim, o.kim === 'feza' ? 0.45 : 0.55, 3.5);
      sonTopKim = o.kim;
    });
    on('topKap', o => {
      if (canli()) E.kapma(G, t0());
      if (!bizden(o.kim)) zincir = 0;
      if (bizden(o.kim) && canli() && zaman() - yeyT > 6) { yeyT = zaman(); E.yey(G, t0() + 0.12); }
      if (bizden(o.kim)) { sonTopKim = o.kim; if (!gevezelik('kapma', 0.5, 2.5)) belkiOvgu(); }
    });
    on('gol', o => {
      const biz = o.takim === 'biz';
      if (canli()) {
        const t = t0();
        if (biz) { E.fanfar(G, t + 0.15, !!o.yildiz); setTimeout(() => { if (canli()) E.dalga(G, Math.max(t + 0.1, ac.currentTime + 0.02)); }, 30); muzikBas(3.2, 0.15); ugultu(0.11); /* tribün coşar (oyun sürünce yine 0,05) */ if (o.kim === 'bilbo') E.havla(G, t + 1.2); if (o.kim === 'piril') E.piril(G, t + 1.1); }
        else { E.rakipGol(G, t + 0.2); E.alkis(G, t); muzikBas(1.5, 0.4); }
      }
      // kafa / uçan kafa golü: kendi cümlesi (Pırıl'ın kafa golü cümleleri zaten var: yarı yarıya)
      const kafaH = o.tur === 'ucanKafa' ? 'gol_ucankafa' : (o.tur === 'kafa' && (o.kim !== 'piril' || Math.random() < 0.5) ? 'gol_kafa' : null);
      if (biz) soyle(o.yildiz ? 'gol_yildiz' : kafaH || (HAVUZ['gol_' + o.kim] ? 'gol_' + o.kim : 'gol_biz'), 5);
      else soyle('gol_' + tema, 5);
    });
    on('kurtaris', o => setTimeout(() => { try { kurtarisIsle(o); } catch (_) {} }, 70));   // uçarak kurtarış olayı da gelecekse onu bekle (aynı anı iki kez anlatma)
    function kurtarisIsle(o) {
      if (zaman() - ucarakT < 0.8) return;                      // uçarak kurtarış zaten anlatıldı
      const bizimKaleci = o.kaleci === 'bilbo' || o.takim === 'biz';
      if (canli() && zaman() - eldivenT > 0.25) { eldivenT = zaman(); E.tap(G, t0()); }
      const z = zaman(), sik = z - kurtarisT < (bizimKaleci ? 16 : 9);   // art arda kurtarışlarda her seferinde konuşma (Bilbo maçta çok kurtarır: 16 sn)
      if (bizimKaleci) {
        if (canli()) { E.havla(G, t0() + 0.1); if (z - coskuT > 10) { coskuT = z; E.cosku(G, t0(), 0.4); } }
        if ((!sik || Math.random() < 0.35) && soyle('kurtaris')) kurtarisT = z;
      } else if (Math.random() < (sik ? 0.15 : 0.35) && soyle('kurtarisR')) kurtarisT = z;
    }
    // ---- yeni anlar: uçarak kurtarış, uçan kafa, kafa vuruşu, orta, kalecinin topu tutması
    on('ucarakKurtaris', o => {
      const z = zaman(), bizimKaleci = o.kim === 'bilbo' || o.takim === 'biz', sik = z - kurtarisT < 9;
      ucarakT = z;
      if (canli()) {
        const t = t0();
        if (z - eldivenT > 0.25) { eldivenT = z; E.eldiven(G, t); }
        if (z - vuussT > 1.5) { vuussT = z; E.vuuss(G, t - 0.005); }                     // atlayış başı duyulmadıysa kısa hava sesi
        E.yereDus(G, t + 0.2);
        if (z - ooohT > 6) { ooohT = z; E.oooh(G, t + 0.06); }                 // tribün "ooooh" (6 sn'de en çok bir)
        if (bizimKaleci) { E.havla(G, t + 0.55); if (z - coskuT > 10) { coskuT = z; E.cosku(G, t + 0.3, 0.4); } }
      }
      if (bizimKaleci) {
        if ((!sik || Math.random() < 0.4) && soyle(o.kim === 'bilbo' && Math.random() < 0.6 ? 'ucarak_bilbo' : 'ucarak')) kurtarisT = z;
      } else if (Math.random() < (sik ? 0.2 : 0.5) && soyle(Math.random() < 0.5 ? 'ucarakR' : 'ucarak')) kurtarisT = z;
    });
    on('kaleciTuttu', () => { const z = zaman(); if (canli() && z - eldivenT > 0.25) { eldivenT = z; E.tap(G, t0()); } });
    on('ucanKafa', o => {
      const z = zaman(), kafaVar = z - kafaSesT < 0.12; ucanKafaT = z; kafaSesT = z;
      if (canli()) { const t = t0(); if (z - vuussT > 1.2) { vuussT = z; E.vuuss(G, t); } if (!kafaVar) E.kafa(G, t + 0.04); E.yereDus(G, t + 0.22); }
      if (bizden(o.kim) || o.takim === 'biz') { sutGoruldu = true; gevezelik('ucankafa', 0.7, 1); }
    });
    on('kafaVurus', o => {
      const z = zaman();
      if (canli() && z - kafaSesT > 0.12) { kafaSesT = z; E.kafa(G, t0()); }
    });
    on('orta', o => { ortaT = zaman(); if (bizden(o.kim) || o.takim === 'biz') gevezelik('orta', 0.4, 3); });
    // (isteğe bağlı) atlayışın başladığı an: kaleci uçarak atlarken / uçan kafada havalanırken "vuuşş"
    on('atlayis', () => { const z = zaman(); if (canli() && z - vuussT > 0.5) { vuussT = z; E.vuuss(G, t0()); } });
    // kıl payı kaçan şut: bizim şutumuz/kafamız kaleye gitti, gol/kurtarış/direk olmadan çizgiyi geçtiyse tribün kısa, yumuşak "ooo" der
    // (yalnız ses; konuşma yok). Topun yeri FUTBOL.top'tan okunur; 8 sn'de en çok bir kez.
    let kacZ = 0, kacT = -99, kacSesZ = 0;
    const kacBitir = () => { clearInterval(kacZ); kacZ = 0; };
    ['gol', 'ag', 'kurtaris', 'ucarakKurtaris', 'kaleciTuttu', 'direk', 'topKap', 'topAl', 'durum'].forEach(ad => on(ad, kacBitir));
    ['gol', 'kurtaris', 'ucarakKurtaris', 'direk'].forEach(ad => on(ad, () => clearTimeout(kacSesZ)));   // hemen ardından kurtarış/direk/gol: onların kendi sesi var, "ooo" yok
    on('vurus', o => {
      kacBitir();
      if (!bizden(o.kim) || (o.tur !== 'sut' && o.tur !== 'kafa')) return;
      const bas = zaman();
      kacZ = setInterval(() => {
        try {
          const tp = typeof FUTBOL !== 'undefined' && FUTBOL.top, z = zaman();
          if (!tp || z - bas > 2.6 || (durum !== 'oyun' && durum !== 'altin')) return kacBitir();
          if (tp.x > 16.05 && Math.abs(tp.z) < 6.5 && (Math.abs(tp.z) > 2.8 || tp.y > 2.3)) {   // kalenin yanından/üstünden, yakından dışarı gitti (ağa giren top değil)
            clearInterval(kacZ); kacZ = 0;
            yaz('kacti', tp.x.toFixed(1) + ',' + tp.y.toFixed(1) + ',' + tp.z.toFixed(1));
            if (z - kacT > 8) { clearTimeout(kacSesZ); kacSesZ = setTimeout(() => { kacT = zaman(); if (canli()) E.ooo(G, t0()); }, 220); }
          }
        } catch (_) { kacBitir(); }
      }, 90);
    });
    // direk: "boing" hemen; tribünün "ooo"su ve "direkten döndü" sözü biraz bekler: top direkten içeri girdiyse (gol) söylenmez
    let direkZ = 0, direkGolT = -99;
    on('gol', () => { direkGolT = zaman(); clearTimeout(direkZ); });
    on('direk', () => {
      if (canli()) E.direk(G, t0());
      clearTimeout(direkZ);
      direkZ = setTimeout(() => {
        if (zaman() - direkGolT < 0.6 || (durum !== 'oyun' && durum !== 'altin')) return;
        if (canli() && zaman() - kacT > 1.5) E.ooo(G, t0());   // az önce "kaçtı ooo"su çaldıysa ikinci kez değil
        soyle('direk');
      }, 380);
    });
    on('ag', o => { if (canli()) E.ag(G, t0(), o.guc); });
    on('sekme', o => { const z = zaman(); if (canli() && z - sekmeT > 0.09 && z - sonVurusT > 0.06) { sekmeT = z; E.sekme(G, t0(), o.guc); } });
    on('yildizDoldu', () => { if (canli()) E.yildizDoldu(G, t0()); soyle('yildiz_hazir'); });
    on('yildizSutu', () => { if (canli()) { toplanT = ac.currentTime + 0.012; E.toplan(G, toplanT); } soyle('yildiz_sut'); });
    on('sure', o => {
      if (o.devre) devre = o.devre;
      if (canli() && o.kalan > 0 && o.kalan <= 5 && durum === 'oyun') E.saniye(G, t0());
      gerilim = (devre === 2 && durum === 'oyun' && o.kalan > 0 && o.kalan <= 20) ? Math.min(1, 0.2 + (20 - o.kalan) / 20) : (durum === 'gol' ? gerilim : 0);
      // öğretici: maç başında 6 sn içinde parmak sürüklenmediyse
      if (!girdiGoruldu && !otoMu() && durum === 'oyun' && macBasT > 0 && zaman() - macBasT > 6) ogret('surukle');
    });
    on('ogretici', o => ogret(o.adim || o.tur || o));   // aynı kurallar: en çok 2 kez, 12 sn ara, konuşurken atlanır
    on('golTekrar', o => tekrarAyarla(o.acik !== false));
    on('surpriz', o => {
      if (canli()) { if (o.tur === 'ordek') E.ordek(G, t0()); else E.kelebek(G, t0()); }
      soyle(HAVUZ['surpriz_' + o.tur] ? 'surpriz_' + o.tur : 'surpriz');
    });
    on('kupa', sonuc => { clearTimeout(kupaZ); kupaYap(sonuc); });
    OLAY.on('rakip', r => { try { if (TEMALAR.indexOf(r) >= 0 && r !== tema) { tema = r; if (kip) muzikMod(kip); } } catch (_) {} });
  }
  bagla();
  if (kuru) hazirla();
  if (typeof FUTBOL !== 'undefined' && FUTBOL.sistem) {
    try { FUTBOL.sistem('ses', { baslat() { bagla(); }, guncelle() {}, sifirla() { sus(); } }); } catch (_) {}
  }

  // ---------------------------------------------------------------- dışa açık
  function acikAyarla(v) {                                    // dokunuş olmadan ses açılmaz; yalnız izin durumunu değiştirir
    acikMi = !!v;
    if (!acikMi) { sus(); if (ac) try { ac.suspend(); } catch (_) {} }
    else if (ac) uyandir();
    return acikMi;
  }
  const efekt = {};
  for (const ad in E) efekt[ad] = (a) => { if (!ac) hazirla(); if (canli() || ac) { try { E[ad](G, ac.currentTime + 0.02, a); } catch (_) {} } };
  return {
    sessiz: false,
    ac() { hazirla(); uyandir(); },
    rakipSec(ad) {                                            // giriş ekranında rakip kartına dokununca
      if (TEMALAR.indexOf(ad) < 0) return;
      hazirla(); clearTimeout(girisZ); ilkSoz = true;
      tema = ad; if (canli()) E.rakip(G, t0(), ad);
      if (kip) muzikMod(kip);
      soyle('rakip_' + ad, 3);
    },
    tik() { if (canli()) E.tik(G, t0()); },
    acikMi: () => acikMi,
    gerilim: v => { gerilim = Math.max(0, Math.min(1, +v || 0)); },   // dinleme sayfası: son saniye gerilimini elle aç
    ogret: adim => ogret(adim),                               // öğretici: 'surukle' | 'sut' | 'pas' | 'kap' (en çok 2 kez, konuşurken atlanır)
    tekrar: acik => tekrarAyarla(acik !== false),             // gol tekrarı başlarken SES.tekrar(true), biterken SES.tekrar(false)
    acik(v) { return v === undefined ? acikMi : acikAyarla(v); },   // ses düğmesi: SES.acik(false) kapatır; SES.acik() durumu verir
    ayarla: v => acikAyarla(v), sesAyarla: v => acikAyarla(v), kapat: () => acikAyarla(false),
    kilitAc() { hazirla(); uyandir(); },                      // arayüzün BAŞLA'da çağırdığı ad (SES.ac ile aynı)
    soyle(h) { hazirla(); return soyle(h, 9); },
    muzik(k, tm) { hazirla(); if (tm && TEMALAR.indexOf(tm) >= 0) tema = tm; kip = kip === k ? null : kip; muzikMod(k); },
    efekt, KAYITLAR: CUMLE, HAVUZ,
    bilgi() { return { ac: ac ? ac.state : null, kip, tema, durum, konusuyor: konusuyor(), gerilim: +gerilim.toFixed(2), tekrar: tekrarAcik }; },
    gunluk: () => GUNLUK,
    olc: (ad, sure, a, ham) => cevrimdisiOlc(ad, sure || 3, a, ham),         // test: SES.olc('duduk') → {tepe, ort, tiz} (ses çıkmaz)                                     // ?sessiz&seskayit: [[sn, tur, ad], ...]
    _g: () => G                                               // test: düzey ölçümü için ses grafiği
  };
})();
window.SES = SES;   // arayüz window.SES üzerinden erişir
