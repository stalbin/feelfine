const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onCall, onRequest, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");
const { getMessaging } = require("firebase-admin/messaging");
const crypto = require("crypto");
const nodemailer = require("nodemailer");

initializeApp();

const SMTP_HOST = defineSecret("SMTP_HOST");
const SMTP_PORT = defineSecret("SMTP_PORT");
const SMTP_USER = defineSecret("SMTP_USER");
const SMTP_PASS = defineSecret("SMTP_PASS");
const SMTP_FROM = defineSecret("SMTP_FROM");
const LINK_SECRET = defineSecret("LINK_SECRET");
const SECRETS = [SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM, LINK_SECRET];

const APP = "FEEL/FINE";
const REGION = "europe-west1";

// Projektets id hämtas automatiskt, så att länkarna i mejlen alltid pekar rätt.
function getProjectId() {
  if (process.env.GCLOUD_PROJECT) return process.env.GCLOUD_PROJECT;
  try {
    return JSON.parse(process.env.FIREBASE_CONFIG || "{}").projectId;
  } catch (e) {
    return undefined;
  }
}
const ACTION_URL = `https://${REGION}-${getProjectId()}.cloudfunctions.net/recipientAction`;

const LINK_VALID_MS = 7 * 24 * 60 * 60 * 1000;
const RESEND_MS = 24 * 60 * 60 * 1000;
const THROTTLE_MS = 30 * 1000;
const MAX_RECIPIENTS = 3;
const REMINDER_BEFORE_MIN = 30;

const LANGS = ["en", "fr", "es", "de", "pl", "sv", "da", "no", "fi", "pt", "it", "uk", "ja", "zh", "zh-TW"];
function normLang(l) {
  return LANGS.includes(l) ? l : "en";
}

// ---------------------------------------------------------------
// Texter på fem språk (för mejl, godkännandesida och notis)
// ---------------------------------------------------------------
const T = {
  en: {
    reqSubject: (s) => `${APP}: do you want to receive warnings about ${s}?`,
    reqBody: (s, yes, no) =>
      `Hello!\n\n` +
      `${s} has entered your email address in the app ${APP}. If ${s} does not check in in the app before a chosen time, the app can send a warning email to you, so that you can get in touch and make sure everything is fine.\n\n` +
      `Do you want to receive such warnings?\n\n` +
      `Yes, I approve:\n${yes}\n\n` +
      `No thanks:\n${no}\n\n` +
      `The links are valid for 7 days. If you don't recognize this, you can ignore this email. You will then not receive any warnings.\n\n— ${APP}`,
    warnSubject: `${APP}: no check-in today`,
    warnBody: (hh, mm, stop) =>
      `Hello!\n\n` +
      `The person who entered your email address in the app ${APP} has not checked in before ${hh}:${mm} today.\n\n` +
      `You may want to get in touch to make sure everything is fine.\n\n` +
      `Don't want any more warnings? Use this link:\n${stop}\n\n— ${APP}`,
    reminderBody: (hh, mm) => `Don't forget to check in before ${hh}:${mm}.`,
    confirm: {
      title: "Do you want to receive warnings?",
      body: `You have been named as a recipient of warning emails in the app ${APP}. You only get an email if the person has not checked in on time.`,
      button: "Yes, I approve",
      done: "Thank you! You can now receive warning emails.",
    },
    decline: {
      title: "Decline warnings",
      body: `You will not receive any warning emails from ${APP} for this address.`,
      button: "No thanks, don't send warnings",
      done: "Done. You will not receive any warnings.",
    },
    stop: {
      title: "Stop receiving warnings",
      body: `You will stop receiving warning emails from ${APP} for this address.`,
      button: "Stop sending warnings",
      done: "Done. You will not receive any more warnings.",
    },
    invalidTitle: "Invalid link",
    invalidBody: "The link is invalid.",
    expiredTitle: "The link has expired",
    expiredBody: "Ask the sender to add your address again.",
    goneTitle: "The link is no longer valid",
    goneBody: "The account no longer exists.",
    changedTitle: "The link is no longer valid",
    changedBody: "The recipient has been changed since the email was sent.",
    close: "You can close this page.",
  },
  fr: {
    reqSubject: (s) => `${APP} : souhaitez-vous recevoir des alertes concernant ${s} ?`,
    reqBody: (s, yes, no) =>
      `Bonjour,\n\n` +
      `${s} a saisi votre adresse e-mail dans l'application ${APP}. Si ${s} ne fait pas son check-in dans l'application avant une heure choisie, l'application peut vous envoyer un e-mail d'alerte, afin que vous puissiez la ou le contacter et vous assurer que tout va bien.\n\n` +
      `Souhaitez-vous recevoir de telles alertes ?\n\n` +
      `Oui, j'accepte :\n${yes}\n\n` +
      `Non merci :\n${no}\n\n` +
      `Les liens sont valables 7 jours. Si vous ne reconnaissez pas cette demande, vous pouvez ignorer cet e-mail. Vous ne recevrez alors aucune alerte.\n\n— ${APP}`,
    warnSubject: `${APP} : pas de check-in aujourd'hui`,
    warnBody: (hh, mm, stop) =>
      `Bonjour,\n\n` +
      `La personne qui a saisi votre adresse e-mail dans l'application ${APP} n'a pas fait son check-in avant ${hh}:${mm} aujourd'hui.\n\n` +
      `Vous voudrez peut-être la contacter pour vous assurer que tout va bien.\n\n` +
      `Vous ne souhaitez plus recevoir d'alertes ? Utilisez ce lien :\n${stop}\n\n— ${APP}`,
    reminderBody: (hh, mm) => `N'oubliez pas de faire votre check-in avant ${hh}:${mm}.`,
    confirm: {
      title: "Souhaitez-vous recevoir des alertes ?",
      body: `Vous avez été indiqué(e) comme destinataire d'e-mails d'alerte dans l'application ${APP}. Vous ne recevez un e-mail que si la personne n'a pas fait son check-in à temps.`,
      button: "Oui, j'accepte",
      done: "Merci ! Vous pouvez désormais recevoir des e-mails d'alerte.",
    },
    decline: {
      title: "Refuser les alertes",
      body: `Vous ne recevrez aucun e-mail d'alerte de ${APP} pour cette adresse.`,
      button: "Non merci, n'envoyez pas d'alertes",
      done: "C'est fait. Vous ne recevrez aucune alerte.",
    },
    stop: {
      title: "Ne plus recevoir d'alertes",
      body: `Vous ne recevrez plus d'e-mails d'alerte de ${APP} pour cette adresse.`,
      button: "Arrêter l'envoi d'alertes",
      done: "C'est fait. Vous ne recevrez plus d'alertes.",
    },
    invalidTitle: "Lien invalide",
    invalidBody: "Ce lien n'est pas valide.",
    expiredTitle: "Le lien a expiré",
    expiredBody: "Demandez à l'expéditeur d'ajouter à nouveau votre adresse.",
    goneTitle: "Ce lien n'est plus valide",
    goneBody: "Le compte n'existe plus.",
    changedTitle: "Ce lien n'est plus valide",
    changedBody: "Le destinataire a été modifié depuis l'envoi de l'e-mail.",
    close: "Vous pouvez fermer cette page.",
  },
  es: {
    reqSubject: (s) => `${APP}: ¿quieres recibir avisos sobre ${s}?`,
    reqBody: (s, yes, no) =>
      `¡Hola!\n\n` +
      `${s} ha introducido tu dirección de correo en la aplicación ${APP}. Si ${s} no hace su check-in en la aplicación antes de una hora elegida, la aplicación puede enviarte un correo de aviso para que puedas ponerte en contacto y comprobar que todo va bien.\n\n` +
      `¿Quieres recibir este tipo de avisos?\n\n` +
      `Sí, acepto:\n${yes}\n\n` +
      `No, gracias:\n${no}\n\n` +
      `Los enlaces son válidos durante 7 días. Si no reconoces este mensaje, puedes ignorarlo. En ese caso no recibirás ningún aviso.\n\n— ${APP}`,
    warnSubject: `${APP}: hoy no se ha hecho el check-in`,
    warnBody: (hh, mm, stop) =>
      `¡Hola!\n\n` +
      `La persona que introdujo tu dirección de correo en la aplicación ${APP} no ha hecho su check-in antes de las ${hh}:${mm} de hoy.\n\n` +
      `Quizá quieras ponerte en contacto para comprobar que todo va bien.\n\n` +
      `¿No quieres recibir más avisos? Usa este enlace:\n${stop}\n\n— ${APP}`,
    reminderBody: (hh, mm) => `No olvides hacer el check-in antes de las ${hh}:${mm}.`,
    confirm: {
      title: "¿Quieres recibir avisos?",
      body: `Te han indicado como destinatario de correos de aviso en la aplicación ${APP}. Solo recibirás un correo si la persona no ha hecho su check-in a tiempo.`,
      button: "Sí, acepto",
      done: "¡Gracias! Ya puedes recibir correos de aviso.",
    },
    decline: {
      title: "Rechazar avisos",
      body: `No recibirás ningún correo de aviso de ${APP} para esta dirección.`,
      button: "No, gracias, no enviar avisos",
      done: "Hecho. No recibirás ningún aviso.",
    },
    stop: {
      title: "Dejar de recibir avisos",
      body: `Dejarás de recibir correos de aviso de ${APP} para esta dirección.`,
      button: "Dejar de enviar avisos",
      done: "Hecho. No recibirás más avisos.",
    },
    invalidTitle: "Enlace no válido",
    invalidBody: "El enlace no es válido.",
    expiredTitle: "El enlace ha caducado",
    expiredBody: "Pide al remitente que vuelva a añadir tu dirección.",
    goneTitle: "El enlace ya no es válido",
    goneBody: "La cuenta ya no existe.",
    changedTitle: "El enlace ya no es válido",
    changedBody: "El destinatario ha cambiado desde que se envió el correo.",
    close: "Puedes cerrar esta página.",
  },
  de: {
    reqSubject: (s) => `${APP}: Möchten Sie Warnungen zu ${s} erhalten?`,
    reqBody: (s, yes, no) =>
      `Hallo!\n\n` +
      `${s} hat Ihre E-Mail-Adresse in der App ${APP} eingetragen. Wenn ${s} sich in der App nicht bis zu einer gewählten Uhrzeit meldet (Check-in), kann die App eine Warn-E-Mail an Sie senden, damit Sie sich melden und prüfen können, ob alles in Ordnung ist.\n\n` +
      `Möchten Sie solche Warnungen erhalten?\n\n` +
      `Ja, ich stimme zu:\n${yes}\n\n` +
      `Nein, danke:\n${no}\n\n` +
      `Die Links sind 7 Tage gültig. Wenn Sie diese Nachricht nicht zuordnen können, ignorieren Sie sie einfach. Sie erhalten dann keine Warnungen.\n\n— ${APP}`,
    warnSubject: `${APP}: Heute kein Check-in`,
    warnBody: (hh, mm, stop) =>
      `Hallo!\n\n` +
      `Die Person, die Ihre E-Mail-Adresse in der App ${APP} eingetragen hat, hat sich heute nicht bis ${hh}:${mm} Uhr gemeldet (Check-in).\n\n` +
      `Vielleicht möchten Sie sich melden, um zu prüfen, ob alles in Ordnung ist.\n\n` +
      `Keine weiteren Warnungen mehr? Verwenden Sie diesen Link:\n${stop}\n\n— ${APP}`,
    reminderBody: (hh, mm) => `Denk daran, dich vor ${hh}:${mm} Uhr einzuchecken.`,
    confirm: {
      title: "Möchten Sie Warnungen erhalten?",
      body: `Sie wurden in der App ${APP} als Empfänger von Warn-E-Mails angegeben. Sie erhalten nur dann eine E-Mail, wenn die Person sich nicht rechtzeitig gemeldet hat.`,
      button: "Ja, ich stimme zu",
      done: "Danke! Sie können jetzt Warn-E-Mails erhalten.",
    },
    decline: {
      title: "Warnungen ablehnen",
      body: `Sie erhalten von ${APP} keine Warn-E-Mails für diese Adresse.`,
      button: "Nein, danke, keine Warnungen senden",
      done: "Erledigt. Sie erhalten keine Warnungen.",
    },
    stop: {
      title: "Keine Warnungen mehr erhalten",
      body: `Sie erhalten von ${APP} keine Warn-E-Mails mehr für diese Adresse.`,
      button: "Keine Warnungen mehr senden",
      done: "Erledigt. Sie erhalten keine weiteren Warnungen.",
    },
    invalidTitle: "Ungültiger Link",
    invalidBody: "Der Link ist ungültig.",
    expiredTitle: "Der Link ist abgelaufen",
    expiredBody: "Bitten Sie den Absender, Ihre Adresse erneut hinzuzufügen.",
    goneTitle: "Der Link ist nicht mehr gültig",
    goneBody: "Das Konto existiert nicht mehr.",
    changedTitle: "Der Link ist nicht mehr gültig",
    changedBody: "Der Empfänger wurde seit dem Versand der E-Mail geändert.",
    close: "Sie können diese Seite schließen.",
  },
  pl: {
    reqSubject: (s) => `${APP}: czy chcesz otrzymywać alerty dotyczące ${s}?`,
    reqBody: (s, yes, no) =>
      `Cześć!\n\n` +
      `${s} wpisał(a) Twój adres e-mail w aplikacji ${APP}. Jeśli ${s} nie zamelduje się w aplikacji przed wybraną godziną, aplikacja może wysłać do Ciebie e-mail z alertem, abyś mógł(mogła) się skontaktować i sprawdzić, czy wszystko w porządku.\n\n` +
      `Czy chcesz otrzymywać takie alerty?\n\n` +
      `Tak, zgadzam się:\n${yes}\n\n` +
      `Nie, dziękuję:\n${no}\n\n` +
      `Linki są ważne przez 7 dni. Jeśli nie rozpoznajesz tej wiadomości, możesz ją zignorować. Nie otrzymasz wtedy żadnych alertów.\n\n— ${APP}`,
    warnSubject: `${APP}: brak zameldowania dzisiaj`,
    warnBody: (hh, mm, stop) =>
      `Cześć!\n\n` +
      `Osoba, która wpisała Twój adres e-mail w aplikacji ${APP}, nie zameldowała się dzisiaj przed godziną ${hh}:${mm}.\n\n` +
      `Warto się z nią skontaktować i sprawdzić, czy wszystko w porządku.\n\n` +
      `Nie chcesz już otrzymywać alertów? Skorzystaj z tego linku:\n${stop}\n\n— ${APP}`,
    reminderBody: (hh, mm) => `Nie zapomnij się zameldować przed ${hh}:${mm}.`,
    confirm: {
      title: "Czy chcesz otrzymywać alerty?",
      body: `Wskazano Cię jako odbiorcę e-maili z alertami w aplikacji ${APP}. Otrzymasz e-mail tylko wtedy, gdy osoba nie zamelduje się na czas.`,
      button: "Tak, zgadzam się",
      done: "Dziękujemy! Możesz teraz otrzymywać e-maile z alertami.",
    },
    decline: {
      title: "Odrzuć alerty",
      body: `Nie będziesz otrzymywać żadnych e-maili z alertami z ${APP} dla tego adresu.`,
      button: "Nie, dziękuję, nie wysyłajcie alertów",
      done: "Gotowe. Nie będziesz otrzymywać żadnych alertów.",
    },
    stop: {
      title: "Przestań otrzymywać alerty",
      body: `Przestaniesz otrzymywać e-maile z alertami z ${APP} dla tego adresu.`,
      button: "Przestań wysyłać alerty",
      done: "Gotowe. Nie będziesz już otrzymywać alertów.",
    },
    invalidTitle: "Nieprawidłowy link",
    invalidBody: "Link jest nieprawidłowy.",
    expiredTitle: "Link wygasł",
    expiredBody: "Poproś nadawcę o ponowne dodanie Twojego adresu.",
    goneTitle: "Link jest już nieważny",
    goneBody: "Konto już nie istnieje.",
    changedTitle: "Link jest już nieważny",
    changedBody: "Odbiorca został zmieniony od czasu wysłania e-maila.",
    close: "Możesz zamknąć tę stronę.",
  },
};

