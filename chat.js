/* Chat op hugoai.nl. Bouwt zichzelf op; de pagina heeft alleen chat.css en dit bestand nodig.
   window.HUGO_CHAT_ADRES = waar de berichten heen gaan. Antwoorden worden alleen als platte tekst getoond. */
(function () {
  var ADRES = window.HUGO_CHAT_ADRES || "https://demo.hugoai.nl/chat/bericht";
  var PRIVACY = window.HUGO_CHAT_PRIVACY || "privacy.html";
  var AVATAR = window.HUGO_CHAT_AVATAR || "avatars/1-gezicht.svg";
  var VRAGEN = ["Wat kost Hugo?", "Ik wil een demo aanvragen"];
  var BEGIN = "Hoi, ik ben Hugo, de AI-assistent van HugoAI. Stel gerust je vraag of vraag een demo aan.";
  var STORING = "Het lukt nu even niet. Probeer het opnieuw of mail naar hugo@hugoai.nl.";

  function icoon(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; }
  var c = document.createElement("div");
  c.id = "hugochat";
  c.innerHTML =
    '<section class="hc-vak" aria-label="Chat met Hugo, de AI-assistent van HugoAI">' +
      '<div class="hc-kop"><img class="hc-avatar" alt=""><div><strong>Hugo</strong><small>AI-assistent van HugoAI</small></div>' +
        '<div class="hc-knoppen">' +
          '<button type="button" class="hc-groter" aria-label="Groter maken" title="Groter">' + icoon("M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7") + '</button>' +
          '<button type="button" class="hc-kleiner" aria-label="Kleiner maken" title="Kleiner">' + icoon("M20 10h-6V4M14 10l7-7M4 14h6v6M10 14l-7 7") + '</button>' +
          '<button type="button" class="hc-sluit" aria-label="Sluiten" title="Sluiten">' + icoon("M6 6l12 12M18 6L6 18") + '</button>' +
        '</div></div>' +
      '<div class="hc-stroom" aria-live="polite"></div>' +
      '<div class="hc-vragen"></div>' +
      '<form><input type="text" aria-label="Je vraag" placeholder="Stel een vraag over HugoAI" autocomplete="off" maxlength="600">' +
        '<button type="submit" aria-label="Versturen">' + icoon("M5 12h14M13 6l6 6-6 6") + '</button></form>' +
      '<p class="hc-noot">Antwoorden komen van AI. <a>Privacy</a></p>' +
    '</section>' +
    '<button type="button" class="knop hc-open">Stel een vraag</button>';
  document.body.appendChild(c);

  function $(s) { return c.querySelector(s); }
  var stroom = $(".hc-stroom"), vragen = $(".hc-vragen"), form = $("form"), veld = $("input"),
      stuur = form.querySelector("button"), open = $(".hc-open"), terug = "klein",
      mobiel = window.matchMedia("(max-width:720px)"), id = "", bezig = false, klaar = false;
  $(".hc-noot a").href = PRIVACY;
  $(".hc-avatar").src = AVATAR;

  function stand(s, focus) {
    if (s === "dicht") terug = c.dataset.stand || "klein";
    c.dataset.stand = s;
    stroom.scrollTop = stroom.scrollHeight;
    if (focus) focus.focus();
  }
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
  function vraag(tekst) {
    if (!tekst || bezig || klaar) return;
    if (!id) id = nieuwId();
    stand("groot");
    vragen.hidden = true;
    regel("k", tekst);
    var wacht = regel("h wacht", "Typt…");
    bezig = true;
    stuur.disabled = true;
    var stop = new AbortController(), klok = setTimeout(function () { stop.abort(); }, 70000);
    fetch(ADRES, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat: id, tekst: tekst }),
      signal: stop.signal
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.antwoord) throw new Error("leeg");
        wacht.textContent = d.antwoord;
        if (d.einde) { klaar = true; veld.disabled = true; veld.placeholder = "Dit gesprek is klaar"; }
      })
      .catch(function () { wacht.textContent = STORING; })
      .then(function () {
        clearTimeout(klok);
        wacht.className = "h";
        bezig = false;
        stuur.disabled = klaar;
        stroom.scrollTop = stroom.scrollHeight;
        // op een telefoon niet zelf het toetsenbord openen
        if (!klaar && !mobiel.matches && c.dataset.stand === "groot") veld.focus();
      });
  }

  regel("h", BEGIN);
  VRAGEN.forEach(function (t) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = t;
    b.addEventListener("click", function () { vraag(t); });
    vragen.appendChild(b);
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var t = veld.value.trim();
    if (!t || bezig || klaar) return;
    veld.value = "";
    vraag(t);
  });
  $(".hc-groter").addEventListener("click", function () { stand("groot", mobiel.matches ? $(".hc-kleiner") : veld); });
  $(".hc-kleiner").addEventListener("click", function () { stand("klein", $(".hc-groter")); });
  $(".hc-sluit").addEventListener("click", function () { stand("dicht", open); });
  open.addEventListener("click", function () { stand(mobiel.matches ? "groot" : terug, $(".hc-sluit")); });
  c.addEventListener("keydown", function (e) { if (e.key === "Escape" && c.dataset.stand !== "dicht") stand("dicht", open); });

  // komt de live demo of het formulier in beeld, dan gaat de kleine kaart dicht: anders valt hij eroverheen
  var vakken = ["demo", "aanvragen"].map(function (n) { return document.getElementById(n); }).filter(Boolean), inBeeld = [];
  if (vakken.length && "IntersectionObserver" in window) {
    var kijk = new IntersectionObserver(function (r) {
      r.forEach(function (x) {
        inBeeld = inBeeld.filter(function (v) { return v !== x.target; });
        if (x.isIntersecting) inBeeld.push(x.target);
      });
      c.classList.toggle("bij-demo", inBeeld.length > 0);
      if (inBeeld.length && c.dataset.stand === "klein") stand("dicht");
    }, { threshold: 0.25 });
    vakken.forEach(function (v) { kijk.observe(v); });
  }

  // op de telefoon dicht beginnen: anders valt de kaart over de knoppen van de pagina
  c.dataset.stand = mobiel.matches ? "dicht" : "klein";
})();
