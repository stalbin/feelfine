
import 'dart:io' show Directory, File, Platform;
import 'dart:ui' show PlatformDispatcher;
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart' show defaultTargetPlatform, TargetPlatform, kDebugMode;
import 'package:material_ui/material_ui.dart';
import 'package:flutter_localizations/flutter_localizations.dart'
    hide GlobalMaterialLocalizations;
import 'package:material_ui/material_ui.dart';
import 'firebase_options.dart';
import 'strings_extra.dart';
import 'strings_v2.dart';
import 'strings_sub.dart';
import 'subscription.dart';
import 'app_update.dart';

const appName = 'FEEL/FINE';

// ---------------------------------------------------------------
// Languages
// ---------------------------------------------------------------
const supportedLangs = ['en', 'fr', 'es', 'de', 'pl', 'sv', 'da', 'no', 'fi', 'pt', 'it', 'uk', 'ja', 'zh', 'zh-TW'];
const langNames = {
  'en': 'English',
  'fr': 'Français',
  'es': 'Español',
  'de': 'Deutsch',
  'pl': 'Polski',
  'sv': 'Svenska',
  'da': 'Dansk',
  'no': 'Norsk',
  'fi': 'Suomi',
  'pt': 'Português',
  'it': 'Italiano',
  'uk': 'Українська',
  'ja': '日本語',
  'zh': '简体中文',
  'zh-TW': '繁體中文',
};

String detectLang() {
  final loc = PlatformDispatcher.instance.locale;
  var code = loc.languageCode;
  if (code == 'nb' || code == 'nn') code = 'no';
  if (code == 'zh') {
    final trad = loc.scriptCode == 'Hant' ||
        loc.countryCode == 'TW' ||
        loc.countryCode == 'HK' ||
        loc.countryCode == 'MO';
    code = trad ? 'zh-TW' : 'zh';
  }
  return supportedLangs.contains(code) ? code : 'en';
}

Locale localeFor(String c) {
  if (c == 'zh-TW') {
    return const Locale.fromSubtags(
        languageCode: 'zh', scriptCode: 'Hant', countryCode: 'TW');
  }
  if (c == 'zh') {
    return const Locale.fromSubtags(
        languageCode: 'zh', scriptCode: 'Hans', countryCode: 'CN');
  }
  return Locale(c);
}

final ValueNotifier<String> appLang = ValueNotifier<String>(detectLang());

// Används för meddelanden som inte hör till en viss skärm (t.ex. uppdateringar).
final GlobalKey<ScaffoldMessengerState> scaffoldMessengerKey =
    GlobalKey<ScaffoldMessengerState>();

String tr(String key, [Map<String, String> args = const {}]) {
  final l = appLang.value;
  // På iPhone används texter som slutar på _ios om de finns (App Store i stället för Google Play).
  final ios = defaultTargetPlatform == TargetPlatform.iOS;
  final iosKey = '${key}_ios';
  final String? iosText = ios ? (subStrings[l]?[iosKey] ?? subStrings['en']?[iosKey]) : null;
  var s = iosText ??
      subStrings[l]?[key] ??
      moreStrings[l]?[key] ??
      strings[l]?[key] ??
      extraStrings[l]?[key] ??
      subStrings['en']?[key] ??
      moreStrings['en']?[key] ??
      strings['en']![key] ??
      key;
  args.forEach((k, v) {
    s = s.replaceAll('{$k}', v);
  });
  return s;
}

