/* Kadro ve yedek tarifler: kar_<ad>.js gelmediyse ya da bozuksa karakter yine görünsün. Sahibi: iskelet ajanı. Hareket ve gövde: iskelet.js, forma: forma.js. */
(function () {
  'use strict';
  const L = KAR.liste, yedek = (ad, o) => { if (!L[ad]) { KAR.tanim(ad, Object.assign({ yedek: true }, o)); } };
  yedek('feza', { boy: 1.60, model: 'feza' }); yedek('baba', { boy: 2.15, kalip: 'feza' }); yedek('hala', { boy: 1.95, kalip: 'feza' });
  yedek('piril', { boy: 1.35, model: 'piril' }); yedek('bilbo', { boy: 1.55, model: 'bilbo' });
  yedek('ayi', { boy: 1.55, model: 'ayicik', huy: { adim: .85, sallan: .15 } }); yedek('penguen', { boy: 1.40, model: 'penguen', huy: { adim: .6, sallan: .35 } }); yedek('tavsan', { boy: 1.45, model: 'tavsan', huy: { ziplama: .22 } });
  KARAKTER.takimlar = { biz: { ad: "Feza'nın Yıldızları", forma: 0xff8a1e, sort: 0x1d2f63 }, ayi: { ad: 'Ayıcıklar', forma: 0x12b5b0, sort: 0xfff0cf }, penguen: { ad: 'Penguenler', forma: 0xffffff, sort: 0xe23b4e }, tavsan: { ad: 'Tavşanlar', forma: 0xff5fa8, sort: 0xffffff } };
  KARAKTER.kadro = { biz: ['feza', 'piril', 'hala', 'baba', 'bilbo'] };
})();
