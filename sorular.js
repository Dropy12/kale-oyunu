// SORULARI BURADAN DEĞİŞTİR. dogru: 1 = A, 2 = B, 3 = C, 4 = D.  ses: Demoman'ın soruyu okuduğu dosya (yoksa null)
window.OYUN = {
  soruResmi: "resimler/dogru2.png",
  dogruResimler: ["resimler/dogru1.png", "resimler/dogru2.png", "resimler/dogru3.png"],
  yanlisResim: "resimler/yanlis.png",
  yanlisSesler: ["sesler/yanlis1.mp3", "sesler/yanlis2.mp3", "sesler/yanlis3.mp3"],
  duraklar: 3,   // haritadaki soru noktası sayısı (sorular bunlara paylaştırılır)
  // Hizmetçiler. ses: "sesler/maid1_1.mp3" gibi bir dosya koyarsan o çalar, null ise telefonun sesi okur.
  hizmetciler: [
    { isim: "Morag", satirlar: [
      { yazi: "Och, hello there! Mind yersel', it's awfy dark doon here.", ses: null },
      { yazi: "Dae ye ken Scots? 'Wee' means small. Like this wee candle.", ses: null },
      { yazi: "Look for the pink question mark, hen. Haste ye back!", ses: null } ] },
    { isim: "Isla", satirlar: [
      { yazi: "Aye, another visitor! Ye look a bit lost.", ses: null },
      { yazi: "'Cannae' means cannot, and 'dinnae' means do not. Dinnae forget!", ses: null },
      { yazi: "The gate only opens when ye've answered everything.", ses: null } ] },
    { isim: "Eilidh", satirlar: [
      { yazi: "Ye've come a long way. No bad at all!", ses: null },
      { yazi: "It's dreich outside, grey and wet. Ye're better off in here.", ses: null },
      { yazi: "The way oot is just past the last gate. Guid luck!", ses: null } ] }
  ],
  sorular: [
    { soru: "According to the presentation, which sentence can be used instead of \u201cShall we go?\u201d in Scottish English?",
      ses: "sesler/soru1.mp3", dogru: 2,
      cevaplar: ["\u201cDo we went?\u201d", "\u201cWill we go?\u201d", "\u201cWe shall went?\u201d", "\u201cCan we goes?\u201d"] },
    { soru: "In \u201cHogmanay\u201d /\u02cch\u0252\u0261m\u0259\u02c8ne\u026a/, which syllable has the main stress?",
      ses: "sesler/soru2.mp3", dogru: 3,
      cevaplar: ["The first syllable: HOG", "The second syllable: ma", "The last syllable: NAY", "All syllables have equal stress"] },
    { soru: "According to the presentation, what happened in 1707?",
      ses: "sesler/soru3.mp3", dogru: 3,
      cevaplar: ["Scots first developed from Old English.", "The Scottish Parliament introduced Gaelic in schools.", "The Union of Parliaments helped push English into schools and government.", "Scottish Standard English became a separate language."] },
    { soru: "Why does the presentation say there is no single Scottish accent?",
      ses: "sesler/soru4.mp3", dogru: 2,
      cevaplar: ["Scottish English is spoken only in cities.", "Different regions, including Glasgow, Edinburgh, the Highlands and the Islands, sound different.", "People in Scotland speak only Scots.", "Scottish accents change every year."] },
    { soru: "Which city is the capital of Scotland?",
      ses: null, dogru: 3,
      cevaplar: ["Glasgow", "Aberdeen", "Edinburgh", "Dundee"] },
    { soru: "Which statement about Scots is correct?",
      ses: "sesler/soru6.mp3", dogru: 1,
      cevaplar: ["It developed from the northern dialect of Old English in Scotland.", "It came directly from modern French.", "It is another name for Gaelic.", "It is used only in formal writing."] }
  ]
};