const Map<String, Map<String, String>> strings = {
  'en': {
    "login_title": "Log in",
    "create_title": "Create account",
    "your_email": "Your email address",
    "password_label": "Password (at least 6 characters)",
    "btn_login": "Log in",
    "btn_create": "Create account",
    "have_account": "Already have an account? Log in",
    "new_user": "New user? Create account",
    "forgot": "Forgot your password?",
    "err_invalid_input": "Enter a valid email address and a password of at least 6 characters.",
    "err_invalid_email": "The email address doesn't look right.",
    "err_wrong_cred": "Wrong email address or password.",
    "err_in_use": "An account with that address already exists. Log in instead.",
    "err_weak": "The password is too weak. Use at least 6 characters.",
    "err_network": "No internet connection.",
    "err_too_many": "Too many attempts. Wait a while and try again.",
    "err_generic": "Login failed ({code}).",
    "err_something": "Something went wrong: {e}",
    "reset_enter_email": "Enter your email address first.",
    "reset_sent": "If the address has an account, an email for changing the password has been sent. Also check your spam folder.",
    "language": "Language",
    "startup_error": "Startup error",
    "db_error": "Database error",
    "im_ok": "I'm OK",
    "checked_in": "You have checked in today!",
    "check_in_before": "Check in before {time}",
    "no_recipient": "No recipient chosen yet (see settings)",
    "warnings_go_to": "Warnings go to:",
    "warnings_note": "Warnings are only sent to those who have approved.",
    "logout": "Log out",
    "st_confirmed": "approved",
    "st_pending": "waiting for reply",
    "st_declined": "has declined",
    "st_unsubscribed": "has unsubscribed",
    "st_new": "request not sent yet",
    "settings_title": "Settings",
    "check_in_by": "Check in by:",
    "num_recipients": "Number of recipients to warn:",
    "recipient_n": "Email address of recipient {n}",
    "save": "Save",
    "err_email_bad": "The email address {e} doesn't look right.",
    "save_failed": "Could not save: {e}",
    "req_sent_1": "Request sent to 1 recipient.",
    "req_sent_n": "Request sent to {n} recipients.",
    "req_failed_n": "Could not send to {n}. Press Save again.",
    "declined_1": "1 recipient has declined warnings.",
    "declined_n": "{n} recipients have declined warnings.",
    "req_err_generic": "Could not send the request to the recipients.",
    "req_err": "Could not send the request: {e}",
    "throttle": "Wait half a minute before sending new requests.",
    "delete_btn": "Delete my account",
    "delete_title": "Delete account?",
    "delete_text": "Your account and all your data will be permanently deleted. This cannot be undone, and no more warning emails will be sent. Enter your password to confirm.",
    "password": "Password",
    "cancel": "Cancel",
    "delete": "Delete",
    "wrong_password": "Wrong password. The account was not deleted.",
    "delete_failed_code": "Could not delete the account ({code}).",
    "delete_failed": "Could not delete the account: {e}",
  },
  'fr': {
    "login_title": "Connexion",
    "create_title": "Créer un compte",
    "your_email": "Votre adresse e-mail",
    "password_label": "Mot de passe (6 caractères minimum)",
    "btn_login": "Se connecter",
    "btn_create": "Créer un compte",
    "have_account": "Vous avez déjà un compte ? Connectez-vous",
    "new_user": "Nouvel utilisateur ? Créer un compte",
    "forgot": "Mot de passe oublié ?",
    "err_invalid_input": "Saisissez une adresse e-mail valide et un mot de passe d'au moins 6 caractères.",
    "err_invalid_email": "L'adresse e-mail ne semble pas correcte.",
    "err_wrong_cred": "Adresse e-mail ou mot de passe incorrect.",
    "err_in_use": "Un compte existe déjà avec cette adresse. Connectez-vous plutôt.",
    "err_weak": "Le mot de passe est trop faible. Utilisez au moins 6 caractères.",
    "err_network": "Pas de connexion Internet.",
    "err_too_many": "Trop de tentatives. Patientez un moment et réessayez.",
    "err_generic": "Échec de la connexion ({code}).",
    "err_something": "Un problème est survenu : {e}",
    "reset_enter_email": "Saisissez d'abord votre adresse e-mail.",
    "reset_sent": "Si un compte existe pour cette adresse, un e-mail pour changer le mot de passe a été envoyé. Vérifiez aussi vos courriers indésirables.",
    "language": "Langue",
    "startup_error": "Erreur de démarrage",
    "db_error": "Erreur de base de données",
    "im_ok": "Je vais bien",
    "checked_in": "Vous avez fait votre check-in aujourd'hui !",
    "check_in_before": "Check-in avant {time}",
    "no_recipient": "Aucun destinataire choisi pour l'instant (voir les paramètres)",
    "warnings_go_to": "Les alertes sont envoyées à :",
    "warnings_note": "Les alertes ne sont envoyées qu'aux personnes qui ont accepté.",
    "logout": "Se déconnecter",
    "st_confirmed": "accepté",
    "st_pending": "en attente de réponse",
    "st_declined": "a refusé",
    "st_unsubscribed": "s'est désinscrit(e)",
    "st_new": "demande pas encore envoyée",
    "settings_title": "Paramètres",
    "check_in_by": "Check-in avant :",
    "num_recipients": "Nombre de destinataires à alerter :",
    "recipient_n": "Adresse e-mail du destinataire {n}",
    "save": "Enregistrer",
    "err_email_bad": "L'adresse e-mail {e} ne semble pas correcte.",
    "save_failed": "Impossible d'enregistrer : {e}",
    "req_sent_1": "Demande envoyée à 1 destinataire.",
    "req_sent_n": "Demande envoyée à {n} destinataires.",
    "req_failed_n": "Envoi impossible pour {n}. Appuyez de nouveau sur Enregistrer.",
    "declined_1": "1 destinataire a refusé les alertes.",
    "declined_n": "{n} destinataires ont refusé les alertes.",
    "req_err_generic": "Impossible d'envoyer la demande aux destinataires.",
    "req_err": "Impossible d'envoyer la demande : {e}",
    "throttle": "Patientez une demi-minute avant d'envoyer de nouvelles demandes.",
    "delete_btn": "Supprimer mon compte",
    "delete_title": "Supprimer le compte ?",
    "delete_text": "Votre compte et toutes vos données seront définitivement supprimés. Cette action est irréversible et plus aucun e-mail d'alerte ne sera envoyé. Saisissez votre mot de passe pour confirmer.",
    "password": "Mot de passe",
    "cancel": "Annuler",
    "delete": "Supprimer",
    "wrong_password": "Mot de passe incorrect. Le compte n'a pas été supprimé.",
    "delete_failed_code": "Impossible de supprimer le compte ({code}).",
    "delete_failed": "Impossible de supprimer le compte : {e}",
  },
  'es': {
    "login_title": "Iniciar sesión",
    "create_title": "Crear cuenta",
    "your_email": "Tu correo electrónico",
    "password_label": "Contraseña (mínimo 6 caracteres)",
    "btn_login": "Iniciar sesión",
    "btn_create": "Crear cuenta",
    "have_account": "¿Ya tienes una cuenta? Inicia sesión",
    "new_user": "¿Eres nuevo? Crea una cuenta",
    "forgot": "¿Olvidaste tu contraseña?",
    "err_invalid_input": "Introduce un correo válido y una contraseña de al menos 6 caracteres.",
    "err_invalid_email": "El correo electrónico no parece correcto.",
    "err_wrong_cred": "Correo o contraseña incorrectos.",
    "err_in_use": "Ya existe una cuenta con ese correo. Inicia sesión.",
    "err_weak": "La contraseña es demasiado débil. Usa al menos 6 caracteres.",
    "err_network": "Sin conexión a Internet.",
    "err_too_many": "Demasiados intentos. Espera un momento e inténtalo de nuevo.",
    "err_generic": "Error al iniciar sesión ({code}).",
    "err_something": "Algo salió mal: {e}",
    "reset_enter_email": "Introduce primero tu correo electrónico.",
    "reset_sent": "Si existe una cuenta con ese correo, se ha enviado un mensaje para cambiar la contraseña. Revisa también la carpeta de spam.",
    "language": "Idioma",
    "startup_error": "Error de inicio",
    "db_error": "Error de base de datos",
    "im_ok": "Estoy bien",
    "checked_in": "¡Ya has hecho el check-in hoy!",
    "check_in_before": "Haz el check-in antes de las {time}",
    "no_recipient": "Aún no hay destinatario (ver ajustes)",
    "warnings_go_to": "Los avisos se envían a:",
    "warnings_note": "Los avisos solo se envían a quienes los han aceptado.",
    "logout": "Cerrar sesión",
    "st_confirmed": "aceptado",
    "st_pending": "esperando respuesta",
    "st_declined": "ha rechazado",
    "st_unsubscribed": "se ha dado de baja",
    "st_new": "solicitud aún no enviada",
    "settings_title": "Ajustes",
    "check_in_by": "Check-in antes de las:",
    "num_recipients": "Número de destinatarios a avisar:",
    "recipient_n": "Correo del destinatario {n}",
    "save": "Guardar",
    "err_email_bad": "El correo {e} no parece correcto.",
    "save_failed": "No se pudo guardar: {e}",
    "req_sent_1": "Solicitud enviada a 1 destinatario.",
    "req_sent_n": "Solicitud enviada a {n} destinatarios.",
    "req_failed_n": "No se pudo enviar a {n}. Pulsa Guardar de nuevo.",
    "declined_1": "1 destinatario ha rechazado los avisos.",
    "declined_n": "{n} destinatarios han rechazado los avisos.",
    "req_err_generic": "No se pudo enviar la solicitud a los destinatarios.",
    "req_err": "No se pudo enviar la solicitud: {e}",
    "throttle": "Espera medio minuto antes de enviar nuevas solicitudes.",
    "delete_btn": "Eliminar mi cuenta",
    "delete_title": "¿Eliminar la cuenta?",
    "delete_text": "Tu cuenta y todos tus datos se eliminarán de forma permanente. No se puede deshacer y no se enviarán más correos de aviso. Introduce tu contraseña para confirmar.",
    "password": "Contraseña",
    "cancel": "Cancelar",
    "delete": "Eliminar",
    "wrong_password": "Contraseña incorrecta. La cuenta no se ha eliminado.",
    "delete_failed_code": "No se pudo eliminar la cuenta ({code}).",
    "delete_failed": "No se pudo eliminar la cuenta: {e}",
  },
  'de': {
    "login_title": "Anmelden",
    "create_title": "Konto erstellen",
    "your_email": "Deine E-Mail-Adresse",
    "password_label": "Passwort (mindestens 6 Zeichen)",
    "btn_login": "Anmelden",
    "btn_create": "Konto erstellen",
    "have_account": "Du hast schon ein Konto? Anmelden",
    "new_user": "Neu hier? Konto erstellen",
    "forgot": "Passwort vergessen?",
    "err_invalid_input": "Gib eine gültige E-Mail-Adresse und ein Passwort mit mindestens 6 Zeichen ein.",
    "err_invalid_email": "Die E-Mail-Adresse scheint nicht zu stimmen.",
    "err_wrong_cred": "Falsche E-Mail-Adresse oder falsches Passwort.",
    "err_in_use": "Für diese Adresse gibt es schon ein Konto. Melde dich stattdessen an.",
    "err_weak": "Das Passwort ist zu schwach. Verwende mindestens 6 Zeichen.",
    "err_network": "Keine Internetverbindung.",
    "err_too_many": "Zu viele Versuche. Warte einen Moment und versuche es erneut.",
    "err_generic": "Anmeldung fehlgeschlagen ({code}).",
    "err_something": "Etwas ist schiefgelaufen: {e}",
    "reset_enter_email": "Gib zuerst deine E-Mail-Adresse ein.",
    "reset_sent": "Falls es zu dieser Adresse ein Konto gibt, wurde eine E-Mail zum Ändern des Passworts gesendet. Schau auch im Spam-Ordner nach.",
    "language": "Sprache",
    "startup_error": "Startfehler",
    "db_error": "Datenbankfehler",
    "im_ok": "Mir geht's gut",
    "checked_in": "Du hast heute eingecheckt!",
    "check_in_before": "Check-in bis {time}",
    "no_recipient": "Noch kein Empfänger gewählt (siehe Einstellungen)",
    "warnings_go_to": "Warnungen gehen an:",
    "warnings_note": "Warnungen werden nur an Personen gesendet, die zugestimmt haben.",
    "logout": "Abmelden",
    "st_confirmed": "zugestimmt",
    "st_pending": "wartet auf Antwort",
    "st_declined": "hat abgelehnt",
    "st_unsubscribed": "hat sich abgemeldet",
    "st_new": "Anfrage noch nicht gesendet",
    "settings_title": "Einstellungen",
    "check_in_by": "Check-in bis:",
    "num_recipients": "Anzahl der Empfänger, die gewarnt werden sollen:",
    "recipient_n": "E-Mail-Adresse von Empfänger {n}",
    "save": "Speichern",
    "err_email_bad": "Die E-Mail-Adresse {e} scheint nicht zu stimmen.",
    "save_failed": "Speichern nicht möglich: {e}",
    "req_sent_1": "Anfrage an 1 Empfänger gesendet.",
    "req_sent_n": "Anfrage an {n} Empfänger gesendet.",
    "req_failed_n": "Senden an {n} nicht möglich. Tippe erneut auf Speichern.",
    "declined_1": "1 Empfänger hat Warnungen abgelehnt.",
    "declined_n": "{n} Empfänger haben Warnungen abgelehnt.",
    "req_err_generic": "Die Anfrage konnte nicht an die Empfänger gesendet werden.",
    "req_err": "Die Anfrage konnte nicht gesendet werden: {e}",
    "throttle": "Warte eine halbe Minute, bevor du neue Anfragen sendest.",
    "delete_btn": "Mein Konto löschen",
    "delete_title": "Konto löschen?",
    "delete_text": "Dein Konto und alle deine Daten werden dauerhaft gelöscht. Das kann nicht rückgängig gemacht werden, und es werden keine Warn-E-Mails mehr gesendet. Gib zur Bestätigung dein Passwort ein.",
    "password": "Passwort",
    "cancel": "Abbrechen",
    "delete": "Löschen",
    "wrong_password": "Falsches Passwort. Das Konto wurde nicht gelöscht.",
    "delete_failed_code": "Das Konto konnte nicht gelöscht werden ({code}).",
    "delete_failed": "Das Konto konnte nicht gelöscht werden: {e}",
  },
  'pl': {
    "login_title": "Logowanie",
    "create_title": "Utwórz konto",
    "your_email": "Twój adres e-mail",
    "password_label": "Hasło (co najmniej 6 znaków)",
    "btn_login": "Zaloguj się",
    "btn_create": "Utwórz konto",
    "have_account": "Masz już konto? Zaloguj się",
    "new_user": "Nowy użytkownik? Utwórz konto",
    "forgot": "Nie pamiętasz hasła?",
    "err_invalid_input": "Podaj prawidłowy adres e-mail i hasło mające co najmniej 6 znaków.",
    "err_invalid_email": "Adres e-mail wygląda nieprawidłowo.",
    "err_wrong_cred": "Nieprawidłowy adres e-mail lub hasło.",
    "err_in_use": "Konto z tym adresem już istnieje. Zaloguj się.",
    "err_weak": "Hasło jest zbyt słabe. Użyj co najmniej 6 znaków.",
    "err_network": "Brak połączenia z internetem.",
    "err_too_many": "Zbyt wiele prób. Poczekaj chwilę i spróbuj ponownie.",
    "err_generic": "Logowanie nie powiodło się ({code}).",
    "err_something": "Coś poszło nie tak: {e}",
    "reset_enter_email": "Najpierw podaj swój adres e-mail.",
    "reset_sent": "Jeśli dla tego adresu istnieje konto, wysłano wiadomość umożliwiającą zmianę hasła. Sprawdź też folder ze spamem.",
    "language": "Język",
    "startup_error": "Błąd uruchamiania",
    "db_error": "Błąd bazy danych",
    "im_ok": "Wszystko w porządku",
    "checked_in": "Zameldowano dzisiaj!",
    "check_in_before": "Zamelduj się przed {time}",
    "no_recipient": "Nie wybrano jeszcze odbiorcy (zobacz ustawienia)",
    "warnings_go_to": "Alerty trafiają do:",
    "warnings_note": "Alerty są wysyłane tylko do osób, które się zgodziły.",
    "logout": "Wyloguj się",
    "st_confirmed": "zgoda udzielona",
    "st_pending": "czeka na odpowiedź",
    "st_declined": "odmówił(a)",
    "st_unsubscribed": "wypisał(a) się",
    "st_new": "prośba jeszcze nie wysłana",
    "settings_title": "Ustawienia",
    "check_in_by": "Zamelduj się do:",
    "num_recipients": "Liczba odbiorców do ostrzegania:",
    "recipient_n": "Adres e-mail odbiorcy {n}",
    "save": "Zapisz",
    "err_email_bad": "Adres e-mail {e} wygląda nieprawidłowo.",
    "save_failed": "Nie udało się zapisać: {e}",
    "req_sent_1": "Wysłano prośbę do 1 odbiorcy.",
    "req_sent_n": "Wysłano prośbę do {n} odbiorców.",
    "req_failed_n": "Nie udało się wysłać do {n}. Naciśnij Zapisz jeszcze raz.",
    "declined_1": "1 odbiorca odmówił otrzymywania alertów.",
    "declined_n": "{n} odbiorców odmówiło otrzymywania alertów.",
    "req_err_generic": "Nie udało się wysłać prośby do odbiorców.",
    "req_err": "Nie udało się wysłać prośby: {e}",
    "throttle": "Poczekaj pół minuty, zanim wyślesz kolejne prośby.",
    "delete_btn": "Usuń moje konto",
    "delete_title": "Usunąć konto?",
    "delete_text": "Twoje konto i wszystkie dane zostaną trwale usunięte. Tego nie można cofnąć, a alerty e-mail nie będą już wysyłane. Aby potwierdzić, wpisz hasło.",
    "password": "Hasło",
    "cancel": "Anuluj",
    "delete": "Usuń",
    "wrong_password": "Nieprawidłowe hasło. Konto nie zostało usunięte.",
    "delete_failed_code": "Nie udało się usunąć konta ({code}).",
    "delete_failed": "Nie udało się usunąć konta: {e}",
  },
};

