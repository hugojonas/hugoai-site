/* Chatdemo in de telefoon van "Live demo" (zelfde drie zaken als het bellen). Antwoorden alleen als platte tekst.
   Verwacht in de pagina: #demo met .kop (h2 + eerste p), .keuze[data-zaak], #podium met .tel-scherm en #lock.
   Knoppen met data-demo-chat springen naar de demo en zetten hem op chatten.
   Persoonlijke demopagina: window.HUGO_CHATDEMO = {zaken, start, uitleg, noot: [van, naar], verberg, avatar, vragen}.
   Vóór het eerste bericht staan 2-3 veelgestelde vragen als knopjes (Hugo 29 nov); "vragen" of VRAGEN hieronder.
   Daar stuurt de server "samenvatting_over" mee: na zoveel seconden stilte staat de samenvatting klaar. Dan komt er
   onder in de chat een knop "Bekijk de samenvatting"; de chat wordt niet onderbroken (Hugo 28 nov).
   Stuurt de server "keuzes" mee, dan komen die als knopjes onder het antwoord (Hugo 28 nov, voorbeeld 2): een klik zet de
   tekst in de typbalk en de knopjes maken plaats; de klant drukt zelf op versturen. Kruisje of "terug naar de keuzes" haalt
   ze terug. "Andere tijd" (en andere "Andere …"-knopjes) is grijs met een pennetje en maakt de typbalk leeg met een hulptekst. */
