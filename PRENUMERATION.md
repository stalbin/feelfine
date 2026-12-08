# Prenumeration i FEEL/FINE (version 1.1.0+8)

## Så fungerar det
| Tid | Vad som händer |
|---|---|
| Första start av version 1.1.0 | Servern ger en månads gratisperiod (`freeStart`, `freeUntil`). Konton som redan fått sex månader behåller sitt slutdatum. |
| 7 dagar | En informationspopup i appen och en push-notis i telefonen. (Konton med sex månader: efter 1 månad.) |
| 7 dagar före gratisperiodens slut | En popup med knappen **Prenumeration** och en push-notis i telefonen. Först då går det att prenumerera. Köpet använder erbjudandet `freemonth`, så den första betalningen sker en månad efter köpet, alltså efter gratisperiodens slut. (Konton med sex månader: en månad före slutet.) |
| 7 dagar före varje betalning | Innehavaren får mejl och en push-notis med datum och pris och information om hur man säger upp prenumerationen. Gäller före den första betalningen när gratismånaden slutar och före varje årlig förnyelse (fältet `subRenew`). |
| 1 månad utan prenumeration | Innehavaren får mejl och en push-notis. Godkända mottagare får mejl om att bevakningen pausas om 30 dagar. Varningarna fortsätter. |
| 2 månader | Bevakningen pausas: inga varningar, påminnelser eller incheckningsmejl. Innehavaren och mottagarna får ett sista mejl. |
| 14 månader | Kontot raderas, alltså 12 månader efter att det pausades. Innehavaren får ett mejl. |
| Förnyelse när som helst | Bevakningen blir aktiv igen, och mottagarna får mejl om det. |

Detsamma gäller när en betald prenumeration går ut: räkningen börjar från det datum då den slutar gälla.

## Kod
- `lib/subscription.dart`: köp, popuper, banner och prenumerationssidan.
- `lib/strings_sub.dart`: texterna i appen (15 språk).
- `functions/index.js`, avsnittet "v5": funktionerna `subscriptionStatus`, `verifySubscription`, `playBillingNotification`, `processSubscriptions` (varje timme) och `cleanupSubscriptionRecords` (varje måndag).
- `functions/texts_sub.js`: texterna i mejl och notiser (15 språk).
- `firestore.rules`: `freeStart`, `freeUntil`, `sub`, `subFlow`, `subPush` och `subRenew` kan bara skrivas av servern.
- `public/privacy*.html`: avsnittet om prenumerationen.

## Engångsinställningar

### Play Console
1. Ladda upp AAB-filen 1.1.0+8 till det slutna testet. Prenumerationer kan inte skapas förrän en version med Billing finns uppladdad.
2. **Tjäna pengar → Produkter → Prenumerationer → Skapa prenumeration**
   - Produkt-id: `feelfine_yearly`
   - Basplan: id `yearly`, **Förnyas automatiskt**, faktureringsperiod **1 år**, pris **€1** (moms ingår). Aktivera den.
   - Erbjudande: id `freemonth`, kvalificering **Ny kund**, fas **Gratis provperiod 1 månad**. Aktivera det.
3. **Tjäna pengar → Konfiguration för intäktsgenerering → Realtidsaviseringar**: ämnesnamnet `projects/feelfine-acf3d/topics/play-billing`. Klicka **Skicka testavisering**.
4. **Användare och behörigheter → Bjud in nya användare**: tjänstekontot `967226356621-compute@developer.gserviceaccount.com`, med behörigheterna *Visa ekonomisk information* och *Hantera beställningar och prenumerationer*, för FEEL/FINE.
5. **Inställningar → Licenstestning**: lägg till dina testkonton, så kan de köpa utan att betala.
6. **Appens innehåll → Datasäkerhet**: lägg till **Köphistorik** (insamlas, krävs för appens funktion, delas inte).

### Google Cloud (projektet feelfine-acf3d)
1. Aktivera **Google Play Android Developer API**.
2. När funktionerna är driftsatta: ge `google-play-developer-notifications@system.gserviceaccount.com` rollen **Pub/Sub Publisher** på ämnet `play-billing`.

### Driftsättning
```
cd ~/feelfine
firebase deploy --only functions,firestore:rules,hosting
```
Driftsätt när version 1.1.0 släpps. Funktionen `processSubscriptions` ger gratisperioden till alla konton som saknar den, även till dem som inte har uppdaterat appen än.

## Konton som inte används (v7, version 1.1.3+11)
| Händelse | Vad som händer |
|---|---|
| Dag 3 i följd utan incheckning | Varningsmejlet får ett stycke om att mottagaren kan sluta ta emot mejlen. Avregistreringssidan förklarar att kontot raderas när ingen tar emot varningar längre. |
| Dag 31 utan incheckning | Inga fler varningar. Mottagarna och innehavaren får mejl, och innehavaren får också en push-notis (`silentEnd`). |
| Den sista godkända mottagaren slutar ta emot varningar | Innehavaren får mejl och en push-notis (`orphanAt`). |
| 30 dagar efter något av ovanstående, utan att appen har öppnats och utan incheckning | Kontot raderas. Innehavaren och mottagarna får ett sista mejl. |
| All radering (även i appen och efter 12 månader som pausat) | En eventuell prenumeration sägs upp via Play Developer API (`purchases.subscriptions.cancel`). |

`lastOpenAt` sätts av `subscriptionStatus` varje gång appen startar. Koden finns i `functions/index.js` (avsnittet "v7") och texterna i `functions/texts_v4.js`.