// Bygger om en skärm när språket byts.
class LangBuilder extends StatelessWidget {
  final WidgetBuilder builder;
  const LangBuilder({super.key, required this.builder});

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<String>(
      valueListenable: appLang,
      builder: (context, _, _) => builder(context),
    );
  }
}

// Titeln FEEL/FINE med mörkgrön text och orange snedstreck (som i ikonen).
Widget appTitle(BuildContext context) {
  final dark = Theme.of(context).brightness == Brightness.dark;
  final green = dark ? const Color(0xFF80CBC4) : const Color(0xFF004D40);
  const orange = Color(0xFFFF7043);
  return Text.rich(
    TextSpan(
      children: [
        TextSpan(
            text: 'FEEL',
            style: TextStyle(fontWeight: FontWeight.w900, color: green)),
        const TextSpan(
            text: '/',
            style: TextStyle(fontWeight: FontWeight.w900, color: orange)),
        TextSpan(
            text: 'FINE',
            style: TextStyle(fontWeight: FontWeight.w900, color: green)),
      ],
    ),
  );
}

// Visar en kort not om AI-översättning (finns bara för språk som har texten 'ai_note').
Widget aiNoteWidget() {
  final s = tr('ai_note');
  if (s == 'ai_note') return const SizedBox.shrink();
  return Padding(
    padding: const EdgeInsets.only(top: 8),
    child: Text(
      s,
      textAlign: TextAlign.center,
      style: const TextStyle(fontSize: 12, fontStyle: FontStyle.italic),
    ),
  );
}