(function () {
  var demo = document.getElementById("demo"), podium = demo && demo.querySelector(".podium"),
      scherm = podium && podium.querySelector(".tel-scherm");
  if (!scherm) return;
  var EIGEN = window.HUGO_CHATDEMO || null;   // alleen op een persoonlijke demopagina
  var ADRES = window.HUGO_CHAT_ADRES || "https://demo.hugoai.nl/chat/bericht";
  var AVATAR = (EIGEN && EIGEN.avatar) || window.HUGO_CHAT_AVATAR || "avatars/1-gezicht.svg";
  var STORING = "Het lukt nu even niet. Probeer het zo opnieuw.";
  var ZAKEN = EIGEN ? EIGEN.zaken : { garage: "Autobedrijf Lindehof", restaurant: "Restaurant Hazelhof", kapsalon: "Kapsalon De Vlecht" };
  var VRAGEN = {
    garage: ["APK-afspraak maken", "Onderhoud laten doen", "Wanneer zijn jullie open?"],
    restaurant: ["Tafel reserveren", "Wanneer zijn jullie open?", "Waar zitten jullie?"],
    kapsalon: ["Afspraak maken", "Wanneer zijn jullie open?", "Waar zitten jullie?"]
  };
  var zaak = EIGEN ? EIGEN.start : "garage", id = "", bezig = false, klaar = false, beurt = 0;

  var wissel = document.createElement("div");
  wissel.className = "dc-wissel";
  wissel.setAttribute("role", "group");
  wissel.setAttribute("aria-label", "Bellen of chatten");
  wissel.innerHTML = '<button type="button" data-w="bel" aria-pressed="true">Bellen</button><button type="button" data-w="chat" aria-pressed="false">Chatten</button>';
  podium.appendChild(wissel);

  var vak = document.createElement("div");
  vak.className = "dc-chat";
  vak.innerHTML =
    '<div class="dc-kop"><img alt=""><div><strong></strong><small>Hugo, AI-assistent</small></div></div>' +
    '<div class="dc-stroom" aria-live="polite"></div>' +
    '<button class="dc-terug" type="button" hidden>← terug naar de keuzes</button>' +
    '<form><input type="text" aria-label="Je bericht" placeholder="Typ je bericht" autocomplete="off" maxlength="600">' +
    '<button class="dc-wis" type="button" aria-label="Wissen" hidden>✕</button>' +
    '<button type="submit" aria-label="Versturen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form>';
  scherm.appendChild(vak);
  vak.querySelector("img").src = AVATAR;
  var naam = vak.querySelector("strong"), stroom = vak.querySelector(".dc-stroom"), form = vak.querySelector("form"),
      veld = vak.querySelector("input"), stuur = form.querySelector('button[type="submit"]'),
      terugKnop = vak.querySelector(".dc-terug"), wis = form.querySelector(".dc-wis");
  var LEEG = "Typ je bericht", PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>';
  var kop = demo.querySelector(".kop h2"), uitleg = demo.querySelector(".kop > p"), noot = demo.querySelector(".verzonnen");
  var belTekst = [kop && kop.textContent, uitleg && uitleg.textContent, noot && noot.innerHTML];

  function regel(wie, tekst) {
    var p = document.createElement("p");
    p.className = wie;
    p.textContent = tekst;
    stroom.appendChild(p);
    stroom.scrollTop = stroom.scrollHeight;
    return p;
  }
  function nieuwId() {
    var b = new Uint8Array(16);
    crypto.getRandomValues(b);
    return Array.prototype.map.call(b, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
  }
  function zetVol() {
    var vol = !!veld.value.trim() && !klaar;
    form.classList.toggle("vol", vol);
    wis.hidden = !vol;
  }
  function wegKeuzes() {
    stroom.querySelectorAll(".dc-keuzes").forEach(function (x) { x.remove(); });
    terugKnop.hidden = true;
    veld.placeholder = klaar ? veld.placeholder : LEEG;
  }
  function keuzesTerug() {
    var rij = stroom.querySelector(".dc-keuzes");
    if (rij) rij.hidden = false;
    terugKnop.hidden = true;
    veld.value = ""; veld.placeholder = LEEG;
    zetVol();
    stroom.scrollTop = stroom.scrollHeight;
  }
  function toonKeuzes(lijst) {
    wegKeuzes();
    if (!Array.isArray(lijst) || !lijst.length || klaar) return;
    var rij = document.createElement("div");
    rij.className = "dc-keuzes";
    lijst.slice(0, 3).forEach(function (t) {
      t = String(t);
      var anders = /^(andere?|iets anders)\b/i.test(t), b = document.createElement("button");
      b.type = "button";
      if (anders) { b.className = "anders"; b.innerHTML = PEN; b.appendChild(document.createTextNode(t)); }
      else b.textContent = t;
      b.addEventListener("click", function () {
        if (bezig || klaar) return;
        rij.hidden = true;
        veld.value = anders ? "" : t;
        veld.placeholder = anders ? (/tijd|dag|moment/i.test(t) ? "Typ een dag of tijd…" : "Typ uw antwoord…") : LEEG;
        terugKnop.hidden = !anders;
        zetVol();
        stroom.scrollTop = stroom.scrollHeight;
        veld.focus();
        if (!anders) veld.setSelectionRange(veld.value.length, veld.value.length);
      });
      rij.appendChild(b);
    });
    stroom.appendChild(rij);
    stroom.scrollTop = stroom.scrollHeight;
  }
  terugKnop.addEventListener("click", keuzesTerug);
  wis.addEventListener("click", function () { keuzesTerug(); veld.focus(); });
  veld.addEventListener("input", zetVol);
  function opnieuw(z) {
    clearTimeout(naKlok); naOver = -1; naKnop = null;
    zaak = z; id = ""; bezig = false; klaar = false; beurt++;
    naam.textContent = ZAKEN[z];
    stroom.textContent = "";
    veld.value = ""; veld.disabled = false; veld.placeholder = LEEG; stuur.disabled = false;
    terugKnop.hidden = true; zetVol();
    regel("h", "Welkom bij " + ZAKEN[z] + ". Ik ben Hugo, de AI-assistent. Waarmee kan ik u helpen?");
    toonKeuzes(EIGEN ? EIGEN.vragen : VRAGEN[z]);
  }
  function stand(chat) {
    if (chat) {
      // een lopend belgesprek eerst netjes ophangen
      var lock = document.getElementById("lock"), op = document.getElementById("ophangen");
      if (op && lock && /\b(aan|verbinden)\b/.test(lock.className)) {
        if (EIGEN) return;   // hier volgt na het ophangen de samenvatting: eerst zelf ophangen
        op.click();
      }
    }
    podium.classList.toggle("dc-aan", chat);
    wissel.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String((b.dataset.w === "chat") === chat)); });
    if (kop && !EIGEN) kop.textContent = chat ? "Chat met Hugo." : belTekst[0];
    if (uitleg) uitleg.textContent = chat ? (EIGEN ? EIGEN.uitleg : "Voer een live chat met Hugo. Ervaar hoe hij bezoekers helpt op de website van een garage, restaurant of kapsalon.") : belTekst[1];
    if (noot) {
      if (chat && EIGEN) noot.innerHTML = belTekst[2].replace(EIGEN.noot[0], EIGEN.noot[1]);
      else if (chat) noot.textContent = "De voorbeeldzaken zijn fictief en de antwoorden komen van AI. Gebruik geen echte gegevens.";
      else noot.innerHTML = belTekst[2];
    }
    if (EIGEN && EIGEN.verberg) document.querySelectorAll(EIGEN.verberg).forEach(function (x) { x.hidden = chat; });
  }

  // ---- Na de chat: samenvatting met de hele chat eronder (alleen op een persoonlijke demopagina) ----
  var naKlok = null, naOver = -1, na = null, naKnop = null;
  function pad(n) { return String(n).padStart(2, "0"); }
  function maakNa() {
    na = document.createElement("div");
    na.className = "podium na-kaart dc-na";
    na.hidden = true;
    na.innerHTML =
      '<span class="podium-label mono">Na de chat</span>' +
      '<div class="brief" aria-live="polite"><div class="brief-kop"><i>H</i><div><strong>Samenvatting van Hugo</strong><small></small></div><span class="mono"></span></div>' +
      '<dl><div><dt>Klant</dt><dd data-v="klant"></dd></div><div><dt>Waarvoor</dt><dd data-v="waarvoor"></dd></div>' +
      '<div><dt>Afgesproken</dt><dd data-v="afgesproken"></dd></div><div data-rij="let_op"><dt>Let op</dt><dd data-v="let_op"></dd></div></dl>' +
      '<p class="brief-stand"></p><div class="dc-hele"><span>De hele chat</span><div class="dc-lijst" tabindex="0" aria-label="De hele chat"></div></div></div>' +
      '<div class="dc-na-knoppen"><button class="opnieuw" type="button" data-k="terug">Terug naar de chat</button>' +
      '<button class="opnieuw" type="button" data-k="nieuw">Opnieuw chatten</button></div>';
    podium.parentNode.insertBefore(na, podium.nextSibling);
    na.querySelector('[data-k="terug"]').addEventListener("click", function () {
      na.hidden = true; podium.hidden = false;
      stand(true);
      stroom.scrollTop = stroom.scrollHeight;
      if (!klaar && !window.matchMedia("(max-width:720px)").matches) veld.focus({ preventScroll: true });
    });
    na.querySelector('[data-k="nieuw"]').addEventListener("click", function () {
      na.hidden = true; podium.hidden = false;
      opnieuw(zaak);
      stand(true);
    });
  }
  function wegKnop() {
    if (naKnop) naKnop.remove();
    naKnop = null;
  }
  function toonKnop() {
    wegKnop();
    naKnop = document.createElement("button");
    naKnop.type = "button";
    naKnop.className = "dc-bekijk";
    naKnop.textContent = "Bekijk de samenvatting";
    var mijnId = id, mijnBeurt = beurt;
    naKnop.addEventListener("click", function () { toonNa(mijnId, mijnBeurt); });
    stroom.appendChild(naKnop);
    stroom.scrollTop = stroom.scrollHeight;
  }
  function naZet(naam, tekst, soort) {
    var dd = na.querySelector('[data-v="' + naam + '"]');
    dd.textContent = tekst;
    dd.className = soort || "";
  }
  function niet(t) { return !t || /^niet genoemd\.?$/i.test(t.trim()); }
  function planNa(over) {
    clearTimeout(naKlok);
    if (over < 0) return;
    naOver = over;
    naKlok = setTimeout(naTijd, Math.max(over + 1, 4) * 1000);   // na het laatste bericht nog even de tijd om te lezen
  }
  function naTijd() {
    if (bezig) { naKlok = setTimeout(naTijd, 2000); return; }   // er is net weer een bericht onderweg
    toonKnop();
  }
  function toonNa(mijnId, mijnBeurt) {
    if (!na) maakNa();
    var d = new Date();
    na.querySelector("small").textContent = "Chat op jullie website";
    na.querySelector(".brief-kop .mono").textContent = "Vandaag " + pad(d.getHours()) + ":" + pad(d.getMinutes());
    ["klant", "waarvoor", "afgesproken", "let_op"].forEach(function (k) { naZet(k, "…", "wacht"); });
    na.querySelector("dl").hidden = false;
    na.querySelector("[data-rij]").hidden = false;
    na.querySelector(".brief-stand").textContent = "Hugo zet de chat op een rij…";
    na.querySelector(".dc-hele").hidden = true;
    podium.hidden = true; na.hidden = false;
    var r = na.getBoundingClientRect();
    if (r.top < 72) scrollTo({ top: Math.max(0, r.top + scrollY - 84), behavior: "smooth" });
    haalNa(mijnId, mijnBeurt, Date.now());
  }
  function haalNa(mijnId, mijnBeurt, sinds) {
    if (mijnBeurt !== beurt) return;
    fetch(ADRES.replace(/bericht$/, "samenvatting/") + mijnId, { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) {
        if (mijnBeurt !== beurt) return;
        if (d.stand === "klaar") return naVul(d.samenvatting || {}, d);
        if (d.stand === "mislukt" || d.stand === "leeg" || Date.now() - sinds > 60000) return naMis(d);
        naKlok = setTimeout(function () { haalNa(mijnId, mijnBeurt, sinds); }, 1500);
      })
      .catch(function () { if (mijnBeurt === beurt) naMis(null); });
  }
  function naMis(d) {
    na.querySelector("dl").hidden = true;
    na.querySelector(".brief-stand").textContent = "De samenvatting lukte deze keer niet.";
    naHele(d);
  }
  function naVul(s, d) {
    var klant = niet(s.klant_naam) ? "" : s.klant_naam.trim(), nr = niet(s.klant_nummer) ? "" : s.klant_nummer.trim().replace(/ /g, "\u00a0");   // nummer niet afbreken
    naZet("klant", klant && nr ? klant + ", " + nr : klant ? klant + ", nummer niet genoemd" : nr ? "Naam niet genoemd, " + nr : "Niet genoemd", klant || nr ? "" : "niet");
    ["waarvoor", "afgesproken"].forEach(function (k) { naZet(k, niet(s[k]) ? "Niet genoemd" : s[k].trim(), niet(s[k]) ? "niet" : ""); });
    naZet("let_op", niet(s.let_op) ? "" : s.let_op.trim(), "let");
    na.querySelector("[data-rij]").hidden = niet(s.let_op);
    na.querySelector(".brief-stand").textContent = "";
    naHele(d);
  }
  function naHele(d) {
    var lijst = na.querySelector(".dc-lijst"), chat = (d && d.chat) || [];
    lijst.textContent = "";
    chat.forEach(function (x) {
      var p = document.createElement("p"), b = document.createElement("b");
      b.textContent = x.wie;
      p.appendChild(b);
      var t = document.createElement("span");
      t.textContent = x.tekst;
      p.appendChild(t);
      lijst.appendChild(p);
    });
    na.querySelector(".dc-hele").hidden = !chat.length;
    lijst.scrollTop = 0;
    if (d && d.begon) na.querySelector(".brief-kop .mono").textContent = "Vandaag " + d.begon.slice(11, 16);
  }

  wissel.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (b) stand(b.dataset.w === "chat");
  });
  document.addEventListener("click", function (e) {
    var k = e.target.closest && e.target.closest(".keuze[data-zaak], .kies-zaak[data-zaak], .bel-zaak[data-zaak]");
    if (k && ZAKEN[k.dataset.zaak]) {
      if (k.classList.contains("bel-zaak")) stand(false);
      if (k.dataset.zaak !== zaak || klaar) opnieuw(k.dataset.zaak);
    }
    var d = e.target.closest && e.target.closest("[data-demo-chat]");
    if (d) stand(true);   // de link zelf (#podium) scrollt naar de telefoon
    else if (e.target.closest && e.target.closest('a[href="#demo"]:not(.kies-zaak)')) stand(false);   // "Praat met Hugo"
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var tekst = veld.value.trim();
    if (!tekst || bezig || klaar) return;
    if (!id) id = nieuwId();
    clearTimeout(naKlok);
    wegKnop();   // de samenvatting is na dit bericht niet meer de nieuwste
    wegKeuzes();
    var mijn = beurt;
    veld.value = "";
    zetVol();
    regel("k", tekst);
    var wacht = regel("h wacht", "Typt…");
    bezig = true;
    stuur.disabled = true;
    var stop = new AbortController(), klok = setTimeout(function () { stop.abort(); }, 70000);
    fetch(ADRES, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat: id, zaak: zaak, tekst: tekst }),
      signal: stop.signal
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.antwoord) throw new Error("leeg");
        if (mijn !== beurt) return;   // intussen een andere zaak gekozen
        wacht.textContent = d.antwoord;
        if (EIGEN && typeof d.samenvatting_over === "number") naOver = d.samenvatting_over;
        if (!d.einde) toonKeuzes(d.keuzes);
        if (d.einde) { klaar = true; veld.disabled = true; veld.placeholder = "Deze chat is klaar"; zetVol(); }
      })
      .catch(function () { if (mijn === beurt) wacht.textContent = STORING; })
      .then(function () {
        clearTimeout(klok);
        if (mijn !== beurt) return;
        wacht.className = "h";
        bezig = false;
        stuur.disabled = klaar;
        if (EIGEN) planNa(naOver);
        stroom.scrollTop = stroom.scrollHeight;
        if (!klaar && !window.matchMedia("(max-width:720px)").matches) veld.focus({ preventScroll: true });
      });
  });

  opnieuw(zaak);
  if (location.hash === "#chat") stand(true);
})();