// ---------------------------------------------------------------
// Hjälpfunktioner
// ---------------------------------------------------------------
Object.assign(T, require("./texts_extra"));
{
  const V2 = require("./texts_v2");
  for (const l of Object.keys(V2)) T[l] = Object.assign({}, T[l] || {}, V2[l]);
}
{
  const V3 = require("./texts_v3");
  for (const l of Object.keys(V3)) T[l] = Object.assign({}, T[l] || {}, V3[l]);
}

function withNote(tx, text) {
  return tx.aiNote ? text + "\n\n" + tx.aiNote : text;
}

function pad(n) {
  return String(n).padStart(2, "0");
}

function normEmail(e) {
  return String(e || "").trim().toLowerCase();
}

function validEmail(e) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

const REPLY_TO = "staffan@claraverba.com";

function makeTransporter() {
  const port = parseInt(SMTP_PORT.value().trim(), 10);
  return nodemailer.createTransport({
    host: SMTP_HOST.value().trim(),
    port,
    secure: port === 465,
    auth: { user: SMTP_USER.value().trim(), pass: SMTP_PASS.value() },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  }, { replyTo: REPLY_TO });
}

function sign(p) {
  return crypto
    .createHmac("sha256", LINK_SECRET.value().trim())
    .update(p)
    .digest("base64url");
}