class LanguagePicker extends StatelessWidget {
  final void Function(String) onChanged;
  const LanguagePicker({super.key, required this.onChanged});

  @override
  Widget build(BuildContext context) {
    return DropdownButton<String>(
      value: appLang.value,
      onChanged: (v) {
        if (v != null) onChanged(v);
      },
      items: [
        for (final c in supportedLangs)
          DropdownMenuItem(value: c, child: Text(langNames[c]!)),
      ],
    );
  }
}

// ---------------------------------------------------------------
// Start
// ---------------------------------------------------------------
void main() => runApp(const FeelFineApp());

// Skärmbildsläge för App Store-bilderna: bara i debug-byggen (simulatorn). Läget (home, checked, settings eller
// login) står i filen feelfine_shot.txt i appens tmp-mapp, som byggflödet skriver, eller i miljövariabeln
// FEELFINE_SHOT. Visar exempeldata utan Firebase.
final String shotMode = _readShotMode();

String _readShotMode() {
  if (!kDebugMode) return '';
  final env = Platform.environment['FEELFINE_SHOT'] ?? '';
  if (env.isNotEmpty) return env;
  try {
    return File('${Directory.systemTemp.path}/feelfine_shot.txt')
        .readAsStringSync()
        .trim();
  } catch (_) {
    return '';
  }
}

