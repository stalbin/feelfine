#!/usr/bin/env python3
"""Stoppar dubbla godkännandemejl i FEEL/FINE (functions/index.js).

Servern reserverar adresserna i databasen INNAN den skickar, så att två
samtidiga anrop inte kan skicka samma mejl två gånger.
Dessutom får omsändning av obesvarade förfrågningar ske först efter 24 timmar.

Användning:
    python3 fix_double_send.py ~/feelfine
"""
import os, re, shutil, sys

if len(sys.argv) != 2:
    print("Användning: python3 fix_double_send.py ~/feelfine")
    sys.exit(1)
path = os.path.join(os.path.abspath(os.path.expanduser(sys.argv[1])), "functions", "index.js")
if not os.path.isfile(path):
    print("AVBRUTET: hittar inte", path); sys.exit(1)
js = open(path, encoding="utf-8").read()
if "claimed by this call" in js:
    print("Redan rättat."); sys.exit(0)

start = js.find("exports.requestRecipientConfirmation = onCall(")
end_marker = js.find("exports.recipientAction")
if start < 0 or end_marker < 0 or end_marker < start:
    print("AVBRUTET: hittar inte funktionerna i index.js. Inget ändrat."); sys.exit(1)
# slutet = raden med bindestreck före kommentaren till recipientAction
cut = js.rfind("// ------", 0, end_marker)
cut = js.rfind("// ------", 0, cut)
old = js[start:cut]
if "async (request) =>" not in old or "sendMail" not in old or "sentAt" not in old:
    print("AVBRUTET: funktionen ser annorlunda ut än väntat. Inget ändrat."); sys.exit(1)

new = r'''exports.requestRecipientConfirmation = onCall(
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
        const yes = makeLink({ a: "confirm", u: uid, e: email, x, l: lang });
        const no = makeLink({ a: "decline", u: uid, e: email, x, l: lang });
        try {
          await transporter.sendMail({
            from: SMTP_FROM.value().trim(),
            to: email,
            subject: tx.reqSubject(sender),
            text: tx.reqBody(sender, yes, no),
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

    return { sent: toSend.length - failedEmails.length, failed: failedEmails.length, declined };
  }
);

'''
out = js[:start] + new + js[cut:]
out2, n = re.subn(r"RESEND_MS = 10 \* 60 \* 1000;", "RESEND_MS = 24 * 60 * 60 * 1000;", out)
shutil.copyfile(path, path + ".bak-send")
open(path, "w", encoding="utf-8").write(out2)
print("Rättade functions/index.js (original sparat som index.js.bak-send).")
print("RESEND_MS ändrad till 24 timmar." if n else "OBS: hittade inte raden RESEND_MS, kontrollera själv.")