function makeLink(data) {
  const p = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${ACTION_URL}?p=${p}&s=${sign(p)}`;
}

function readLink(p, s) {
  if (typeof p !== "string" || typeof s !== "string") return null;
  const a = Buffer.from(s);
  const b = Buffer.from(sign(p));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
    if (data.x && Date.now() > data.x) return { expired: true, l: data.l };
    return data;
  } catch (e) {
    return null;
  }
}

// Mottagarnas mejladresser, som användaren valt i appen (högst tre).
function getEmails(u) {
  let raw = [];
  if (Array.isArray(u.emails)) raw = u.emails;
  else if (u.email) raw = [u.email];
  const out = [];
  for (const v of raw) {
    const e = normEmail(v);
    if (validEmail(e) && !out.includes(e)) out.push(e);
  }
  return out.slice(0, MAX_RECIPIENTS);
}

// Status per mottagare, som bara servern skriver.
function getEntries(u) {
  if (!Array.isArray(u.recipients)) return [];
  return u.recipients
    .filter((r) => r && r.email)
    .map((r) => ({
      email: normEmail(r.email),
      status: r.status || "new",
      requestedAt: r.requestedAt || 0,
      ...(r.mode ? { mode: r.mode } : {}),
    }));
}

function isFinal(status) {
  return status === "confirmed" || status === "declined" || status === "unsubscribed";
}

// Slår ihop gamla poster med de adresser som är valda just nu.
// Poster där mottagaren tackat nej sparas även om adressen tas bort,
// så att en person som sagt nej inte kan läggas till på nytt utan svar.
function reconcile(entries, emails, sentAt) {
  const keep = [];
  for (const e of entries) {
    if (emails.includes(e.email) || e.status === "declined" || e.status === "unsubscribed") {
      keep.push(e);
    } else if (e.status === "confirmed" || e.status === "removed") {
      keep.push({ ...e, status: "removed" });
    }
  }
  for (const email of emails) {
    let e = keep.find((x) => x.email === email);
    if (!e) {
      e = { email, status: "new", requestedAt: 0 };
      keep.push(e);
    }
    if (e.status === "removed") e.status = "confirmed";
    if (sentAt[email] && !isFinal(e.status)) {
      e.status = "pending";
      e.requestedAt = sentAt[email];
    }
  }
  return keep.slice(-50);
}

// ---------------------------------------------------------------
// Anropas av appen när mottagarna sparats: skickar godkännandemejl
// till de adresser som inte har svarat än.
// ---------------------------------------------------------------
exports.requestRecipientConfirmation = onCall(
  { region: REGION, secrets: SECRETS },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "unauthenticated");
    }
    const uid = request.auth.uid;
    const db = getFirestore();
    const ref = db.collection("users").doc(uid);
    const now = Date.now();

    // Steg 1: reservera adresserna i en transaktion INNAN något skickas.
    // Ett samtidigt andra anrop ser dem som "pending" och skickar inget.
    let lang = "en";
    let toSend = []; // claimed by this call
    let declined = 0;
    let throttled = false;
    let hasEmails = true;
    await db.runTransaction(async (t) => {
      toSend = [];
      throttled = false;
      const snap = await t.get(ref);
      if (!snap.exists) throw new HttpsError("not-found", "not-found");
      const u = snap.data();
      lang = normLang(u.lang);
      const emails = getEmails(u);
      if (emails.length === 0) {
        hasEmails = false;
        return;
      }
      const entries = getEntries(u);
      declined = emails.filter((email) => {
        const x = entries.find((y) => y.email === email);
        return x && (x.status === "declined" || x.status === "unsubscribed");
      }).length;
      toSend = emails.filter((email) => {
        const e = entries.find((x) => x.email === email);
        if (!e || e.status === "new") return true;
        if (e.status === "pending" && now - (e.requestedAt || 0) >= RESEND_MS) return true;
        return false;
      });
      if (toSend.length === 0) return;
      if (now - (u.lastRequestAt || 0) < THROTTLE_MS) {
        throttled = true;
        toSend = [];
        return;
      }
      const claim = {};
      for (const email of toSend) claim[email] = now;
      t.update(ref, {
        recipients: reconcile(entries, emails, claim),
        lastRequestAt: now,
      });
    });

    if (!hasEmails) return { sent: 0, failed: 0, declined: 0 };
    if (throttled) throw new HttpsError("resource-exhausted", "throttle");

    // Steg 2: skicka bara det som den här körningen har reserverat.
    const tx = T[lang];
    const failedEmails = [];
    if (toSend.length > 0) {
      const sender = (await getAuth().getUser(uid)).email || "-";
      const transporter = makeTransporter();
      const x = now + LINK_VALID_MS;
      for (const email of toSend) {
        const yesAll = makeLink({ a: "all", u: uid, e: email, x, l: lang });
        const yesMissed = makeLink({ a: "confirm", u: uid, e: email, x, l: lang });
        const no = makeLink({ a: "decline", u: uid, e: email, x, l: lang });
        try {
          await transporter.sendMail({
            from: SMTP_FROM.value().trim(),
            to: email,
            subject: tx.reqSubject(sender),
            text: withNote(tx, tx.reqBody(sender, yesAll, yesMissed, no)),
          });
        } catch (err) {
          console.error("Could not send request to", email, err);
          failedEmails.push(email);
        }
      }
    }

    // Steg 3: sätt tillbaka adresser som inte gick att skicka till, så att nästa Spara försöker igen.
    if (failedEmails.length > 0) {
      await db.runTransaction(async (t) => {
        const fresh = await t.get(ref);
        if (!fresh.exists) return;
        const fu = fresh.data();
        const list = getEntries(fu).map((e) =>
          failedEmails.includes(e.email) && e.status === "pending" && e.requestedAt === now
            ? { ...e, status: "new", requestedAt: 0 }
            : e
        );
        t.update(ref, { recipients: list, lastRequestAt: 0 });
      });
    }

    // v3: meddela godkända mottagare som användaren just tagit bort
    try {
      await sendRemovedMails(uid, makeTransporter);
    } catch (err) {
      console.error("Could not send removal mails for", uid, err);
    }

    return { sent: toSend.length - failedEmails.length, failed: failedEmails.length, declined };
  }
);

// ---------------------------------------------------------------
// Sida som mottagaren når via länkarna i mejlet.
// GET visar en knapp, POST utför valet.
// ---------------------------------------------------------------
exports.recipientAction = onRequest(
  { region: REGION, secrets: SECRETS, invoker: "public" },
  async (req, res) => {
    const page = (lang, title, html) => {
      res
        .status(200)
        .set("Content-Type", "text/html; charset=utf-8")
        .send(
          `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">` +
            `<meta name="viewport" content="width=device-width, initial-scale=1">` +
            `<meta name="color-scheme" content="light">` +
            `<title>${esc(title)}</title></head>` +
            `<body style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:40px 16px;line-height:1.5;background:#ffffff;color:#111111">` +
            `<h2>${esc(title)}</h2>${html}</body></html>`
        );
    };

    const p = req.query.p;
    const s = req.query.s;
    const data = readLink(p, s);
    if (!data) {
      return page("en", T.en.invalidTitle, `<p>${esc(T.en.invalidBody)}</p>`);
    }
    const lang = normLang(data.l);
    const tx = T[lang];
    if (data.expired) {
      return page(lang, tx.expiredTitle, `<p>${esc(tx.expiredBody)}</p>`);
    }
    if (!["confirm", "all", "decline", "stop"].includes(data.a)) {
      return page(lang, tx.invalidTitle, `<p>${esc(tx.invalidBody)}</p>`);
    }
    const em = normEmail(data.e);
    const texts = tx[data.a];

    if (req.method === "GET") {
      const action = `${ACTION_URL}?p=${esc(p)}&s=${esc(s)}`;
      return page(
        lang,
        texts.title,
        `<p>${esc(texts.body)}</p>` +
          (data.a === "stop" && tx.v4_stopNote ? `<p>${esc(tx.v4_stopNote())}</p>` : "") +
          `<p><b>${esc(em)}</b></p>` +
          `<form method="POST" action="${action}">` +
          `<button type="submit" style="font-size:18px;padding:12px 20px">${esc(texts.button)}</button></form>`
      );
    }
    if (req.method !== "POST") {
      res.status(405).send("Method not allowed");
      return;
    }

    const db = getFirestore();
    const ref = db.collection("users").doc(String(data.u));
    let outcome = "ok";
    await db.runTransaction(async (t) => {
      const snap = await t.get(ref);
      if (!snap.exists) {
        outcome = "gone";
        return;
      }
      const u = snap.data();
      // Att godkänna kräver att adressen fortfarande är vald.
      // Att tacka nej eller avregistrera sig går alltid.
      if ((data.a === "confirm" || data.a === "all") && !getEmails(u).includes(em)) {
        outcome = "changed";
        return;
      }
      const entries = getEntries(u);
      let entry = entries.find((x) => x.email === em);
      if (!entry) {
        entry = { email: em, status: "new", requestedAt: 0 };
        entries.push(entry);
      }
      const wasConfirmed = entry.status === "confirmed";
      entry.status =
        data.a === "confirm" || data.a === "all"
          ? "confirmed"
          : data.a === "stop"
            ? "unsubscribed"
            : "declined";
      if (data.a === "all") entry.mode = "all";
      else if (data.a === "confirm") entry.mode = "missed";
      else delete entry.mode;
      const upd = { recipients: entries };
      // v7: när den sista godkända mottagaren slutar ta emot varningar
      // får innehavaren besked, och kontot raderas om 30 dagar om appen inte öppnas.
      if (data.a === "stop" || data.a === "decline") {
        entry.unsubAt = Date.now();
        const left = getEmails(u).filter((email) =>
          entries.some((x) => x.email === email && x.status === "confirmed")
        );
        if (wasConfirmed && left.length === 0) {
          upd.orphanAt = Date.now();
          upd.orphanNotified = false;
        }
      }
      t.update(ref, upd);
    });

    if (outcome === "gone") {
      return page(lang, tx.goneTitle, `<p>${esc(tx.goneBody)}</p>`);
    }
    if (outcome === "changed") {
      return page(lang, tx.changedTitle, `<p>${esc(tx.changedBody)}</p>`);
    }
    return page(lang, texts.done, `<p>${esc(tx.close)}</p>`);
  }
);