Map<String, dynamic> shotData({required bool checkedIn}) => {
      'deadline': 540,
      'emails': ['anna@example.com', 'erik@example.com'],
      'recipients': [
        {'email': 'anna@example.com', 'status': 'confirmed', 'mode': 'all'},
        {'email': 'erik@example.com', 'status': 'confirmed', 'mode': 'missed'},
      ],
      if (checkedIn) 'lastCheckin': todayKey(),
    };

Widget shotScreen() {
  switch (shotMode) {
    case 'login':
      return const LoginScreen();
    case 'settings':
      return const SettingsScreen(
          deadline: 540, emails: ['anna@example.com', 'erik@example.com']);
    default:
      return HomeScreen(data: shotData(checkedIn: shotMode == 'checked'));
  }
}

Future<void> initApp() async {
  await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
}

class FeelFineApp extends StatelessWidget {
  const FeelFineApp({super.key});

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<String>(
      valueListenable: appLang,
      builder: (context, lang, _) => MaterialApp(
        title: appName,
        scaffoldMessengerKey: scaffoldMessengerKey,
        locale: localeFor(lang),
        supportedLocales: [for (final c in supportedLangs) localeFor(c)],
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        theme: ThemeData(colorSchemeSeed: Colors.teal, useMaterial3: true),
        debugShowCheckedModeBanner: false,
        home: shotMode.isNotEmpty ? shotScreen() : const StartupGate(),
      ),
    );
  }
}

class StartupGate extends StatefulWidget {
  const StartupGate({super.key});

  @override
  State<StartupGate> createState() => _StartupGateState();
}

class _StartupGateState extends State<StartupGate> {
  late final Future<void> _init =
  initApp().timeout(const Duration(seconds: 20));

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<void>(
      future: _init,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) {
          return const Scaffold(
              body: Center(child: CircularProgressIndicator()));
        }
        if (snapshot.hasError) {
          return Scaffold(
            body: Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: SelectableText(
                    '${tr('startup_error')}:\n${snapshot.error}'),
              ),
            ),
          );
        }
        // v6: fråga Google Play om det finns en nyare version.
        WidgetsBinding.instance.addPostFrameCallback((_) => checkForAppUpdate());
        return const AuthGate();
      },
    );
  }
}

// Visar inloggningen om man inte är inloggad, annars startsidan.
class AuthGate extends StatelessWidget {
  const AuthGate({super.key});

  @override
  Widget build(BuildContext context) {
    return StreamBuilder<User?>(
      stream: FirebaseAuth.instance.authStateChanges(),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Scaffold(
              body: Center(child: CircularProgressIndicator()));
        }
        final user = snapshot.data;
        if (user == null || user.isAnonymous) {
          return const LoginScreen();
        }
        return const HomeScreen();
      },
    );
  }
}

