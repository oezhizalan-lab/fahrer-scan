// Einstellungen der Fahrer-Scan-App. Nur diese Datei muss angepasst werden.
window.FSA_CONFIG = {
  // Leer lassen = Demo-Modus (alles bleibt nur in diesem Browser, zum Ausprobieren).
  // Für den echten Betrieb aus Supabase > Project Settings > API eintragen:
  SUPABASE_URL: "https://zonivhyjuadiuqbgbfnw.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_KuMMddTiCatv5Ib7gfjcwQ_FUpgconT",   // öffentlicher Schlüssel, darf in der App stehen

  // Postleitzahlen der Inselkunden. Deren Lieferscheine werden bei
  // Nordfriesland Logistik in Niebüll übergeben (Übergabe-QR), nicht beim Kunden.
  INSEL_PLZ: ["25980", "25992", "25996", "25997", "25999", // Sylt
              "25938",                                      // Föhr
              "25946",                                      // Amrum
              "25849", "25859", "25869"],                   // Pellworm, Hooge, Gröde

  // Touren, aus denen der Fahrer morgens wählt
  TOUREN: ["NF 1", "NF 2", "Süd", "Angeln 1", "Angeln 2"],

  // Übergabepunkt für die Inselkunden (Übergabe-QR hängt dort)
  UEBERGABE: { name: "Nordfriesland Logistik", adresse: "Nordfriesland Logistik, Niebüll" },

  // Gründe, die der Fahrer antippen kann
  GRUENDE: ["Falsch geladen", "Kunde geschlossen", "Sonstiges"],

  // Tourenfarben (wie in der Tourenplanung)
  TOUR_FARBEN: { "NF": "#b91c1c", "SÜD": "#1d4ed8", "SUED": "#1d4ed8", "ANGELN": "#4b5563" },

  // Zwei Kunden-Scans eines Fahrers bei verschiedenen Kunden innerhalb dieser
  // Minuten gelten in der Übersicht als "auffällig".
  AUFFAELLIG_MINUTEN: 2
};