// ---------------------------------------------------------------
// Anropas av appen när användaren checkat in: skickar ett kort mejl till
// mottagare som valt "alla mejl". Högst ett mejl per mottagare och dag.
// ---------------------------------------------------------------
exports.notifyCheckin = onCall(
  { region: REGION, secrets: SECRETS },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "unauthenticated");
    }
    const uid = request.auth.uid;
    const db = getFirestore();
    const ref = db.collection("users").doc(uid);
    const now = Date.now();

    let u = null;
    let targets = [];
    // Reservera dagens mejl i en transaktion så att det inte kan skickas två gånger.
    await db.runTransaction(async (t) => {
      targets = [];
      const snap = await t.get(ref);
      if (!snap.exists) {
        u = null;
        return;
      }
      u = snap.data();
      if (isPaused(u, now)) return;
      const offset = u.utcOffsetMinutes ?? 0;
      const local = new Date(now + offset * 60000);
      const today = `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}`;
      if (u.lastCheckin !== today) return;
      if (u.checkinMailDate === today) return;
      const entries = getEntries(u);
      targets = getEmails(u).filter((email) =>
        entries.some((x) => x.email === email && x.status === "confirmed" && x.mode === "all")
      );
      t.update(ref, { checkinMailDate: today });
    });

    if (!u || targets.length === 0) return { sent: 0 };

    const lang = normLang(u.lang);
    const tx = T[lang];
    const local = new Date(now + (u.utcOffsetMinutes ?? 0) * 60000);
    const hh = pad(local.getUTCHours());
    const mm = pad(local.getUTCMinutes());
    const sender = (await getAuth().getUser(uid)).email || "-";
    const transporter = makeTransporter();
    let sent = 0;
    for (const email of targets) {
      const only = makeLink({ a: "confirm", u: uid, e: email, l: lang });
      const stop = makeLink({ a: "stop", u: uid, e: email, l: lang });
      try {
        await transporter.sendMail({
          from: SMTP_FROM.value().trim(),
          to: email,
          subject: tx.checkinSubject(sender),
          text: withNote(tx, tx.checkinBody(sender, hh, mm, only, stop)),
        });
        sent++;
      } catch (err) {
        console.error("Could not send check-in mail to", email, err);
      }
    }
    return { sent };
  }
);

// ---------------------------------------------------------------
// v3: mejl till mottagare som inte längre får några mejl
//   - mottagaren har tagits bort i appen
//   - kontot har raderats
//   - appen verkar vara avinstallerad
// ---------------------------------------------------------------
const ABANDON_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

function hasTokens(u) {
  return Array.isArray(u.fcmTokens) && u.fcmTokens.some((t) => typeof t === "string" && t);
}

function localDateString(u, now) {
  const local = new Date(now + (u.utcOffsetMinutes ?? 0) * 60000);
  return `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}`;
}

function daysBetween(a, b) {
  const pa = String(a).split("-").map(Number);
  const pb = String(b).split("-").map(Number);
  if (pa.length !== 3 || pb.length !== 3 || pa.some(isNaN) || pb.some(isNaN)) return 0;
  return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / DAY_MS);
}

async function getSenderEmail(uid) {
  try {
    return (await getAuth().getUser(uid)).email || "-";
  } catch (e) {
    return "-";
  }
}

// kind: "removed" | "ended" | "lost"
async function sendEndMails(getTransporter, kind, uid, lang, targets) {
  if (targets.length === 0) return 0;
  const tx = T[lang] && T[lang][kind + "Subject"] ? T[lang] : T.en;
  const sender = await getSenderEmail(uid);
  const transporter = getTransporter();
  let sent = 0;
  for (const email of targets) {
    try {
      await transporter.sendMail({
        from: SMTP_FROM.value().trim(),
        to: email,
        subject: tx[kind + "Subject"](sender),
        text: withNote(tx, tx[kind + "Body"](sender)),
      });
      sent++;
    } catch (err) {
      console.error("Could not send", kind, "mail for", uid, err);
    }
  }
  return sent;
}

// Skickar "du får inga fler mejl" till godkända mottagare som användaren tagit bort.
// Posterna tas bort i en transaktion före utskicket, så ingen får mejlet två gånger.
async function sendRemovedMails(uid, getTransporter) {
  const db = getFirestore();
  const ref = db.collection("users").doc(uid);
  let lang = "en";
  let targets = [];
  await db.runTransaction(async (t) => {
    targets = [];
    const snap = await t.get(ref);
    if (!snap.exists) return;
    const u = snap.data();
    const emails = getEmails(u);
    const all = getEntries(u);
    const gone = all.filter(
      (e) => (e.status === "removed" || e.status === "confirmed") && !emails.includes(e.email)
    );
    const restore = all.filter((e) => e.status === "removed" && emails.includes(e.email));
    if (gone.length === 0 && restore.length === 0) return;
    lang = normLang(u.lang);
    targets = gone.map((e) => e.email);
    const rest = all
      .filter((e) => !targets.includes(e.email))
      .map((e) => (e.status === "removed" && emails.includes(e.email) ? { ...e, status: "confirmed" } : e));
    t.update(ref, { recipients: rest });
  });
  return sendEndMails(getTransporter, "removed", uid, lang, targets);
}

// Anropas av appen när användaren bekräftat radering av kontot, innan datan raderas.
exports.notifyAccountDeleted = onCall(
  { region: REGION, secrets: SECRETS },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "unauthenticated");
    }
    const uid = request.auth.uid;
    const db = getFirestore();
    const ref = db.collection("users").doc(uid);
    let lang = "en";
    let targets = [];
    let userData = null;
    await db.runTransaction(async (t) => {
      targets = [];
      const snap = await t.get(ref);
      if (!snap.exists) return;
      const u = snap.data();
      userData = u;
      const emails = getEmails(u);
      const all = getEntries(u);
      const hit = all.filter((e) => e.status === "confirmed" && emails.includes(e.email));
      if (hit.length === 0) return;
      lang = normLang(u.lang);
      targets = hit.map((e) => e.email);
      t.update(ref, {
        recipients: all.map((e) =>
          targets.includes(e.email) ? { email: e.email, status: "new", requestedAt: 0 } : e
        ),
      });
    });
    // v7: säg upp en eventuell prenumeration i Google Play.
    if (userData) await cancelPlaySubscription(userData, uid);
    const sent = await sendEndMails(makeTransporter, "ended", uid, lang, targets);
    return { sent };
  }
);

// Om appen verkar avinstallerad (alla notis-token ogiltiga i minst ett dygn och ingen
// incheckning på ABANDON_DAYS dagar): stäng av godkända mottagare och skicka ett sista mejl.
async function endIfAbandoned(uid, getTransporter, now) {
  const db = getFirestore();
  const ref = db.collection("users").doc(uid);
  let lang = "en";
  let targets = [];
  await db.runTransaction(async (t) => {
    targets = [];
    const snap = await t.get(ref);
    if (!snap.exists) return;
    const u = snap.data();
    if (!u.pushGoneAt || hasTokens(u)) return;
    if (now - u.pushGoneAt < DAY_MS) return;
    if (u.lastCheckin) {
      if (daysBetween(u.lastCheckin, localDateString(u, now)) < ABANDON_DAYS) return;
    } else if (now - u.pushGoneAt < ABANDON_DAYS * DAY_MS) {
      return;
    }
    const emails = getEmails(u);
    const all = getEntries(u);
    const hit = all.filter((e) => e.status === "confirmed" && emails.includes(e.email));
    if (hit.length === 0) return;
    lang = normLang(u.lang);
    targets = hit.map((e) => e.email);
    t.update(ref, {
      recipients: all.map((e) =>
        targets.includes(e.email) ? { email: e.email, status: "new", requestedAt: 0 } : e
      ),
    });
  });
  const sent = await sendEndMails(getTransporter, "lost", uid, lang, targets);
  if (targets.length > 0) console.log("Recipients ended (app seems removed) for user", uid, "mails:", sent);
  return sent;
}

exports.processEndings = onSchedule(
  { schedule: "every 15 minutes", region: REGION, secrets: SECRETS, timeoutSeconds: 300 },
  async () => {
    const db = getFirestore();
    const snapshot = await db.collection("users").get();
    const now = Date.now();
    let transporter = null;
    const getTransporter = () => {
      if (!transporter) transporter = makeTransporter();
      return transporter;
    };
    for (const doc of snapshot.docs) {
      const u = doc.data();
      try {
        const emails = getEmails(u);
        const needRemoved = getEntries(u).some(
          (e) => e.status === "removed" || (e.status === "confirmed" && !emails.includes(e.email))
        );
        if (needRemoved) await sendRemovedMails(doc.id, getTransporter);
        if (u.pushGoneAt && !hasTokens(u)) await endIfAbandoned(doc.id, getTransporter, now);
        await processQuietAccount(doc.id, getTransporter, now);
      } catch (err) {
        console.error("processEndings failed for", doc.id, err);
      }
    }
  }
);

