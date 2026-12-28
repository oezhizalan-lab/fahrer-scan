// Verbindung zur Datenbank (Supabase) – im Demo-Modus alles im Browser (localStorage).
(function () {
  const C = window.FSA_CONFIG || {};
  const DEMO = !C.SUPABASE_URL || !C.SUPABASE_ANON_KEY;
  const DEMO_KEY = "fsa_demo_db";
  const DEMO_FAHRER = ["Axel Tiefmann", "Denis Hedrich", "Dieter", "Hans Joachim Klein", "Klaus Bellmann",
    "Max Bellmann", "Peer Jessen", "Sascha Ostendorf"].map((n, i) => ({ id: i + 1, name: n, rolle: "fahrer" }))
    .concat([{ id: 101, name: "Lager", rolle: "lager" }, { id: 102, name: "Verkauf", rolle: "verkauf" }]);
  // Demo: alle Fahrer haben den Startcode 1234 und legen danach ein eigenes Passwort fest.
  function demoPw() {
    try { return JSON.parse(localStorage.getItem("fsa_demo_pw")) || {}; } catch (e) { return {}; }
  }
  function demoEintrag(id) { return id > 100 ? { pw: "", muss: false } : (demoPw()[id] || { pw: "1234", muss: true }); }

  // Demo-Kundenliste: Kunden und Nummern aus der Touren-Änderungsliste, ohne Straßen.
  // PLZ für die km-Schätzung. KFZ Technik Lorenz (Süd) zeigt die Warnung „falsche Tour“.
  const DEMO_KUNDEN = [
    ["100303","Neumann & Ebsen","","24983","Handewitt","NF 2"],
    ["100873","Autoeck Weiche GmbH","","24941","Flensburg","NF 2"],
    ["101338","AutoXpert Technik GmbH","","24941","Flensburg","NF 2"],
    ["100503","Autohaus Fräter GmbH","","24941","Flensburg","NF 2"],
    ["100973","Auto Jessen","","24941","Flensburg","NF 2"],
    ["100665","H3 meine Autowerkstatt","","25850","Behrendorf","NF 2"],
    ["101606","Sylter Autoklinik","","25980","Sylt","NF 2"],
    ["101494","KFZ Technik Lorenz","","24866","Busdorf","Süd"]
  ].map(([kundennummer,name,strasse,plz,ort,tour]) => ({kundennummer,name,strasse,plz,ort,tour}));
  function demoKunden() {
    try { return JSON.parse(localStorage.getItem("fsa_demo_kunden")) || DEMO_KUNDEN; } catch (e) { return DEMO_KUNDEN; }
  }

  function demoGeo() { try { return JSON.parse(localStorage.getItem("fsa_demo_geo")) || {}; } catch (e) { return {}; } }
  // gleicher Schlüssel wie public.geo_schluessel in der Datenbank
  function geoSchluessel(k) { const t = v => String(v == null ? "" : v).trim().toLowerCase(); return t(k.strasse) + "|" + t(k.plz) + "|" + t(k.ort); }

  function demoFahrzeuge() {
    try { return JSON.parse(localStorage.getItem("fsa_demo_fz")) || [{ id: 1, name: "Caddy 1", aktiv: true }, { id: 2, name: "Caddy 2", aktiv: true }, { id: 3, name: "Sprinter", aktiv: true }]; }
    catch (e) { return []; }
  }

  // Demo: fehlende Artikel aus den Demo-Scans nachbilden (wie der Trigger in der Datenbank)
  function demoFehl(nurOffen) {
    const ls = demoLs(), m = {}, ex = JSON.parse(localStorage.getItem("fsa_demo_fehl_buero") || "{}");
    demoDb().scans.slice().sort((a, b) => a.zeit < b.zeit ? -1 : 1).forEach(s => {
      if ((s.art !== "artikel_grund" && s.art !== "nachgeliefert") || s.position == null) return;
      const b = String(s.belegnummer || "").replace(/\D/g, ""), k = b + "|" + s.position;
      if (s.art === "artikel_grund") {
        if (!s.grund || !(s.menge > 0)) { if (m[k] && m[k].status === "offen") delete m[k]; return; }
        const p = ((ls[b] || {}).positionen || []).find(x => x.pos === s.position) || {};
        m[k] = { id: Object.keys(m).length + 1, beleg: s.belegnummer, beleg_norm: b, kd: s.kundennummer, name: (demoKunden().find(x => x.kundennummer === s.kundennummer) || {}).name,
          pos: s.position, menge: s.menge, menge_start: s.menge, grund: s.grund, grund_text: s.grund_text, fahrer_id: s.fahrer_id, erstellt: s.zeit, status: "offen",
          tour: (ls[b] || {}).tour || "", nummer: p.nummer, hersteller: p.hersteller, bezeichnung: p.bezeichnung, lagerort: p.lagerort, eans: p.eans || [], artikel: s.artikel };
      } else if (m[k]) {
        m[k].menge = Math.max(0, m[k].menge - s.menge);
        if (m[k].menge <= 0) { m[k].status = "nachgeliefert"; m[k].erledigt = s.zeit; m[k].erledigt_von = "Fahrer"; } else { m[k].status = "offen"; m[k].erledigt = null; }
      }
    });
    Object.values(m).forEach(f => { const e = ex[f.id]; if (!e) return;
      if (e.aktion === "menge") { f.menge = e.menge; if (!(e.menge > 0)) { f.status = "nachgeliefert"; f.erledigt_von = "Büro"; } }
      else if (e.aktion === "offen") { f.status = "offen"; } else { f.status = e.aktion; f.erledigt = new Date().toISOString(); f.erledigt_von = "Büro"; } });
    const zu = new Set(demoDb().scans.filter(s => s.art === "ls" && s.ergebnis === "ok").map(s => String(s.belegnummer || "").replace(/\D/g, "")));
    Object.values(m).forEach(f => { f.zugestellt = zu.has(f.beleg_norm); });
    return Object.values(m).filter(f => !nurOffen || f.status === "offen");
  }
  function demoLs() { try { return JSON.parse(localStorage.getItem("fsa_demo_ls")) || {}; } catch (e) { return {}; } }
  function normNr(t) { return String(t || "").toUpperCase().replace(/[^0-9A-Z]/g, ""); }
  function demoDb() {
    try { return JSON.parse(localStorage.getItem(DEMO_KEY)) || { scans: [] }; }
    catch (e) { return { scans: [] }; }
  }
  function demoSave(db) { localStorage.setItem(DEMO_KEY, JSON.stringify(db)); }

  // Neue Supabase-Projekte haben einen "publishable key" (sb_publishable_…), ältere einen anon-Schlüssel (eyJ…).
  // Als "Authorization" darf nur ein echtes Login-Token (JWT) mitgeschickt werden.
  function kopf(token, extra) {
    const h = Object.assign({ "apikey": C.SUPABASE_ANON_KEY }, extra || {});
    const t = token && token !== "demo" ? token : (/^eyJ/.test(C.SUPABASE_ANON_KEY) ? C.SUPABASE_ANON_KEY : null);
    if (t) h["Authorization"] = "Bearer " + t;
    return h;
  }

  async function rpc(name, body, token) {
    const r = await fetch(C.SUPABASE_URL.replace(/\/$/, "") + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: kopf(token, { "Content-Type": "application/json" }),
      body: JSON.stringify(body || {})
    });
    if (!r.ok) {
      let msg = "Fehler " + r.status;
      try { const j = await r.json(); msg = j.message || msg; } catch (e) {}
      const err = new Error(msg); err.status = r.status; throw err;
    }
    return r.json();
  }

  async function rest(path, token) {
    const r = await fetch(C.SUPABASE_URL.replace(/\/$/, "") + "/rest/v1/" + path, {
      headers: kopf(token)
    });
    if (!r.ok) { const e = new Error("Fehler " + r.status); e.status = r.status; throw e; }
    return r.json();
  }

  window.fsaApi = {
    demo: DEMO,

    async fahrerListe() {
      if (DEMO) return DEMO_FAHRER.map(f => Object.assign({}, f, { muss_aendern: demoEintrag(f.id).muss }));
      return rpc("fahrer_liste");
    },

    async pinPruefen(id, pin) {
      if (DEMO) return demoEintrag(id).pw === pin;
      return rpc("fahrer_pruefen", { p_id: id, p_pin: pin });
    },

    // Eigenes Passwort festlegen (mit Startcode oder altem Passwort). true = gespeichert.
    async passwortAendern(id, alt, neu) {
      if (DEMO) {
        if (!/^\d{4}$/.test(neu)) throw new Error("Bitte genau 4 Ziffern");
        if (demoEintrag(id).pw !== alt) return false;
        const pw = demoPw(); pw[id] = { pw: neu, muss: false };
        localStorage.setItem("fsa_demo_pw", JSON.stringify(pw)); return true;
      }
      return rpc("fahrer_passwort_aendern", { p_id: id, p_alt: alt, p_neu: neu });
    },

    // scans: Liste von Scan-Objekten. Gibt Anzahl gespeicherter zurück, wirft bei Fehler.
    async scansSpeichern(id, pin, scans) {
      if (DEMO) {
        if (demoEintrag(id).pw !== pin) throw new Error("PIN falsch");
        const db = demoDb();
        const vorhanden = new Set(db.scans.map(s => s.client_id));
        let n = 0;
        scans.forEach(s => {
          if (vorhanden.has(s.client_id)) return;
          db.scans.push(Object.assign({}, s, { fahrer_id: id, empfangen: new Date().toISOString() }));
          n++;
        });
        demoSave(db);
        return n;
      }
      return rpc("scans_speichern", { p_id: id, p_pin: pin, p_scans: scans });
    },

    // Heute gedruckte Tour-LS, die noch niemand gepackt hat (Gegenprüfung beim Losfahren)
    async offeneLs(id, pin) {
      if (DEMO) {
        const sc = demoDb().scans.filter(x => x.art === "beladen").map(x => String(x.belegnummer).replace(/\D/g, ""));
        return Object.values(demoLs()).filter(l => l.tour && !/abhol/i.test(l.tour) && sc.indexOf(String(l.belegnummer).replace(/\D/g, "")) < 0);
      }
      return rpc("offene_ls", { p_id: id, p_pin: pin });
    },

    // Artikel eines Lieferscheins (vom Leseprogramm eingelesen); null = noch nicht da
    // Offene fehlende Artikel (für „Fehlende Artikel scannen“ und neu gedruckte LS)
    async fehlartikelOffen(id, pin) {
      if (DEMO) return demoFehl(true);
      return rpc("fehlartikel_offen", { p_id: id, p_pin: pin });
    },
    async bueroFehlartikel(token, tage) {
      if (DEMO) return demoFehl(false);
      return rpc("buero_fehlartikel", { p_tage: tage || 30 }, token);
    },
    async bueroFehlartikelAendern(token, id, aktion, menge) {
      if (DEMO) {
        const ex = JSON.parse(localStorage.getItem("fsa_demo_fehl_buero") || "{}"); ex[id] = { aktion, menge }; localStorage.setItem("fsa_demo_fehl_buero", JSON.stringify(ex)); return aktion;
      }
      return rpc("buero_fehlartikel_aendern", { p_id: id, p_aktion: aktion, p_menge: menge == null ? null : menge }, token);
    },
    async lsPositionen(id, pin, beleg) {
      if (DEMO) {
        if (demoEintrag(id).pw !== pin) throw new Error("PIN falsch");
        const ls = demoLs()[String(beleg).replace(/\D/g, "")];
        if (!ls) return null;
        const gel = demoDb().scans.filter(s => s.art === "ean_lernen");
        const gepr = demoDb().scans.some(s => (s.art === "artikel" || s.art === "artikel_grund") && String(s.belegnummer).replace(/\D/g, "") === String(beleg).replace(/\D/g, ""));
        return Object.assign({}, ls, { geprueft: gepr, positionen: ls.positionen.map(p => Object.assign({}, p, {
          eans: Array.from(new Set((p.eans || []).concat(gel.filter(g => (g.artikel || "").split("|")[1] && normNr((g.artikel || "").split("|")[1]) === p.nummer_norm).map(g => g.ean)))) })) });
      }
      return rpc("ls_positionen", { p_id: id, p_pin: pin, p_beleg: String(beleg) });
    },

    async kundenListe(id, pin) {
      if (DEMO) {
        if (demoEintrag(id).pw !== pin) throw new Error("PIN falsch");
        const geo = demoGeo();
        const mitQr = new Set(demoDb().scans.filter(s => s.art === "kunde" && !s.manuell).map(s => String(s.kundennummer)));
        return demoKunden().map(k => { const g = geo[k.kundennummer]; const ok = g && g.adresse === geoSchluessel(k);
          return Object.assign({}, k, { lat: ok ? g.lat : null, lng: ok ? g.lng : null, qr: mitQr.has(String(k.kundennummer)) }); });
      }
      // Supabase liefert höchstens 1000 Zeilen pro Abruf, deshalb seitenweise
      const alle = [];
      for (let off = 0; off < 100000; off += 1000) {
        const teil = await rpc("kunden_liste?order=kundennummer&limit=1000&offset=" + off, { p_id: id, p_pin: pin });
        alle.push.apply(alle, teil); if (teil.length < 1000) break;
      }
      return alle;
    },

    // Fahrzeuge mit letztem bekannten km-Stand (für das Einchecken)
    async fahrzeugListe(id, pin) {
      if (DEMO) {
        if (demoEintrag(id).pw !== pin) throw new Error("PIN falsch");
        const ci = demoDb().scans.filter(s => s.art === "checkin" && s.km_stand != null).sort((a, b) => a.zeit < b.zeit ? 1 : -1);
        return demoFahrzeuge().filter(f => f.aktiv).map(f => ({ name: f.name, letzter_km: (ci.find(s => s.fahrzeug === f.name) || {}).km_stand ?? null }));
      }
      return rpc("fahrzeug_liste", { p_id: id, p_pin: pin });
    },

    // ---- Büro ----
    async bueroFahrzeuge(token) {
      if (DEMO) return demoFahrzeuge();
      try { return await rest("fahrzeuge?select=id,name,aktiv,tuev_bis,inspektion_km&order=name", token); }
      catch (e) { return rest("fahrzeuge?select=id,name,aktiv&order=name", token); }
    },
    async bueroWartungSpeichern(token, id, tuevBis, inspektionKm) {
      if (DEMO) {
        const l = demoFahrzeuge();
        l.forEach(f => { if (f.id === id) { f.tuev_bis = tuevBis; f.inspektion_km = inspektionKm; } });
        localStorage.setItem("fsa_demo_fz", JSON.stringify(l)); return 1;
      }
      return rpc("fahrzeug_wartung_speichern", { p_id: id, p_tuev_bis: tuevBis, p_inspektion_km: inspektionKm }, token);
    },
    async bueroFahrzeugSpeichern(token, id, name, aktiv) {
      if (DEMO) {
        const l = demoFahrzeuge();
        if (id == null) l.push({ id: Date.now(), name: name, aktiv: aktiv !== false });
        else l.forEach(f => { if (f.id === id) { f.name = name; f.aktiv = aktiv !== false; } });
        localStorage.setItem("fsa_demo_fz", JSON.stringify(l)); return 1;
      }
      return rpc("fahrzeug_speichern", { p_id: id, p_name: name, p_aktiv: aktiv !== false }, token);
    },
    // Alle Eincheck-Scans (km-Stände) der letzten 13 Monate, unabhängig vom gewählten Zeitraum
    async bueroCheckins(token) {
      if (DEMO) return demoDb().scans.filter(s => s.art === "checkin");
      const ab = new Date(Date.now() - 400 * 86400000).toISOString(), alle = [];
      for (let off = 0; off < 50000; off += 1000) {
        const teil = await rest("scans?select=zeit,fahrer_id,fahrzeug,km_stand,tour&art=eq.checkin&zeit=gte." + encodeURIComponent(ab) +
          "&order=zeit.asc&limit=1000&offset=" + off, token);
        alle.push.apply(alle, teil); if (teil.length < 1000) break;
      }
      return alle;
    },

    async bueroKunden(token) {
      if (DEMO) return demoKunden();
      const alle = [];
      for (let off = 0; off < 100000; off += 1000) {
        const teil = await rest("kunden?select=*&order=kundennummer&limit=1000&offset=" + off, token);
        alle.push.apply(alle, teil); if (teil.length < 1000) break;
      }
      return alle;
    },

    geoSchluessel: geoSchluessel,
    async bueroGeo(token) {
      if (DEMO) return Object.values(demoGeo());
      const alle = [];
      for (let off = 0; off < 100000; off += 1000) {
        const teil = await rest("kunden_geo?select=kundennummer,adresse,lat,lng,genau&order=kundennummer&limit=1000&offset=" + off, token);
        alle.push.apply(alle, teil); if (teil.length < 1000) break;
      }
      return alle;
    },
    async bueroGeoSpeichern(token, liste) {
      if (DEMO) { const g = demoGeo(); liste.forEach(x => g[x.kundennummer] = x); localStorage.setItem("fsa_demo_geo", JSON.stringify(g)); return liste.length; }
      return rpc("geo_speichern", { p_liste: liste }, token);
    },

    async bueroKundenImport(token, liste) {
      if (DEMO) { localStorage.setItem("fsa_demo_kunden", JSON.stringify(liste)); return liste.length; }
      return rpc("kunden_importieren", { p_liste: liste }, token);
    },

    async bueroLogin(email, passwort) {
      if (DEMO) return { token: "demo", email: email || "demo" };
      const r = await fetch(C.SUPABASE_URL.replace(/\/$/, "") + "/auth/v1/token?grant_type=password", {
        method: "POST",
        headers: { "apikey": C.SUPABASE_ANON_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ email: email, password: passwort })
      });
      if (!r.ok) throw new Error("Anmeldung fehlgeschlagen");
      const j = await r.json();
      return { token: j.access_token, email: email, ablauf: Date.now() + (j.expires_in || 3600) * 1000 };
    },

    // Scans im Zeitraum [von, bis) als ISO-Zeiten
    // Nur die Scans, die für die Tour-Auswertung zählen (ohne Artikel-Scans), seitenweise
    async bueroTourScans(token, vonIso, bisIso) {
      const arten = ["beladen", "kunde", "uebergabe", "ls", "nicht_zugestellt"];
      if (DEMO) return demoDb().scans.filter(s => s.zeit >= vonIso && s.zeit < bisIso && arten.indexOf(s.art) >= 0);
      const alle = [];
      for (let off = 0; off < 200000; off += 1000) {
        const teil = await rest("scans?select=zeit,fahrer_id,art,tour,abfahrt,kundennummer,belegnummer,ergebnis&art=in.(" + arten.join(",") + ")&zeit=gte." + encodeURIComponent(vonIso) +
          "&zeit=lt." + encodeURIComponent(bisIso) + "&order=zeit.asc&limit=1000&offset=" + off, token);
        alle.push.apply(alle, teil);
        if (teil.length < 1000) break;
      }
      return alle;
    },
    async bueroScans(token, vonIso, bisIso) {
      if (DEMO) {
        return demoDb().scans.filter(s => s.zeit >= vonIso && s.zeit < bisIso)
          .sort((a, b) => a.zeit < b.zeit ? 1 : -1);
      }
      const alle = [];
      for (let off = 0; off < 50000; off += 1000) {
        const teil = await rest("scans?select=*&zeit=gte." + encodeURIComponent(vonIso) +
          "&zeit=lt." + encodeURIComponent(bisIso) + "&order=zeit.desc&limit=1000&offset=" + off, token);
        alle.push.apply(alle, teil);
        if (teil.length < 1000) break;
      }
      return alle;
    },

    async bueroLetzteLieferung(token) {
      if (DEMO) {
        const m = {};
        demoDb().scans.filter(s => s.art === "ls" && s.ergebnis === "ok" && s.kundennummer)
          .forEach(s => { if (!m[s.kundennummer] || m[s.kundennummer].zeit < s.zeit) m[s.kundennummer] = s; });
        return Object.values(m);
      }
      return rest("letzte_lieferung?select=*&order=zeit.desc&limit=5000", token);
    },

    async bueroLsPositionen(token, vonIso, bisIso) {
      if (DEMO) return Object.values(demoLs()).map(l => Object.assign({ beleg_norm: String(l.belegnummer).replace(/\D/g, "") }, l));
      try { return await rpc("buero_ls_positionen", { p_von: vonIso, p_bis: bisIso }, token); }
      catch (e) { return []; }   // vor dem Einspielen der Datenbank-Erweiterung
    },
    async bueroGegenpruefung(token, vonIso, bisIso) {
      if (DEMO) {
        const sc = demoDb().scans.filter(x => x.art === "beladen");
        return Object.values(demoLs()).filter(l => l.tour && !/abhol/i.test(l.tour)).map(l => {
          const b = String(l.belegnummer).replace(/\D/g, ""), p = sc.filter(x => String(x.belegnummer).replace(/\D/g, "") === b).sort((x, y) => x.zeit < y.zeit ? -1 : 1)[0];
          return Object.assign({ beleg_norm: b, lieferdatum: new Date().toISOString().slice(0, 10), eingelesen: new Date().toISOString() }, l, p ? { gepackt_von: p.fahrer_id, gepackt_um: p.zeit } : {});
        });
      }
      try { return await rpc("buero_gegenpruefung", { p_von: vonIso, p_bis: bisIso }, token); }
      catch (e) { return null; }   // vor dem Einspielen der Gegenprüfung
    },
    async bueroLeserStatus(token) {
      if (DEMO) { try { return JSON.parse(localStorage.getItem("fsa_demo_leser")) || { eingerichtet: false }; } catch (e) { return { eingerichtet: false }; } }
      return rpc("buero_leser_status", {}, token);
    },
    async bueroLeserSchluessel(token) {
      if (DEMO) { const k = "sdl_demo" + Math.random().toString(16).slice(2); localStorage.setItem("fsa_demo_leser", JSON.stringify({ eingerichtet: true, erzeugt: new Date().toISOString() })); return k; }
      return rpc("leser_schluessel_neu", {}, token);
    },

    async bueroFahrer(token) {
      if (DEMO) return DEMO_FAHRER;
      try { return await rest("fahrer?select=id,name,rolle", token); }
      catch (e) { return rest("fahrer?select=id,name", token); }   // vor der Erweiterung um Pack-Zugänge
    }
  };
})();
