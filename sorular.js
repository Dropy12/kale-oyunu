// SORULARI BURADAN DEĞİŞTİR. dogru: 1 = A, 2 = B, 3 = C, 4 = D.  ses: Demoman'ın soruyu okuduğu dosya (yoksa null)
window.OYUN = {
  soruResmi: "resimler/dogru2.png",
  dogruResimler: ["resimler/dogru1.png", "resimler/dogru2.png", "resimler/dogru3.png"],
  yanlisResim: "resimler/yanlis.png",
  yanlisSesler: ["sesler/yanlis1.mp3", "sesler/yanlis2.mp3", "sesler/yanlis3.mp3"],
  // Demoman durakları: her durağa kadar toplam kaç soru sorulmuş olacağı (salon, diken odası, labirent, gizli oda, yazı odası, tüccar)
  duraklar: [2, 4, 5, 7, 9, 11],
  // Hizmetçiler. ses: "sesler/maid1_1.mp3" gibi bir dosya koyarsan o çalar, null ise telefonun sesi okur.
  hizmetciler: [
    { isim: "Morag", satirlar: [
      { yazi: "Och, hello there! Mind yersel', it's awfy dark doon here.", ses: null },
      { yazi: "Dae ye ken Scots? 'Wee' means small. Like this wee candle.", ses: null },
      { yazi: "Look for the pink question mark, hen. Haste ye back!", ses: null } ] },
    { isim: "Isla", satirlar: [
      { yazi: "Aye, another visitor! Ye look a bit lost.", ses: null },
      { yazi: "'Cannae' means cannot, and 'dinnae' means do not. Dinnae forget!", ses: null },
      { yazi: "Jump the stanes, and dinnae fall on the spikes!", ses: null } ] },
    { isim: "Eilidh", satirlar: [
      { yazi: "Ye've come a long way. No bad at all!", ses: null },
      { yazi: "It's dreich outside, grey and wet. Ye're better off in here.", ses: null },
      { yazi: "The way oot is just past the last gate. Guid luck!", ses: null } ] }
  ],
  muhafiz: { isim: "Angus", satirlar: [
      { yazi: "Halt! Answer wrong, and intae the cell ye go.", ses: null },
      { yazi: "A key? There's only the one, on a pillar in the Hall o' Levers.", ses: null },
      { yazi: "Yon key opens the cell from inside or ootside, and it never breaks.", ses: null } ] },
  tuccar: { isim: "Hamish", satirlar: [
      { yazi: "Welcome, welcome! Braw goods for braw folk.", ses: null },
      { yazi: "A golem waits beyond that gate. Ye'll want something sharp.", ses: null },
      { yazi: "Silver for answers, goods for silver. Fair's fair.", ses: null } ] },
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
      cevaplar: ["It developed from the northern dialect of Old English in Scotland.", "It came directly from modern French.", "It is another name for Gaelic.", "It is used only in formal writing."] },
    // ↓↓ YER TUTUCU SORULAR: kendi sorularınla değiştir (ses dosyası koyarsan Demoman okur) ↓↓
    { soru: "[Placeholder 7] Write your own question here. The correct answer is B.",
      ses: null, dogru: 2, cevaplar: ["Answer A", "Answer B (correct)", "Answer C", "Answer D"] },
    { soru: "[Placeholder 8] Write your own question here. The correct answer is A.",
      ses: null, dogru: 1, cevaplar: ["Answer A (correct)", "Answer B", "Answer C", "Answer D"] },
    { soru: "[Placeholder 9] Write your own question here. The correct answer is C.",
      ses: null, dogru: 3, cevaplar: ["Answer A", "Answer B", "Answer C (correct)", "Answer D"] },
    { soru: "[Placeholder 10] Write your own question here. The correct answer is D.",
      ses: null, dogru: 4, cevaplar: ["Answer A", "Answer B", "Answer C", "Answer D (correct)"] },
    { soru: "[Placeholder 11] Write your own question here. The correct answer is B.",
      ses: null, dogru: 2, cevaplar: ["Answer A", "Answer B (correct)", "Answer C", "Answer D"] }
  ],
  // Golem dövüşün ortasında (canı yarıya inince) herkese sorar; kimse bilemezse güçlenir
  golemSorulari: [
    { soru: "I am made o' STANE! What does the Scots word 'stane' mean?",
      ses: null, dogru: 2, cevaplar: ["Sand", "Stone", "Steel", "Wood"] },
    { soru: "Do ye KEN who I am? What does the Scots word 'ken' mean?",
      ses: null, dogru: 3, cevaplar: ["To run", "To sleep", "To know", "To sing"] },
    { soru: "Yer sword is BRAW, but it willnae save ye! What does 'braw' mean?",
      ses: null, dogru: 1, cevaplar: ["Fine or good", "Old and rusty", "Very heavy", "Broken"] }
  ],
  // Azrail'in boss dövüşünde ölünce sorduğu sorular (yer tutucu, rastgele biri sorulur)
  azrailSorulari: [
    { soru: "[Reaper placeholder 1] Your life for the right answer. (B is correct)",
      ses: null, dogru: 2, cevaplar: ["Answer A", "Answer B (correct)", "Answer C", "Answer D"] },
    { soru: "[Reaper placeholder 2] Choose wisely, peasant. (D is correct)",
      ses: null, dogru: 4, cevaplar: ["Answer A", "Answer B", "Answer C", "Answer D (correct)"] }
  ]
};