// ---------------------------------------------------------------
// Körs var 15:e minut och skickar varningsmejl till godkända mottagare.
// ---------------------------------------------------------------
exports.checkMissedCheckins = onSchedule(
  {
    schedule: "every 15 minutes",
    region: REGION,
    secrets: SECRETS,
  },
  async () => {
    const transporter = makeTransporter();
    const db = getFirestore();
    const snapshot = await db.collection("users").get();
    const now = Date.now();

    for (const doc of snapshot.docs) {
      const u = doc.data();
      if (isPaused(u, now)) continue;
      const emails = getEmails(u);
      if (emails.length === 0) continue;

      const entries = getEntries(u);
      const confirmed = emails.filter((email) =>
        entries.some((x) => x.email === email && x.status === "confirmed")
      );
      if (confirmed.length === 0) continue;

      const offset = u.utcOffsetMinutes ?? 0;
      const local = new Date(now + offset * 60000);
      const localDate = `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}`;
      const minutesNow = local.getUTCHours() * 60 + local.getUTCMinutes();
      const deadline = u.deadline ?? 540;

      if (minutesNow < deadline) continue;
      if (minutesNow > deadline + 120) continue;
      if (u.lastCheckin === localDate) continue;
      // v7: efter 30 dagar i följd utan incheckning skickas inga fler varningar.
      const missed = missedDays(u, localDate);
      if (missed > SILENT_DAYS) continue;

      const sent =
        u.alertDate === localDate && Array.isArray(u.alertSent) ? [...u.alertSent] : [];
      const todo = confirmed.filter((e) => !sent.includes(e));
      if (todo.length === 0) continue;

      const lang = normLang(u.lang);
      const tx = T[lang];
      const hh = pad(Math.floor(deadline / 60));
      const mm = pad(deadline % 60);
      let changed = false;

      for (const email of todo) {
        const stop = makeLink({ a: "stop", u: doc.id, e: email, l: lang });
        try {
          await transporter.sendMail({
            from: SMTP_FROM.value().trim(),
            to: email,
            subject: tx.warnSubject,
            text: withNote(tx, missed === DAY3
              ? addDay3(tx.warnBody(hh, mm, stop), stop, txV4(u))
              : tx.warnBody(hh, mm, stop)),
          });
          sent.push(email);
          changed = true;
          console.log("Warning sent for user", doc.id);
        } catch (err) {
          console.error("Could not send warning for", doc.id, err);
        }
      }

      if (changed) {
        const upd = { alertDate: localDate, alertSent: sent };
        if (!u.lastCheckin && !u.noCheckinSince) upd.noCheckinSince = localDate;
        await doc.ref.set(upd, { merge: true });
      }
    }
  }
);

// ---------------------------------------------------------------
// Påminnelse som pushnotis ungefär 30 minuter före deadline,
// om användaren inte har checkat in.
// ---------------------------------------------------------------
exports.sendReminders = onSchedule(
  { schedule: "every 15 minutes", region: REGION },
  async () => {
    const db = getFirestore();
    const snapshot = await db.collection("users").get();
    const now = Date.now();

    for (const doc of snapshot.docs) {
      const u = doc.data();
      const tokens = Array.isArray(u.fcmTokens)
        ? u.fcmTokens.filter((t) => typeof t === "string" && t)
        : [];
      if (tokens.length === 0) continue;
      if (u.pushGoneAt) {
        // en ny token finns igen: appen är installerad på nytt
        await doc.ref.update({ pushGoneAt: FieldValue.delete() }).catch(() => {});
      }
      if (isPaused(u, now)) continue;

      const offset = u.utcOffsetMinutes ?? 0;
      const local = new Date(now + offset * 60000);
      const localDate = `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}`;
      const minutesNow = local.getUTCHours() * 60 + local.getUTCMinutes();
      const deadline = u.deadline ?? 540;

      if (minutesNow < deadline - REMINDER_BEFORE_MIN || minutesNow >= deadline) continue;
      if (u.lastCheckin === localDate) continue;
      if (u.reminderDate === localDate) continue;

      const hh = pad(Math.floor(deadline / 60));
      const mm = pad(deadline % 60);
      const tx = T[normLang(u.lang)];

      try {
        const res = await getMessaging().sendEachForMulticast({
          tokens,
          notification: {
            title: APP,
            body: tx.reminderBody(hh, mm),
          },
          android: { priority: "high" },
        });

        const invalid = [];
        res.responses.forEach((r, i) => {
          const code = r.error && r.error.code;
          if (
            code === "messaging/registration-token-not-registered" ||
            code === "messaging/invalid-registration-token"
          ) {
            invalid.push(tokens[i]);
          }
        });

        if (res.successCount > 0) {
          await doc.ref.set({ reminderDate: localDate }, { merge: true });
          console.log("Reminder sent for user", doc.id);
        }
        if (invalid.length > 0) {
          const upd = { fcmTokens: FieldValue.arrayRemove(...invalid) };
          // alla token ogiltiga: appen verkar vara avinstallerad
          if (invalid.length === tokens.length && !u.pushGoneAt) upd.pushGoneAt = now;
          await doc.ref.update(upd);
        }
      } catch (err) {
        console.error("Could not send reminder for", doc.id, err);
       }
          }
        }
      );

// ---------------------------------------------------------------
// v5: prenumeration. Gratis i en månad från första start av den
// här versionen, sedan €1 per år via Google Play. Konton som redan fått
// sex månader (före december 2026) behåller sitt slutdatum.
//   ok    – gratisperiod eller betald prenumeration gäller
//   grace – har gått ut: varningar skickas i 30 dagar till
//   idle  – bevakningen är pausad, inga varningar eller påminnelser
//   radering efter 12 månader som pausad
// ---------------------------------------------------------------
const { onMessagePublished } = require("firebase-functions/v2/pubsub");
const { GoogleAuth } = require("google-auth-library");
{
  const S = require("./texts_sub");
  for (const l of Object.keys(S)) T[l] = Object.assign({}, T[l] || {}, S[l]);
}

const PACKAGE_NAME = "frl.albinsson.feelfine";
const SUB_ID = "feelfine_yearly";
const RTDN_TOPIC = "play-billing";
const FREE_MONTHS = 1;
const GRACE_DAYS = 30;
const DELETE_DAYS = 365;

function addMonths(ms, n) {
  const d = new Date(ms);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.getTime();
}

// Korta gratisperioder (en månad) får påminnelser en vecka in och en vecka
// före slutet. Äldre konton med sex månader behåller sina tider:
// efter en månad och en månad före slutet.
const NOTICE_DAYS = 7;
function isShortTrial(u) {
  return u.freeUntil - u.freeStart < 60 * DAY_MS;
}
function firstNoticeAt(u) {
  return isShortTrial(u) ? u.freeStart + NOTICE_DAYS * DAY_MS : addMonths(u.freeStart, 1);
}
function subscribeFrom(u) {
  return isShortTrial(u) ? u.freeUntil - NOTICE_DAYS * DAY_MS : addMonths(u.freeUntil, -1);
}

function paidUntil(u) {
  const s = u.sub;
  if (!s || !s.expiry) return 0;
  if (String(s.state || "").startsWith("SUBSCRIPTION_STATE_PENDING")) return 0;
  return s.expiry;
}

// Räknar ut fasen. Konton utan gratisperiod (inte initierade än) räknas som ok.
function accessOf(u, now) {
  if (!u.freeUntil) return { phase: "ok", until: 0 };
  const until = Math.max(u.freeUntil, paidUntil(u));
  const pauseAt = until + GRACE_DAYS * DAY_MS;
  const deleteAt = pauseAt + DELETE_DAYS * DAY_MS;
  let phase = "ok";
  if (now >= deleteAt) phase = "delete";
  else if (now >= pauseAt) phase = "idle";
  else if (now >= until) phase = "grace";
  return { phase, until, pauseAt, deleteAt };
}

function isPaused(u, now) {
  const p = accessOf(u, now).phase;
  return p === "idle" || p === "delete";
}

function dateFor(u, ms) {
  return localDateString(u, ms);
}

function confirmedRecipients(u) {
  const entries = getEntries(u);
  return getEmails(u).filter((email) =>
    entries.some((x) => x.email === email && x.status === "confirmed")
  );
}

async function sendMail(getTransporter, to, subject, text, html) {
  try {
    const msg = { from: SMTP_FROM.value().trim(), to, subject, text };
    if (html) msg.html = html;
    await getTransporter().sendMail(msg);
    return true;
  } catch (err) {
    console.error("Could not send subscription mail", err);
    return false;
  }
}

async function pushOwner(u, body, data) {
  const tokens = Array.isArray(u.fcmTokens) ? u.fcmTokens.filter((t) => typeof t === "string" && t) : [];
  if (tokens.length === 0) return;
  try {
    await getMessaging().sendEachForMulticast({
      tokens,
      notification: { title: APP, body },
      data: data || {},
      android: { priority: "high" },
    });
  } catch (err) {
    console.error("Could not send subscription push", err);
  }
}

// Ger gratisperioden till konton som saknar den. Returnerar true om något sattes.
// Gratisperioden sparas också i trials/{uid}, så att den inte börjar om
// om användarens dokument raderas och skapas på nytt.
async function ensureFreePeriod(ref, now) {
  const db = getFirestore();
  const trialRef = db.collection("trials").doc(ref.id);
  let set = false;
  await db.runTransaction(async (t) => {
    set = false;
    const snap = await t.get(ref);
    const trial = await t.get(trialRef);
    if (!snap.exists || snap.data().freeUntil) return;
    const freeStart = trial.exists ? trial.data().freeStart : now;
    const freeUntil = trial.exists ? trial.data().freeUntil : addMonths(now, FREE_MONTHS);
    if (!trial.exists) t.set(trialRef, { freeStart, freeUntil });
    t.set(ref, { freeStart, freeUntil }, { merge: true });
    set = true;
  });
  return set;
}

