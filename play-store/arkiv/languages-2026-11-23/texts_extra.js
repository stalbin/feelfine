// Extra språk för FEEL/FINE: svenska, danska, norska (bokmål) och finska.
// Samma struktur som T i index.js.
const APP = "FEEL/FINE";

module.exports = {
  sv: {
    reqSubject: (s) => `${APP}: vill du få varningar om ${s}?`,
    reqBody: (s, yes, no) =>
      `Hej!\n\n` +
      `${s} har angett din mejladress i appen ${APP}. Om ${s} inte checkar in i appen före ett valt klockslag kan appen skicka ett varningsmejl till dig, så att du kan höra av dig och se att allt är bra.\n\n` +
      `Vill du få sådana varningar?\n\n` +
      `Ja, jag godkänner:\n${yes}\n\n` +
      `Nej tack:\n${no}\n\n` +
      `Länkarna gäller i 7 dagar. Känner du inte igen detta kan du ignorera mejlet. Du får då inga varningar.\n\n— ${APP}`,
    warnSubject: `${APP}: ingen incheckning idag`,
    warnBody: (hh, mm, stop) =>
      `Hej!\n\n` +
      `Den som lagt in din mejladress i appen ${APP} har inte checkat in före klockan ${hh}:${mm} idag.\n\n` +
      `Du kan behöva höra av dig för att se att allt är bra.\n\n` +
      `Vill du inte få fler varningar? Använd den här länken:\n${stop}\n\n— ${APP}`,
    reminderBody: (hh, mm) => `Glöm inte att checka in före ${hh}:${mm}.`,
    confirm: {
      title: "Vill du få varningar?",
      body: `Du har blivit angiven som mottagare av varningsmejl i appen ${APP}. Du får bara ett mejl om personen inte checkat in i tid.`,
      button: "Ja, jag godkänner",
      done: "Tack! Du kan nu få varningsmejl.",
    },
    decline: {
      title: "Tacka nej till varningar",
      body: `Du kommer inte att få några varningsmejl från ${APP} för den här adressen.`,
      button: "Nej tack, skicka inga varningar",
      done: "Klart. Du får inga varningar.",
    },
    stop: {
      title: "Sluta få varningar",
      body: `Du slutar få varningsmejl från ${APP} för den här adressen.`,
      button: "Sluta skicka varningar",
      done: "Klart. Du får inga fler varningar.",
    },
    invalidTitle: "Ogiltig länk",
    invalidBody: "Länken är ogiltig.",
    expiredTitle: "Länken har gått ut",
    expiredBody: "Be avsändaren lägga till din adress igen.",
    goneTitle: "Länken gäller inte längre",
    goneBody: "Kontot finns inte längre.",
    changedTitle: "Länken gäller inte längre",
    changedBody: "Mottagaren har ändrats sedan mejlet skickades.",
    close: "Du kan stänga den här sidan.",
  },
  da: {
    reqSubject: (s) => `${APP}: vil du modtage advarsler om ${s}?`,
    reqBody: (s, yes, no) =>
      `Hej!\n\n` +
      `${s} har angivet din mailadresse i appen ${APP}. Hvis ${s} ikke tjekker ind i appen inden et valgt tidspunkt, kan appen sende en advarselsmail til dig, så du kan kontakte vedkommende og sikre dig, at alt er i orden.\n\n` +
      `Vil du modtage den slags advarsler?\n\n` +
      `Ja, jeg godkender:\n${yes}\n\n` +
      `Nej tak:\n${no}\n\n` +
      `Linkene er gyldige i 7 dage. Hvis du ikke genkender dette, kan du ignorere mailen. Du modtager så ingen advarsler.\n\n— ${APP}`,
    warnSubject: `${APP}: ingen indtjekning i dag`,
    warnBody: (hh, mm, stop) =>
      `Hej!\n\n` +
      `Den person, der har angivet din mailadresse i appen ${APP}, har ikke tjekket ind inden kl. ${hh}:${mm} i dag.\n\n` +
      `Du vil måske kontakte vedkommende for at sikre dig, at alt er i orden.\n\n` +
      `Vil du ikke modtage flere advarsler? Brug dette link:\n${stop}\n\n— ${APP}`,
    reminderBody: (hh, mm) => `Glem ikke at tjekke ind inden kl. ${hh}:${mm}.`,
    confirm: {
      title: "Vil du modtage advarsler?",
      body: `Du er angivet som modtager af advarselsmails i appen ${APP}. Du modtager kun en mail, hvis personen ikke har tjekket ind i tide.`,
      button: "Ja, jeg godkender",
      done: "Tak! Du kan nu modtage advarselsmails.",
    },
    decline: {
      title: "Afvis advarsler",
      body: `Du modtager ingen advarselsmails fra ${APP} til denne adresse.`,
      button: "Nej tak, send ikke advarsler",
      done: "Færdig. Du modtager ingen advarsler.",
    },
    stop: {
      title: "Modtag ikke flere advarsler",
      body: `Du holder op med at modtage advarselsmails fra ${APP} til denne adresse.`,
      button: "Stop med at sende advarsler",
      done: "Færdig. Du modtager ikke flere advarsler.",
    },
    invalidTitle: "Ugyldigt link",
    invalidBody: "Linket er ugyldigt.",
    expiredTitle: "Linket er udløbet",
    expiredBody: "Bed afsenderen om at tilføje din adresse igen.",
    goneTitle: "Linket er ikke længere gyldigt",
    goneBody: "Kontoen findes ikke længere.",
    changedTitle: "Linket er ikke længere gyldigt",
    changedBody: "Modtageren er ændret, siden mailen blev sendt.",
    close: "Du kan lukke denne side.",
  },
  no: {
    reqSubject: (s) => `${APP}: vil du motta varsler om ${s}?`,
    reqBody: (s, yes, no) =>
      `Hei!\n\n` +
      `${s} har oppgitt e-postadressen din i appen ${APP}. Hvis ${s} ikke sjekker inn i appen før et valgt tidspunkt, kan appen sende en varsel-e-post til deg, slik at du kan ta kontakt og forsikre deg om at alt er bra.\n\n` +
      `Vil du motta slike varsler?\n\n` +
      `Ja, jeg godkjenner:\n${yes}\n\n` +
      `Nei takk:\n${no}\n\n` +
      `Lenkene er gyldige i 7 dager. Hvis du ikke kjenner igjen dette, kan du ignorere e-posten. Du får da ingen varsler.\n\n— ${APP}`,
    warnSubject: `${APP}: ingen innsjekking i dag`,
    warnBody: (hh, mm, stop) =>
      `Hei!\n\n` +
      `Personen som har oppgitt e-postadressen din i appen ${APP}, har ikke sjekket inn før kl. ${hh}:${mm} i dag.\n\n` +
      `Du vil kanskje ta kontakt for å forsikre deg om at alt er bra.\n\n` +
      `Vil du ikke ha flere varsler? Bruk denne lenken:\n${stop}\n\n— ${APP}`,
    reminderBody: (hh, mm) => `Ikke glem å sjekke inn før kl. ${hh}:${mm}.`,
    confirm: {
      title: "Vil du motta varsler?",
      body: `Du er oppgitt som mottaker av varsel-e-poster i appen ${APP}. Du får bare en e-post hvis personen ikke har sjekket inn i tide.`,
      button: "Ja, jeg godkjenner",
      done: "Takk! Du kan nå motta varsel-e-poster.",
    },
    decline: {
      title: "Takk nei til varsler",
      body: `Du får ingen varsel-e-poster fra ${APP} for denne adressen.`,
      button: "Nei takk, ikke send varsler",
      done: "Ferdig. Du får ingen varsler.",
    },
    stop: {
      title: "Slutt å motta varsler",
      body: `Du slutter å motta varsel-e-poster fra ${APP} for denne adressen.`,
      button: "Slutt å sende varsler",
      done: "Ferdig. Du får ingen flere varsler.",
    },
    invalidTitle: "Ugyldig lenke",
    invalidBody: "Lenken er ugyldig.",
    expiredTitle: "Lenken er utløpt",
    expiredBody: "Be avsenderen legge til adressen din på nytt.",
    goneTitle: "Lenken er ikke lenger gyldig",
    goneBody: "Kontoen finnes ikke lenger.",
    changedTitle: "Lenken er ikke lenger gyldig",
    changedBody: "Mottakeren er endret siden e-posten ble sendt.",
    close: "Du kan lukke denne siden.",
  },
  fi: {
    reqSubject: (s) => `${APP}: haluatko saada hälytyksiä henkilöstä ${s}?`,
    reqBody: (s, yes, no) =>
      `Hei!\n\n` +
      `${s} on antanut sähköpostiosoitteesi sovelluksessa ${APP}. Jos ${s} ei ilmoittaudu sovelluksessa ennen valittua kellonaikaa, sovellus voi lähettää sinulle hälytyssähköpostin, jotta voit ottaa yhteyttä ja varmistaa, että kaikki on hyvin.\n\n` +
      `Haluatko saada tällaisia hälytyksiä?\n\n` +
      `Kyllä, hyväksyn:\n${yes}\n\n` +
      `Ei kiitos:\n${no}\n\n` +
      `Linkit ovat voimassa 7 päivää. Jos et tunnista tätä viestiä, voit jättää sen huomiotta. Et tällöin saa hälytyksiä.\n\n— ${APP}`,
    warnSubject: `${APP}: ei ilmoittautumista tänään`,
    warnBody: (hh, mm, stop) =>
      `Hei!\n\n` +
      `Henkilö, joka antoi sähköpostiosoitteesi sovelluksessa ${APP}, ei ole ilmoittautunut tänään ennen klo ${hh}:${mm}.\n\n` +
      `Saatat haluta ottaa yhteyttä ja varmistaa, että kaikki on hyvin.\n\n` +
      `Etkö halua enää hälytyksiä? Käytä tätä linkkiä:\n${stop}\n\n— ${APP}`,
    reminderBody: (hh, mm) => `Muista ilmoittautua ennen klo ${hh}:${mm}.`,
    confirm: {
      title: "Haluatko saada hälytyksiä?",
      body: `Sinut on merkitty hälytyssähköpostien vastaanottajaksi sovelluksessa ${APP}. Saat sähköpostin vain, jos henkilö ei ole ilmoittautunut ajoissa.`,
      button: "Kyllä, hyväksyn",
      done: "Kiitos! Voit nyt saada hälytyssähköposteja.",
    },
    decline: {
      title: "Kieltäydy hälytyksistä",
      body: `Et saa ${APP}-sovelluksen hälytyssähköposteja tähän osoitteeseen.`,
      button: "Ei kiitos, älä lähetä hälytyksiä",
      done: "Valmis. Et saa hälytyksiä.",
    },
    stop: {
      title: "Lopeta hälytysten saaminen",
      body: `Et saa jatkossa ${APP}-sovelluksen hälytyssähköposteja tähän osoitteeseen.`,
      button: "Lopeta hälytysten lähettäminen",
      done: "Valmis. Et saa enää hälytyksiä.",
    },
    invalidTitle: "Virheellinen linkki",
    invalidBody: "Linkki on virheellinen.",
    expiredTitle: "Linkki on vanhentunut",
    expiredBody: "Pyydä lähettäjää lisäämään osoitteesi uudelleen.",
    goneTitle: "Linkki ei ole enää voimassa",
    goneBody: "Tiliä ei ole enää olemassa.",
    changedTitle: "Linkki ei ole enää voimassa",
    changedBody: "Vastaanottajaa on muutettu sähköpostin lähettämisen jälkeen.",
    close: "Voit sulkea tämän sivun.",
  },
};