// ---------------------------------------------------------------
// Inloggning
// ---------------------------------------------------------------
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _email = TextEditingController();
  final _pass = TextEditingController();
  bool _createMode = false;
  bool _busy = false;
  String? _error;
  String? _info;

  @override
  void dispose() {
    _email.dispose();
    _pass.dispose();
    super.dispose();
  }

  String _message(String code) {
    switch (code) {
      case 'invalid-email':
        return tr('err_invalid_email');
      case 'user-not-found':
      case 'wrong-password':
      case 'invalid-credential':
        return tr('err_wrong_cred');
      case 'email-already-in-use':
        return tr('err_in_use');
      case 'weak-password':
        return tr('err_weak');
      case 'network-request-failed':
        return tr('err_network');
      case 'too-many-requests':
        return tr('err_too_many');
      default:
        return tr('err_generic', {'code': code});
    }
  }

  Future<void> _submit() async {
    final email = _email.text.trim();
    final pass = _pass.text;
    if (!email.contains('@') || pass.length < 6) {
      setState(() {
        _info = null;
        _error = tr('err_invalid_input');
      });
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
      _info = null;
    });
    try {
      if (_createMode) {
        await FirebaseAuth.instance
            .createUserWithEmailAndPassword(email: email, password: pass);
      } else {
        await FirebaseAuth.instance
            .signInWithEmailAndPassword(email: email, password: pass);
      }
    } on FirebaseAuthException catch (e) {
      if (mounted) setState(() => _error = _message(e.code));
    } catch (e) {
      if (mounted) {
        setState(() => _error = tr('err_something', {'e': e.toString()}));
      }
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _reset() async {
    final email = _email.text.trim();
    if (!email.contains('@')) {
      setState(() {
        _info = null;
        _error = tr('reset_enter_email');
      });
      return;
    }
    try {
      await FirebaseAuth.instance.sendPasswordResetEmail(email: email);
      if (mounted) {
        setState(() {
          _error = null;
          _info = tr('reset_sent');
        });
      }
    } on FirebaseAuthException catch (e) {
      if (mounted) {
        setState(() {
          _info = null;
          _error = _message(e.code);
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return LangBuilder(
      builder: (context) => Scaffold(
        appBar: AppBar(toolbarHeight: 0),
        body: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 400),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      Text('${tr('language')}: '),
                      LanguagePicker(
                        onChanged: (v) => appLang.value = v,
                      ),
                    ],
                  ),
                  aiNoteWidget(),
                  const SizedBox(height: 16),
                  Center(
                    child: Image.asset('assets/logo.png',
                        width: 160, semanticLabel: appName),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    _createMode ? tr('create_title') : tr('login_title'),
                    style: const TextStyle(fontSize: 24),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 24),
                  TextField(
                    controller: _email,
                    autocorrect: false,
                    enableSuggestions: false,
                    autofillHints: null,
                    keyboardType: TextInputType.emailAddress,
                    decoration: InputDecoration(
                      labelText: tr('your_email'),
                      border: const OutlineInputBorder(),
                    ),
                  ),
                  const SizedBox(height: 16),
                  TextField(
                    autocorrect: false,
                    enableSuggestions: false,
                    controller: _pass,
                    obscureText: true,
                    decoration: InputDecoration(
                      labelText: tr('password_label'),
                      border: const OutlineInputBorder(),
                    ),
                    onSubmitted: (_) => _submit(),
                  ),
                  const SizedBox(height: 16),
                  if (_error != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: Text(_error!,
                          style: const TextStyle(color: Colors.red)),
                    ),
                  if (_info != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: Text(_info!),
                    ),
                  FilledButton(
                    onPressed: _busy ? null : _submit,
                    child: _busy
                        ? const SizedBox(
                      height: 20,
                      width: 20,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                        : Text(_createMode
                        ? tr('btn_create')
                        : tr('btn_login')),
                  ),
                  TextButton(
                    onPressed: _busy
                        ? null
                        : () => setState(() {
                      _createMode = !_createMode;
                      _error = null;
                      _info = null;
                    }),
                    child: Text(_createMode
                        ? tr('have_account')
                        : tr('new_user')),
                  ),
                  if (!_createMode)
                    TextButton(
                      onPressed: _busy ? null : _reset,
                      child: Text(tr('forgot')),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------
// Hjälpfunktioner
// ---------------------------------------------------------------
String todayKey() {
  final n = DateTime.now();
  return '${n.year}-${n.month.toString().padLeft(2, '0')}-${n.day.toString().padLeft(2, '0')}';
}

String formatTime(int minutes) {
  final h = (minutes ~/ 60).toString().padLeft(2, '0');
  final m = (minutes % 60).toString().padLeft(2, '0');
  return '$h:$m';
}

DocumentReference<Map<String, dynamic>> userDoc() {
  final uid = FirebaseAuth.instance.currentUser!.uid;
  return FirebaseFirestore.instance.collection('users').doc(uid);
}

Future<void> saveToken(String token) async {
  if (FirebaseAuth.instance.currentUser == null) return;
  await userDoc().set(
    {'fcmTokens': FieldValue.arrayUnion([token])},
    SetOptions(merge: true),
  );
}

Future<void> setupPush() async {
  try {
    final messaging = FirebaseMessaging.instance;
    final settings = await messaging.requestPermission();
    if (settings.authorizationStatus == AuthorizationStatus.denied) return;
    final token = await messaging.getToken();
    if (token != null) await saveToken(token);
    messaging.onTokenRefresh.listen(saveToken);
  } catch (e) {
    debugPrint('Could not start notifications: $e');
  }
  // v7: ett tryck på förnyelsepåminnelsen öppnar prenumerationssidan i Google Play.
  try {
    final initial = await FirebaseMessaging.instance.getInitialMessage();
    if (initial != null) _handlePushTap(initial);
    if (!_pushTapListening) {
      _pushTapListening = true;
      FirebaseMessaging.onMessageOpenedApp.listen(_handlePushTap);
    }
  } catch (e) {
    debugPrint('Could not handle notification tap: $e');
  }
}

bool _pushTapListening = false;
String? _lastHandledPush;

void _handlePushTap(RemoteMessage m) {
  if (m.data['open'] != 'manage_sub') return;
  if (m.messageId != null && m.messageId == _lastHandledPush) return;
  _lastHandledPush = m.messageId;
  openPlaySubscriptions();
}

Future<void> logoutAndCleanup() async {
  try {
    final token = await FirebaseMessaging.instance.getToken();
    if (token != null) {
      await userDoc().set(
        {'fcmTokens': FieldValue.arrayRemove([token])},
        SetOptions(merge: true),
      );
    }
  } catch (e) {
    debugPrint('Could not remove notification token: $e');
  }
  await FirebaseAuth.instance.signOut();
}

String normMail(dynamic v) => (v ?? '').toString().trim().toLowerCase();

// Mottagarnas adresser (högst tre).
List<String> emailsOf(Map<String, dynamic> data) {
  final out = <String>[];
  final raw = data['emails'];
  if (raw is List) {
    for (final v in raw) {
      final e = normMail(v);
      if (e.isNotEmpty && !out.contains(e)) out.add(e);
    }
  } else {
    final e = normMail(data['email']);
    if (e.isNotEmpty) out.add(e);
  }
  return out.take(3).toList();
}

// Status för en mottagare: confirmed, pending, declined, unsubscribed eller new.
String statusOfEmail(Map<String, dynamic> data, String email) {
  final rec = data['recipients'];
  if (rec is List) {
    for (final r in rec) {
      if (r is Map && normMail(r['email']) == email) {
        return (r['status'] ?? 'new').toString();
      }
    }
  }
  return 'new';
}

String modeOfEmail(Map<String, dynamic> data, String email) {
  final rec = data['recipients'];
  if (rec is List) {
    for (final r in rec) {
      if (r is Map && normMail(r['email']) == email) {
        return (r['mode'] ?? '').toString();
      }
    }
  }
  return '';
}

String statusLabel(String s, [String mode = '']) {
  if (s == 'confirmed') {
    return tr(mode == 'all' ? 'st_confirmed_all' : 'st_confirmed_missed');
  }
  const known = ['pending', 'declined', 'unsubscribed'];
  return tr('st_${known.contains(s) ? s : 'new'}');
}

// ---------------------------------------------------------------
// Startsida
// ---------------------------------------------------------------
class HomeScreen extends StatefulWidget {
  // Exempeldata i skärmbildsläget (då används inte Firebase).
  final Map<String, dynamic>? data;
  const HomeScreen({super.key, this.data});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  bool _langSynced = false;
  bool _popupChecked = false;

  @override
  void initState() {
    super.initState();
    if (widget.data != null) return;
    setupPush();
    // v5: gratisperiod, köp som ska återställas och prenumerationsstatus.
    SubscriptionService.instance.start();
    // Servern behöver veta tidszonen för att räkna rätt lokal tid.
    userDoc().set(
      {'utcOffsetMinutes': DateTime.now().timeZoneOffset.inMinutes},
      SetOptions(merge: true),
    );
  }

  Future<void> _checkIn() async {
    await userDoc().set(
      {
        'lastCheckin': todayKey(),
        'lastCheckinAt': FieldValue.serverTimestamp(),
        'utcOffsetMinutes': DateTime.now().timeZoneOffset.inMinutes,
      },
      SetOptions(merge: true),
    );
    // Be servern skicka incheckningsmejl till mottagare som valt det.
    try {
      await FirebaseFunctions.instanceFor(region: 'europe-west1')
          .httpsCallable('notifyCheckin')
          .call();
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    if (widget.data != null) {
      return LangBuilder(builder: (context) => _home(context, widget.data!));
    }
    return LangBuilder(
      builder: (context) => StreamBuilder<DocumentSnapshot<Map<String, dynamic>>>(
        stream: userDoc().snapshots(),
        builder: (context, snapshot) {
          if (snapshot.hasError) {
            return Scaffold(
              body: Center(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: SelectableText(
                      '${tr('db_error')}:\n${snapshot.error}'),
                ),
              ),
            );
          }
          if (!snapshot.hasData) {
            return const Scaffold(
                body: Center(child: CircularProgressIndicator()));
          }
          final data = snapshot.data!.data() ?? {};

          // Använd sparat språk, eller spara telefonens språk första gången.
          if (!_langSynced) {
            _langSynced = true;
            final stored = data['lang'];
            WidgetsBinding.instance.addPostFrameCallback((_) {
              if (stored is String && supportedLangs.contains(stored)) {
                if (appLang.value != stored) appLang.value = stored;
              } else {
                userDoc().set({'lang': appLang.value}, SetOptions(merge: true));
              }
            });
          }

          // v5: popuper under gratisperioden (en gång var).
          if (!_popupChecked && data['freeUntil'] != null) {
            _popupChecked = true;
            WidgetsBinding.instance.addPostFrameCallback((_) {
              if (mounted) maybeShowSubscriptionPopup(context, data);
            });
          }
          return _home(context, data);
        },
      ),
    );
  }

  Widget _home(BuildContext context, Map<String, dynamic> data) {
          final banner = subscriptionBanner(context, data);

          final int deadline = data['deadline'] ?? 540; // 09:00
          final List<String> emails = emailsOf(data);
          final bool checkedIn = data['lastCheckin'] == todayKey();

          return Scaffold(
            appBar: AppBar(
              title: appTitle(context),
              actions: [
                IconButton(
                  icon: const Icon(Icons.settings),
                  tooltip: tr('settings_title'),
                  onPressed: () => Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) =>
                          SettingsScreen(deadline: deadline, emails: emails),
                    ),
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.logout),
                  tooltip: tr('logout'),
                  onPressed: logoutAndCleanup,
                ),
              ],
            ),
            body: Center(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    if (banner != null) ...[
                      banner,
                      const SizedBox(height: 24),
                    ],
                    if (checkedIn) ...[
                      const Icon(Icons.check_circle,
                          size: 120, color: Colors.green),
                      const SizedBox(height: 16),
                      Text(tr('checked_in'),
                          textAlign: TextAlign.center,
                          style: const TextStyle(fontSize: 24)),
                    ] else ...[
                      SizedBox(
                        width: 220,
                        height: 220,
                        child: FilledButton(
                          onPressed: _checkIn,
                          style: FilledButton.styleFrom(
                              shape: const CircleBorder()),
                          child: Text(tr('im_ok'),
                              textAlign: TextAlign.center,
                              style: const TextStyle(fontSize: 28)),
                        ),
                      ),
                      const SizedBox(height: 16),
                      Text(
                          tr('check_in_before',
                              {'time': formatTime(deadline)}),
                          style: const TextStyle(fontSize: 18)),
                    ],
                    const SizedBox(height: 32),
                    if (emails.isEmpty)
                      Text(tr('no_recipient'), textAlign: TextAlign.center)
                    else ...[
                      Text(
                        tr('warnings_go_to'),
                        style: const TextStyle(fontWeight: FontWeight.bold),
                      ),
                      const SizedBox(height: 4),
                      for (final e in emails)
                        Text(
                          '$e – ${statusLabel(statusOfEmail(data, e), modeOfEmail(data, e))}',
                          textAlign: TextAlign.center,
                        ),
                      const SizedBox(height: 8),
                      Text(
                        tr('warnings_note'),
                        textAlign: TextAlign.center,
                        style: const TextStyle(fontSize: 12),
                      ),
                    ],
                    const SizedBox(height: 32),
                    Text(
                      tr('settings_hint'),
                      textAlign: TextAlign.center,
                      style: const TextStyle(fontSize: 14),
                    ),
                  ],
                ),
              ),
            ),
          );
  }
}

// ---------------------------------------------------------------
// Inställningar
// ---------------------------------------------------------------
class SettingsScreen extends StatefulWidget {
  final int deadline;
  final List<String> emails;
  const SettingsScreen({super.key, required this.deadline, required this.emails});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  late int _deadline;
  late int _count;
  late List<TextEditingController> _controllers;

  @override
  void initState() {
    super.initState();
    _deadline = widget.deadline;
    final n = widget.emails.length;
    _count = n < 1 ? 1 : (n > 3 ? 3 : n);
    _controllers = List.generate(
      3,
          (i) => TextEditingController(
          text: i < widget.emails.length ? widget.emails[i] : ''),
    );
  }

  @override
  void dispose() {
    for (final c in _controllers) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _pickTime() async {
    final picked = await showTimePicker(
      context: context,
      initialTime: TimeOfDay(hour: _deadline ~/ 60, minute: _deadline % 60),
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context).copyWith(alwaysUse24HourFormat: true),
        child: child!,
      ),
    );
    if (picked != null) {
      setState(() => _deadline = picked.hour * 60 + picked.minute);
    }
  }

  void _changeLanguage(String lang) {
    appLang.value = lang;
    userDoc().set({'lang': lang}, SetOptions(merge: true));
  }

  bool _saving = false;

  Future<void> _save() async {
    if (_saving) return;
    setState(() => _saving = true);
    try {
      await _saveInner();
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _saveInner() async {
    final messenger = ScaffoldMessenger.of(context);
    final navigator = Navigator.of(context);

    final emails = <String>[];
    for (var i = 0; i < _count; i++) {
      final e = _controllers[i].text.trim().toLowerCase();
      if (e.isEmpty) continue;
      if (!e.contains('@') || !e.contains('.')) {
        messenger.showSnackBar(
          SnackBar(content: Text(tr('err_email_bad', {'e': e}))),
        );
        return;
      }
      if (!emails.contains(e)) emails.add(e);
    }

    try {
      await userDoc().set(
        {
          'deadline': _deadline,
          'emails': emails,
          'email': FieldValue.delete(),
          'lang': appLang.value,
          'utcOffsetMinutes': DateTime.now().timeZoneOffset.inMinutes,
        },
        SetOptions(merge: true),
      );
    } catch (e) {
      messenger.showSnackBar(
        SnackBar(content: Text(tr('save_failed', {'e': e.toString()}))),
      );
      return;
    }

    final notes = <String>[];
    if (emails.isNotEmpty) {
      try {
        final result =
        await FirebaseFunctions.instanceFor(region: 'europe-west1')
            .httpsCallable('requestRecipientConfirmation')
            .call();
        final data = Map<String, dynamic>.from(result.data as Map);
        final sent = (data['sent'] as num?)?.toInt() ?? 0;
        final failed = (data['failed'] as num?)?.toInt() ?? 0;
        final declined = (data['declined'] as num?)?.toInt() ?? 0;
        if (sent == 1) {
          notes.add(tr('req_sent_1'));
        } else if (sent > 1) {
          notes.add(tr('req_sent_n', {'n': '$sent'}));
        }
        if (failed > 0) {
          notes.add(tr('req_failed_n', {'n': '$failed'}));
        }
        if (declined == 1) {
          notes.add(tr('declined_1'));
        } else if (declined > 1) {
          notes.add(tr('declined_n', {'n': '$declined'}));
        }
      } on FirebaseFunctionsException catch (e) {
        notes.add(e.code == 'resource-exhausted'
            ? tr('throttle')
            : tr('req_err_generic'));
      } catch (e) {
        notes.add(tr('req_err', {'e': e.toString()}));
      }
    }
    if (notes.isNotEmpty) {
      messenger.showSnackBar(SnackBar(content: Text(notes.join(' '))));
    }
    navigator.pop();
  }

  Future<void> _deleteAccount() async {
    final user = FirebaseAuth.instance.currentUser;
    if (user == null || user.email == null) return;

    final passController = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(tr('delete_title')),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(tr('delete_text')),
            const SizedBox(height: 16),
            TextField(
              autocorrect: false,
              enableSuggestions: false,
              controller: passController,
              obscureText: true,
              decoration: InputDecoration(
                labelText: tr('password'),
                border: const OutlineInputBorder(),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text(tr('cancel')),
          ),
          TextButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: Text(tr('delete'), style: const TextStyle(color: Colors.red)),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    final password = passController.text;
    final messenger = ScaffoldMessenger.of(context);
    final navigator = Navigator.of(context);
    try {
      final cred =
      EmailAuthProvider.credential(email: user.email!, password: password);
      await user.reauthenticateWithCredential(cred);
      // v3: meddela mottagarna innan kontot raderas (misslyckas det raderas kontot ändå)
      try {
        await FirebaseFunctions.instanceFor(region: 'europe-west1')
            .httpsCallable('notifyAccountDeleted')
            .call();
      } catch (_) {}
      await userDoc().delete();
      await user.delete();
      navigator.popUntil((r) => r.isFirst);
    } on FirebaseAuthException catch (e) {
      final wrong = e.code == 'wrong-password' || e.code == 'invalid-credential';
      messenger.showSnackBar(SnackBar(
        content: Text(wrong
            ? tr('wrong_password')
            : tr('delete_failed_code', {'code': e.code})),
      ));
    } catch (e) {
      messenger.showSnackBar(
        SnackBar(content: Text(tr('delete_failed', {'e': e.toString()}))),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return LangBuilder(
      builder: (context) => Scaffold(
        appBar: AppBar(title: Text(tr('settings_title'))),
        body: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Text('${tr('language')}: ',
                      style: const TextStyle(fontSize: 16)),
                  LanguagePicker(onChanged: _changeLanguage),
                ],
              ),
              aiNoteWidget(),
              const SizedBox(height: 24),
              Text(tr('check_in_by'), style: const TextStyle(fontSize: 16)),
              const SizedBox(height: 8),
              OutlinedButton(
                onPressed: _pickTime,
                child: Text(formatTime(_deadline),
                    style: const TextStyle(fontSize: 24)),
              ),
              const SizedBox(height: 24),
              Text(tr('num_recipients'), style: const TextStyle(fontSize: 16)),
              const SizedBox(height: 8),
              SegmentedButton<int>(
                segments: const [
                  ButtonSegment(value: 1, label: Text('1')),
                  ButtonSegment(value: 2, label: Text('2')),
                  ButtonSegment(value: 3, label: Text('3')),
                ],
                selected: {_count},
                onSelectionChanged: (s) => setState(() => _count = s.first),
              ),
              const SizedBox(height: 16),
              for (var i = 0; i < _count; i++)
                Padding(
                  padding: const EdgeInsets.only(bottom: 16),
                  child: TextField(
                    controller: _controllers[i],
                    autocorrect: false,
                    enableSuggestions: false,
                    autofillHints: null,
                    keyboardType: TextInputType.emailAddress,
                    decoration: InputDecoration(
                      labelText: tr('recipient_n', {'n': '${i + 1}'}),
                      border: const OutlineInputBorder(),
                    ),
                  ),
                ),
              const SizedBox(height: 8),
              Text(tr('checkin_mail_note'), style: const TextStyle(fontSize: 12)),
              const SizedBox(height: 8),
              Text(tr('uninstall_hint'), style: const TextStyle(fontSize: 12)),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: _saving ? null : _save,
                child: _saving
                    ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : Text(tr('save')),
              ),
              const SizedBox(height: 24),
              OutlinedButton.icon(
                onPressed: () => openSubscriptionScreen(context),
                icon: const Icon(Icons.card_membership),
                label: Text(tr('sub_open')),
              ),
              const SizedBox(height: 48),
              const Divider(),
              const SizedBox(height: 16),
              OutlinedButton.icon(
                onPressed: _deleteAccount,
                icon: const Icon(Icons.delete_forever, color: Colors.red),
                label: Text(tr('delete_btn'),
                    style: const TextStyle(color: Colors.red)),
                style: OutlinedButton.styleFrom(
                  side: const BorderSide(color: Colors.red),
                ),
              ),
              const SizedBox(height: 8),
              Text(tr('sub_delete_note'), style: const TextStyle(fontSize: 12)),
            ],
          ),
        ),
      ),
    );
  }
}