async function removeSubscriptionRecords(uid) {
  const db = getFirestore();
  await db.collection("trials").doc(uid).delete().catch(() => {});
  const keys = await db.collection("subTokens").where("uid", "==", uid).get();
  for (const k of keys.docs) await k.ref.delete().catch(() => {});
}

// Byter fas och skickar mejl och notiser. Fasen sparas innan något skickas,
// så att samma mejl inte går ut två gånger.
// Texterna nämner Google Play. För App Store-köp tas de stycken bort som bara gäller Google Play.
function forStore(u, text) {
  if (!(u && u.sub && u.sub.store === "app_store")) return text;
  return text.split("\n\n").filter((p) => !/Google Play|Play Store|Play Butik/.test(p)).join("\n\n");
}

async function processSubscription(uid, getTransporter, now) {
  const db = getFirestore();
  const ref = db.collection("users").doc(uid);
  let u = null;
  let acc = null;
  let action = null;
  await db.runTransaction(async (t) => {
    action = null;
    const snap = await t.get(ref);
    if (!snap.exists) return;
    u = snap.data();
    if (!u.freeUntil) return;
    acc = accessOf(u, now);
    const prev = (u.subFlow && u.subFlow.phase) || "ok";
    if (acc.phase === "delete") {
      action = "delete";
    } else if (acc.phase === prev) {
      return;
    } else if (acc.phase === "ok") {
      action = "again";
    } else if (acc.phase === "grace") {
      action = prev === "ok" ? "grace" : "again";
    } else if (acc.phase === "idle") {
      action = "idle";
    }
    if (action !== "delete") {
      t.set(ref, { subFlow: { phase: acc.phase, changedAt: now } }, { merge: true });
    }
  });
  if (!action) return null;

  const lang = normLang(u.lang);
  const tx = T[lang] && T[lang].sub_graceOwnerSubject ? T[lang] : T.en;
  const owner = await getSenderEmail(uid);
  const recips = confirmedRecipients(u);
  const pauseDate = dateFor(u, acc.pauseAt - DAY_MS);
  const deleteDate = dateFor(u, acc.deleteAt);

  if (action === "grace") {
    if (owner !== "-") {
      await sendMail(getTransporter, owner, tx.sub_graceOwnerSubject(), withNote(tx, tx.sub_graceOwnerBody(owner, pauseDate)));
    }
    for (const email of recips) {
      await sendMail(getTransporter, email, tx.sub_graceRecipSubject(owner), withNote(tx, tx.sub_graceRecipBody(owner, pauseDate)));
    }
    await pushOwner(u, tx.sub_pushGrace(owner, pauseDate));
  } else if (action === "idle") {
    if (owner !== "-") {
      await sendMail(getTransporter, owner, tx.sub_idleOwnerSubject(), withNote(tx, tx.sub_idleOwnerBody(owner, deleteDate)));
    }
    for (const email of recips) {
      await sendMail(getTransporter, email, tx.sub_idleRecipSubject(owner), withNote(tx, tx.sub_idleRecipBody(owner)));
    }
    await pushOwner(u, tx.sub_pushIdle());
  } else if (action === "again") {
    for (const email of recips) {
      await sendMail(getTransporter, email, tx.sub_againRecipSubject(owner), withNote(tx, tx.sub_againRecipBody(owner)));
    }
  } else if (action === "delete") {
    if (owner !== "-") {
      await sendMail(getTransporter, owner, tx.sub_deletedOwnerSubject(), withNote(tx, forStore(u, tx.sub_deletedOwnerBody(owner))));
    }
    await cancelPlaySubscription(u, uid);
    await ref.delete();
    await removeSubscriptionRecords(uid);
    try {
      await getAuth().deleteUser(uid);
    } catch (err) {
      if (err.code !== "auth/user-not-found") console.error("Could not delete auth user", uid, err);
    }
    console.log("Deleted account after 12 months paused", uid);
  }
  console.log("Subscription phase", action, "for user", uid);
  return action;
}

// Push-notiser i telefonen under gratisperioden: en informationsnotis (m1)
// och en påminnelse om att prenumerera inför slutet (m5).
// Varje notis skickas en gång; markeringen sparas innan den skickas.
async function sendTrialPush(uid, now) {
  const db = getFirestore();
  const ref = db.collection("users").doc(uid);
  let u = null;
  let kind = null;
  await db.runTransaction(async (t) => {
    kind = null;
    const snap = await t.get(ref);
    if (!snap.exists) return;
    u = snap.data();
    if (!u.freeStart || !u.freeUntil || now >= u.freeUntil || paidUntil(u) > now) return;
    if (!hasTokens(u)) return;
    const done = u.subPush || {};
    if (!done.m5 && now >= subscribeFrom(u)) kind = "m5";
    else if (!done.m1 && !done.m5 && now >= firstNoticeAt(u)) kind = "m1";
    if (!kind) return;
    const mark = kind === "m5" ? { m1: true, m5: true } : { m1: true };
    t.set(ref, { subPush: Object.assign({}, done, mark) }, { merge: true });
  });
  if (!kind) return;
  const tx = T[normLang(u.lang)] && T[normLang(u.lang)].sub_pushMonth1 ? T[normLang(u.lang)] : T.en;
  const body = kind === "m5"
    ? tx.sub_pushMonth5("", dateFor(u, u.freeUntil))
    : tx.sub_pushMonth1("", dateFor(u, u.freeUntil - DAY_MS));
  await pushOwner(u, body);
  console.log("Trial push", kind, "sent for user", uid);
}

// Påminnelse med mejl och push-notis 7 dagar innan Google Play drar pengar,
// både före den första betalningen (när gratismånaden slutar) och före varje
// årlig förnyelse. Skickas en gång per förnyelsedatum (fältet subRenew).
const RENEW_NOTICE_DAYS = 7;
const PLAY_SUBS_URL =
  `https://play.google.com/store/account/subscriptions?sku=${SUB_ID}&package=${PACKAGE_NAME}`;

// HTML-version av mejlet där orden "Google Play" blir länkar till
// prenumerationssidan i Google Play.
function renewHtml(text) {
  const link = `<a href="${PLAY_SUBS_URL}">Google Play</a>`;
  return "<div style=\"font-family:sans-serif;font-size:15px;line-height:1.5\">" +
    esc(text).split("Google Play").join(link).replace(/\n/g, "<br>") + "</div>";
}

function priceText(u) {
  const p = u.sub && u.sub.price;
  if (!p || !p.currency) return "€1";
  try {
    return new Intl.NumberFormat(normLang(u.lang), { style: "currency", currency: p.currency }).format(p.amount);
  } catch (err) {
    return `${p.amount} ${p.currency}`;
  }
}

async function sendRenewReminder(uid, getTransporter, now) {
  const db = getFirestore();
  const ref = db.collection("users").doc(uid);
  let u = null;
  let due = false;
  await db.runTransaction(async (t) => {
    due = false;
    const snap = await t.get(ref);
    if (!snap.exists) return;
    u = snap.data();
    const s = u.sub;
    if (!s || !s.autoRenew || !s.expiry || s.state !== "SUBSCRIPTION_STATE_ACTIVE") return;
    if (s.expiry <= now || s.expiry - now > RENEW_NOTICE_DAYS * DAY_MS) return;
    if (u.subRenew === s.expiry) return;
    t.set(ref, { subRenew: s.expiry }, { merge: true });
    due = true;
  });
  if (!due) return;
  const lang = normLang(u.lang);
  const tx = T[lang] && T[lang].sub_renewSubject ? T[lang] : T.en;
  const price = priceText(u);
  const date = dateFor(u, u.sub.expiry);
  const owner = await getSenderEmail(uid);
  if (owner && owner !== "-") {
    const body = withNote(tx, tx.sub_renewBody(price, date));
    // Textversionen får adressen utskriven, HTML-versionen en länk på "Google Play".
    const text = body.replace("\n\n— FEEL/FINE", `\n\n${PLAY_SUBS_URL}\n\n— FEEL/FINE`);
    await sendMail(getTransporter, owner, tx.sub_renewSubject(price, date), text, renewHtml(body));
  }
  // Ett tryck på notisen öppnar appen, som går vidare till prenumerationssidan i Google Play.
  if (hasTokens(u)) await pushOwner(u, tx.sub_pushRenew(price, date), { open: "manage_sub" });
  console.log("Renewal reminder sent for user", uid);
}

// ---- Google Play Developer API ----
const playAuth = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/androidpublisher"] });

async function fetchPlaySubscription(token) {
  const client = await playAuth.getClient();
  const url =
    "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/" +
    `${PACKAGE_NAME}/purchases/subscriptionsv2/tokens/${encodeURIComponent(token)}`;
  const res = await client.request({ url });
  return res.data || {};
}

function subFromPlay(d, token, now) {
  let expiry = 0;
  let autoRenew = false;
  let productId = "";
  let price = null;
  for (const it of Array.isArray(d.lineItems) ? d.lineItems : []) {
    const e = Date.parse(it.expiryTime || "") || 0;
    if (e >= expiry) {
      expiry = e;
      autoRenew = !!(it.autoRenewingPlan && it.autoRenewingPlan.autoRenewEnabled);
      productId = it.productId || "";
      const rp = it.autoRenewingPlan && it.autoRenewingPlan.recurringPrice;
      price = rp && rp.currencyCode
        ? { currency: rp.currencyCode, amount: Number(rp.units || 0) + (rp.nanos || 0) / 1e9 }
        : null;
    }
  }
  return { token, state: d.subscriptionState || "", expiry, autoRenew, productId, price, checkedAt: now };
}

