# FEEL/FINE på iPhone

Appen byggs i **Codemagic** (Mac i molnet) från GitHub-repot och laddas upp till TestFlight. Ingen egen Mac behövs.

## Klart i koden
- Bundle-id `frl.albinsson.feelfine`, visningsnamn FEEL/FINE, 15 språk, ikon utan genomskinlighet.
- Push-behörighet (`ios/Runner/Runner.entitlements`, `aps-environment`) och bakgrundsläge för push.
- Krypteringsfrågan besvarad i `Info.plist` (`ITSAppUsesNonExemptEncryption` = false).
- Uppdateringsrutan körs bara på Android.
- Prenumerationen: köp via App Store på iPhone (introduktionserbjudandet läggs på automatiskt), länk till App Stores prenumerationssida, och egna texter med App Store i stället för Google Play (`*_ios` i `lib/strings_sub.dart`).
- `codemagic.yaml`: arbetsflödet `ios-testflight`.

## Det du gör (i den här ordningen)
1. **Apple Developer Program** (99 USD/år): developer.apple.com → Account → Enroll.
2. **App Store Connect → Appar → +**: ny app, plattform iOS, namn FEEL/FINE (måste vara unikt i App Store), bundle-id `frl.albinsson.feelfine` (registreras först under Certificates, Identifiers & Profiles → Identifiers, med *Push Notifications* och *In-App Purchase* ikryssade). Skriv upp appens **Apple ID** (en siffra).
3. **Firebase Console → Projektinställningar → Lägg till app → iOS**, bundle-id `frl.albinsson.feelfine`. Ladda ner `GoogleService-Info.plist` och lägg den i `~/feelfine/ios/Runner/`. Säg till, så uppdaterar jag `lib/firebase_options.dart` (iOS-delen saknas i dag, så appen startar inte på iPhone förrän detta är gjort).
4. **Push:** developer.apple.com → Keys → + → *Apple Push Notifications service (APNs)*. Ladda ner `.p8`-filen och ladda upp den i Firebase Console → Projektinställningar → Cloud Messaging → Apple-appkonfiguration (med Key ID och Team ID). Nyckeln hanterar du själv.
5. **App Store Connect → Användare och åtkomst → Integrationer → App Store Connect API**: skapa en nyckel med rollen *App Manager*. Ladda ner `.p8`-filen (går bara en gång).
6. **Codemagic** (codemagic.io, logga in med GitHub): lägg till repot `stalbin/feelfine`. Under Teams → Integrations → App Store Connect lägger du in API-nyckeln med namnet `FEELFINE_ASC`. Sätt `APP_STORE_APPLE_ID` i `codemagic.yaml` (jag gör det om du ger mig siffran).
7. **Prenumerationen i App Store Connect → Appen → Prenumerationer**: grupp *FEEL/FINE*, produkt-id `feelfine_yearly`, varaktighet 1 år, pris €0,99 eller €1 (närmaste prisnivå), introduktionserbjudande *Gratis* i 1 månad för nya prenumeranter.
8. Starta bygget i Codemagic → appen hamnar i TestFlight → installera TestFlight på iPhonen och prova.

## Kvar att bygga på servern (innan iPhone-appen släpps)
- **Kontroll av köp från App Store:** `verifySubscription` kan i dag bara kontrollera köp från Google Play. Den ska få kontrollera App Store-köp via App Store Server API och ta emot Apples aviseringar (App Store Server Notifications V2) om förnyelse och uppsägning.
- **Uppsägning vid radering:** Apple låter inte utvecklare säga upp en prenumeration. För konton som prenumererar via App Store ska mejlen vid radering därför säga "säg upp prenumerationen i App Store" i stället för "prenumerationen är uppsagd".
- **Butikstext och integritetsuppgifter** i App Store Connect (texten i `BUTIKSTEXT-HEL.txt` kan återanvändas, med App Store i stället för Google Play).
