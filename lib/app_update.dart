// v6: uppdateringsruta i appen via Google Play (in-app updates).
// Fungerar även när automatiska uppdateringar är avstängda i Play Butik.
//   - Vanligt: flexibel uppdatering. Användaren kan välja "Inte nu" och får
//     frågan igen vid nästa start. Nedladdningen sker i bakgrunden.
//   - Om en version släpps med uppdateringsprioritet 5 (sätts via Play
//     Developer API) blir uppdateringen tvingande.
import 'package:in_app_update/in_app_update.dart';
import 'package:flutter/foundation.dart' show defaultTargetPlatform, TargetPlatform;
import 'package:material_ui/material_ui.dart';

import 'main.dart';

const forcedUpdatePriority = 5;
bool _checked = false;

Future<void> checkForAppUpdate() async {
  // Uppdateringsrutan finns bara i Google Play. På iPhone sköter App Store det.
  if (defaultTargetPlatform != TargetPlatform.android) return;
  if (_checked) return;
  _checked = true;
  try {
    final info = await InAppUpdate.checkForUpdate();

    // En uppdatering har redan laddats ner (t.ex. förra gången appen var öppen).
    if (info.installStatus == InstallStatus.downloaded) {
      _offerRestart();
      return;
    }
    if (info.updateAvailability != UpdateAvailability.updateAvailable &&
        info.updateAvailability !=
            UpdateAvailability.developerTriggeredUpdateInProgress) {
      return;
    }

    if (info.updatePriority >= forcedUpdatePriority &&
        info.immediateUpdateAllowed) {
      await InAppUpdate.performImmediateUpdate();
      return;
    }
    if (info.flexibleUpdateAllowed) {
      final result = await InAppUpdate.startFlexibleUpdate();
      if (result == AppUpdateResult.success) _offerRestart();
    }
  } catch (e) {
    // Inte installerad från Google Play, ingen kontakt med Play osv.
    debugPrint('In-app update check failed: $e');
  }
}

void _offerRestart() {
  final messenger = scaffoldMessengerKey.currentState;
  if (messenger == null) return;
  messenger.showSnackBar(
    SnackBar(
      content: Text(tr('update_ready')),
      duration: const Duration(days: 1),
      action: SnackBarAction(
        label: tr('update_restart'),
        onPressed: () {
          InAppUpdate.completeFlexibleUpdate().catchError((Object e) {
            debugPrint('completeFlexibleUpdate failed: $e');
          });
        },
      ),
    ),
  );
}