function tokenKey(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// Hämtar köpet från Google Play och sparar det på rätt konto.
// expectUid sätts när appen anropar; annars tas kontot från köpet.
async function syncPurchase(token, expectUid, now) {
  const d = await fetchPlaySubscription(token);
  const sub = subFromPlay(d, token, now);
  if (sub.productId && sub.productId !== SUB_ID) throw new Error("wrong-product");
  const db = getFirestore();
  const owner = d.externalAccountIdentifiers && d.externalAccountIdentifiers.obfuscatedExternalAccountId;
  const keyRef = db.collection("subTokens").doc(tokenKey(token));
  let uid = owner || expectUid || null;
  if (!owner) {
    const k = await keyRef.get();
    if (k.exists) uid = k.data().uid;
  }
  if (!uid) return null;
  if (expectUid && uid !== expectUid) throw new HttpsError("permission-denied", "other-account");
  const ref = db.collection("users").doc(uid);
  await db.runTransaction(async (t) => {
    const snap = await t.get(ref);
    const k = await t.get(keyRef);
    if (k.exists && k.data().uid !== uid) throw new HttpsError("permission-denied", "other-account");
    if (!snap.exists) return;
    const old = snap.data().sub;
    // Behåll det köp som gäller längst, eller uppdatera samma köp.
    if (!old || old.token === token || sub.expiry >= (old.expiry || 0)) {
      t.set(ref, { sub }, { merge: true });
    }
    if (!k.exists) t.set(keyRef, { uid, createdAt: now });
  });
  return uid;
}

// ---- App Store (iPhone) ----
const appstore = require("./appstore");

// Kontrollerar en App Store-transaktion (JWS från StoreKit 2 eller från en avisering) och sparar den på
// rätt konto. Kontot tas från appen (expectUid) eller från en tidigare kontroll av samma köp.
async function syncApplePurchase(jws, expectUid, now, renewal) {
  const tx = appstore.verifyJws(jws);
  if (tx.bundleId !== PACKAGE_NAME) throw new HttpsError("invalid-argument", "wrong-app");
  if (tx.productId !== SUB_ID) throw new HttpsError("invalid-argument", "wrong-product");
  const orig = String(tx.originalTransactionId || "");
  if (!orig) throw new HttpsError("invalid-argument", "no-transaction");
  const db = getFirestore();
  const keyRef = db.collection("subTokens").doc(tokenKey("apple:" + orig));
  let uid = expectUid || null;
  if (!uid) {
    const k = await keyRef.get();
    if (k.exists) uid = k.data().uid;
  }
  if (!uid) return null;
  const ref = db.collection("users").doc(uid);
  await db.runTransaction(async (t) => {
    const snap = await t.get(ref);
    const k = await t.get(keyRef);
    if (k.exists && k.data().uid !== uid) throw new HttpsError("permission-denied", "other-account");
    if (!snap.exists) return;
    const old = snap.data().sub;
    const sub = appstore.subFromApple(tx, renewal, old, now);
    sub.signedAt = Number(tx.signedDate) || now;
    // Samma köp: det senast signerade gäller (aviseringar kan komma i fel ordning). Annat köp: det som gäller längst.
    const same = old && old.store === "app_store" && old.token === sub.token;
    if (!old || (same ? sub.signedAt >= (old.signedAt || 0) : sub.expiry >= (old.expiry || 0))) {
      t.set(ref, { sub }, { merge: true });
    }
    if (!k.exists) t.set(keyRef, { uid, createdAt: now, store: "app_store" });
  });
  return uid;
}

// Aviseringar från App Store (förnyelse, uppsägning, misslyckad betalning, återbetalning ...).
// Adressen läggs in i App Store Connect, för både Production och Sandbox (version 2).
exports.appStoreNotification = onRequest(
  { region: REGION, secrets: SECRETS },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).send("POST only");
      return;
    }
    let n;
    try {
      n = appstore.verifyJws(req.body && req.body.signedPayload);
    } catch (err) {
      console.error("appStoreNotification: bad payload", err.message || err);
      res.status(400).send("bad payload");
      return;
    }
    const d = n.data || {};
    if (n.notificationType === "TEST") {
      console.log("App Store test notification received", d.environment);
      res.status(200).send("ok");
      return;
    }
    if (d.bundleId && d.bundleId !== PACKAGE_NAME) {
      res.status(200).send("other app");
      return;
    }
    const now = Date.now();
    try {
      let renewal = null;
      if (d.signedRenewalInfo) renewal = appstore.verifyJws(d.signedRenewalInfo);
      if (d.signedTransactionInfo) {
        const uid = await syncApplePurchase(d.signedTransactionInfo, null, now, renewal);
        if (uid) await processSubscription(uid, lazyTransporter, now);
        else console.log("appStoreNotification: no account yet for", n.notificationType);
      }
      res.status(200).send("ok");
    } catch (err) {
      console.error("appStoreNotification failed", n.notificationType, err);
      // 500 gör att Apple försöker igen senare.
      res.status(500).send("error");
    }
  }
);

let sharedTransporter = null;
function lazyTransporter() {
  if (!sharedTransporter) sharedTransporter = makeTransporter();
  return sharedTransporter;
}

function statusFor(u, now) {
  const acc = accessOf(u, now);
  const s = u.sub || {};
  return {
    phase: acc.phase === "delete" ? "idle" : acc.phase,
    freeStart: u.freeStart || 0,
    freeUntil: u.freeUntil || 0,
    paidUntil: paidUntil(u),
    autoRenew: !!s.autoRenew,
    pauseAt: acc.pauseAt || 0,
    deleteAt: acc.deleteAt || 0,
  };
}

// Anropas av appen vid start: ger gratisperioden och returnerar status.
exports.subscriptionStatus = onCall(
  { region: REGION, secrets: SECRETS },
  async (request) => {
    if (!request.auth) throw new HttpsError("unauthenticated", "unauthenticated");
    const uid = request.auth.uid;
    const ref = getFirestore().collection("users").doc(uid);
    const now = Date.now();
    // v7: används för att se om innehavaren har öppnat appen.
    await ref.update({ lastOpenAt: now }).catch(() => {});
    await ensureFreePeriod(ref, now);
    await processSubscription(uid, lazyTransporter, now);
    const snap = await ref.get();
    return statusFor(snap.exists ? snap.data() : {}, now);
  }
);

// Anropas av appen efter ett köp eller när köp återställs.
exports.verifySubscription = onCall(
  { region: REGION, secrets: SECRETS },
  async (request) => {
    if (!request.auth) throw new HttpsError("unauthenticated", "unauthenticated");
    const token = request.data && request.data.token;
    const apple = request.data && request.data.store === "app_store";
    if (typeof token !== "string" || token.length < 10 || token.length > (apple ? 16384 : 4096)) {
      throw new HttpsError("invalid-argument", "token");
    }
    const uid = request.auth.uid;
    const now = Date.now();
    try {
      if (apple) await syncApplePurchase(token, uid, now, null);
      else await syncPurchase(token, uid, now);
    } catch (err) {
      if (err instanceof HttpsError) throw err;
      console.error("verifySubscription failed for", uid, apple ? "(App Store)" : "(Play)", err.message || err);
      throw new HttpsError(apple ? "invalid-argument" : "unavailable", apple ? "app-store" : "play-api");
    }
    await processSubscription(uid, lazyTransporter, now);
    const snap = await getFirestore().collection("users").doc(uid).get();
    return statusFor(snap.exists ? snap.data() : {}, now);
  }
);

// Realtidsnotiser från Google Play (förnyelse, uppsägning, misslyckad betalning ...).
exports.playBillingNotification = onMessagePublished(
  { topic: RTDN_TOPIC, region: REGION, secrets: SECRETS },
  async (event) => {
    const msg = event.data && event.data.message && event.data.message.json;
    if (!msg || msg.testNotification) {
      console.log("Play test notification received");
      return;
    }
    if (msg.packageName !== PACKAGE_NAME) return;
    const n = msg.subscriptionNotification;
    if (!n || !n.purchaseToken) return;
    const now = Date.now();
    try {
      const uid = await syncPurchase(n.purchaseToken, null, now);
      if (uid) await processSubscription(uid, lazyTransporter, now);
    } catch (err) {
      console.error("playBillingNotification failed", n.notificationType, err);
    }
  }
);

// Körs varje timme: ger gratisperioder, kontrollerar köp som snart går ut
// och byter fas (mejl till innehavare och mottagare, radering).
exports.processSubscriptions = onSchedule(
  { schedule: "every 60 minutes", region: REGION, secrets: SECRETS, timeoutSeconds: 540 },
  async () => {
    const db = getFirestore();
    const snapshot = await db.collection("users").get();
    const now = Date.now();
    for (const doc of snapshot.docs) {
      const u = doc.data();
      try {
        if (!u.freeUntil) {
          await ensureFreePeriod(doc.ref, now);
          continue;
        }
        const s = u.sub;
        // Kontrollera köp som snart går ut eller förnyas, så att påminnelsen
        // inte skickas för en prenumeration som redan har sagts upp.
        // App Store-köp uppdateras av Apples aviseringar (appStoreNotification) och när appen startar.
        if (s && s.token && s.store !== "app_store" && s.expiry < now + (RENEW_NOTICE_DAYS + 1) * DAY_MS &&
            now - (s.checkedAt || 0) > 6 * 60 * 60 * 1000) {
          try {
            await syncPurchase(s.token, doc.id, now);
          } catch (err) {
            console.error("Could not refresh purchase for", doc.id, err.message || err);
          }
        }
        await processSubscription(doc.id, lazyTransporter, now);
        await sendTrialPush(doc.id, now);
        await sendRenewReminder(doc.id, lazyTransporter, now);
      } catch (err) {
        console.error("processSubscriptions failed for", doc.id, err);
      }
    }
  }
);

// En gång i veckan: ta bort prenumerationsposter för konton som inte längre finns.
exports.cleanupSubscriptionRecords = onSchedule(
  { schedule: "every monday 03:00", timeZone: "Europe/Stockholm", region: REGION, timeoutSeconds: 540 },
  async () => {
    const snap = await getFirestore().collection("trials").get();
    const ids = snap.docs.map((d) => d.id);
    for (let i = 0; i < ids.length; i += 100) {
      const batch = ids.slice(i, i + 100);
      const res = await getAuth().getUsers(batch.map((uid) => ({ uid })));
      for (const missing of res.notFound) {
        await removeSubscriptionRecords(missing.uid);
        console.log("Removed subscription records for deleted user", missing.uid);
      }
    }
  }
);

// ---------------------------------------------------------------
// v7: tre dagar utan incheckning, stopp efter 30 dagar och radering.
//   - Dag 3 i följd utan incheckning: varningsmejlet får ett extra stycke
//     om att mottagaren kan sluta ta emot mejlen.
//   - Dag 31: inga fler varningar. Mottagarna och innehavaren får besked.
//     Kontot raderas efter ytterligare 30 dagar om appen inte öppnas.
//   - När den sista mottagaren slutat ta emot varningar: innehavaren får
//     besked, och kontot raderas efter 30 dagar om appen inte öppnas.
//   - Vid all radering sägs en eventuell prenumeration i Google Play upp.
// ---------------------------------------------------------------
{
  const V4 = require("./texts_v4");
  for (const l of Object.keys(V4)) T[l] = Object.assign({}, T[l] || {}, V4[l]);
}
const DAY3 = 3;
const SILENT_DAYS = 30;
const CLOSE_DAYS = 30;

function txV4(u) {
  const l = normLang(u.lang);
  return T[l] && T[l].v4_warnDay3 ? T[l] : T.en;
}

// Antal dagar i följd utan incheckning, i dag inräknad.
function missedDays(u, localDate) {
  if (u.lastCheckin) return daysBetween(u.lastCheckin, localDate);
  if (u.noCheckinSince) return daysBetween(u.noCheckinSince, localDate) + 1;
  return 1;
}

function silenceBase(u) {
  return u.lastCheckin || u.noCheckinSince || "";
}

// Lägger stycket för dag 3 före stycket med avregistreringslänken.
function addDay3(body, stop, tx) {
  const i = body.indexOf(stop);
  const p = i < 0 ? -1 : body.lastIndexOf("\n\n", i);
  if (p < 0) return body;
  return body.slice(0, p) + "\n\n" + tx.v4_warnDay3() + body.slice(p);
}

function millis(v) {
  if (!v) return 0;
  if (typeof v === "number") return v;
  if (typeof v.toMillis === "function") return v.toMillis();
  return 0;
}

// Senaste gången innehavaren öppnade appen eller checkade in.
function lastActive(u) {
  return Math.max(millis(u.lastOpenAt), millis(u.lastCheckinAt));
}

// Säger upp prenumerationen i Google Play. Det betalda året gäller ut,
// men inga fler betalningar dras.
async function cancelPlaySubscription(u, uid) {
  const s = u && u.sub;
  if (!s || !s.token || !s.autoRenew || !s.expiry || s.expiry <= Date.now()) return false;
  // En prenumeration i App Store kan bara användaren själv säga upp (Inställningar → namnet → Prenumerationer).
  if (s.store === "app_store") return false;
  try {
    const client = await playAuth.getClient();
    await client.request({
      method: "POST",
      url:
        "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/" +
        `${PACKAGE_NAME}/purchases/subscriptions/${SUB_ID}/tokens/${encodeURIComponent(s.token)}:cancel`,
    });
    console.log("Cancelled Play subscription for user", uid);
    return true;
  } catch (err) {
    console.error("Could not cancel Play subscription for", uid, err.message || err);
    return false;
  }
}

// Raderar kontot om check(data) fortfarande stämmer, säger upp prenumerationen
// och skickar ett sista mejl till innehavaren och mottagarna.
async function closeAccount(uid, reason, check, getTransporter, now) {
  const db = getFirestore();
  const ref = db.collection("users").doc(uid);
  let u = null;
  await db.runTransaction(async (t) => {
    u = null;
    const snap = await t.get(ref);
    if (!snap.exists) return;
    const d = snap.data();
    if (!check(d)) return;
    u = d;
    t.delete(ref);
  });
  if (!u) return false;
  const owner = await getSenderEmail(uid);
  await cancelPlaySubscription(u, uid);
  await removeSubscriptionRecords(uid);
  try {
    await getAuth().deleteUser(uid);
  } catch (err) {
    if (err.code !== "auth/user-not-found") console.error("Could not delete auth user", uid, err);
  }
  const tx = txV4(u);
  const recent = getEntries(u)
    .filter((e) => e.status === "unsubscribed" && millis(e.unsubAt) > now - 90 * DAY_MS)
    .map((e) => e.email);
  const recips = [...new Set([...confirmedRecipients(u), ...recent])];
  if (owner !== "-") {
    await sendMail(getTransporter, owner, tx.v4_closedOwnerSubject(), withNote(tx, tx.v4_closedOwnerBody()));
    for (const email of recips) {
      await sendMail(getTransporter, email, tx.v4_closedRecipSubject(owner), withNote(tx, tx.v4_closedRecipBody(owner)));
    }
  }
  console.log("Closed account", uid, "reason:", reason, "recipient mails:", recips.length);
  return true;
}

function orphanCanClose(d, now) {
  return !!d.orphanAt && confirmedRecipients(d).length === 0 &&
    lastActive(d) <= d.orphanAt && now >= d.orphanAt + CLOSE_DAYS * DAY_MS;
}

function silentCanClose(d, now) {
  return !!d.silentEnd && d.silentEnd.base === silenceBase(d) &&
    lastActive(d) <= d.silentEnd.at && now >= d.silentEnd.at + CLOSE_DAYS * DAY_MS;
}

async function processQuietAccount(uid, getTransporter, now) {
  const db = getFirestore();
  const ref = db.collection("users").doc(uid);
  let u = null;
  let kind = null;
  let at = 0;
  await db.runTransaction(async (t) => {
    kind = null;
    const snap = await t.get(ref);
    if (!snap.exists) return;
    u = snap.data();
    const confirmed = confirmedRecipients(u);

    // Ingen godkänd mottagare kvar efter att den sista slutat ta emot varningar.
    if (u.orphanAt) {
      if (confirmed.length > 0 || lastActive(u) > u.orphanAt) {
        t.update(ref, { orphanAt: FieldValue.delete(), orphanNotified: FieldValue.delete() });
        return;
      }
      if (!u.orphanNotified) {
        t.update(ref, { orphanNotified: true });
        kind = "orphan";
        at = u.orphanAt;
        return;
      }
      if (orphanCanClose(u, now)) kind = "closeOrphan";
      return;
    }

    // 30 dagar i följd utan incheckning.
    const base = silenceBase(u);
    if (u.silentEnd) {
      if (u.silentEnd.base !== base) {
        t.update(ref, { silentEnd: FieldValue.delete() });
        return;
      }
      if (silentCanClose(u, now)) kind = "closeSilent";
      return;
    }
    if (confirmed.length === 0 || !base || isPaused(u, now)) return;
    if (missedDays(u, localDateString(u, now)) <= SILENT_DAYS) return;
    t.update(ref, { silentEnd: { base, at: now } });
    kind = "silent";
    at = now;
  });
  if (!kind) return null;

  if (kind === "closeOrphan") {
    await closeAccount(uid, "no recipients", (d) => orphanCanClose(d, now), getTransporter, now);
    return kind;
  }
  if (kind === "closeSilent") {
    await closeAccount(uid, "no check-in", (d) => silentCanClose(d, now), getTransporter, now);
    return kind;
  }

  const tx = txV4(u);
  const owner = await getSenderEmail(uid);
  const date = dateFor(u, at + CLOSE_DAYS * DAY_MS);
  if (kind === "orphan") {
    if (owner !== "-") {
      await sendMail(getTransporter, owner, tx.v4_orphanOwnerSubject(), withNote(tx, tx.v4_orphanOwnerBody("", date)));
    }
    await pushOwner(u, tx.v4_pushOrphan("", date));
  } else if (kind === "silent") {
    for (const email of confirmedRecipients(u)) {
      await sendMail(getTransporter, email, tx.v4_silentRecipSubject(owner), withNote(tx, tx.v4_silentRecipBody(owner, date)));
    }
    if (owner !== "-") {
      await sendMail(getTransporter, owner, tx.v4_silentOwnerSubject(), withNote(tx, tx.v4_silentOwnerBody("", date)));
    }
    await pushOwner(u, tx.v4_pushSilent("", date));
  }
  console.log("Quiet account", kind, "for user", uid);
  return kind;
}
