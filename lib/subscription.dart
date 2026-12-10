// v5: prenumeration via Google Play.
// Gratis i sex månader, sedan en årlig prenumeration. Servern bestämmer
// gratisperioden och kontrollerar varje köp; appen visar status och
// startar köpet.
import 'dart:async';
import 'dart:math' as math;

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:in_app_purchase/in_app_purchase.dart';
import 'package:in_app_purchase_android/billing_client_wrappers.dart';
import 'package:in_app_purchase_android/in_app_purchase_android.dart';
import 'package:flutter/foundation.dart' show defaultTargetPlatform, TargetPlatform;
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import 'main.dart';

const subscriptionId = 'feelfine_yearly';
const trialOfferId = 'freemonth';
const packageName = 'frl.albinsson.feelfine';
const _dayMs = 24 * 60 * 60 * 1000;
const _graceDays = 30;
const _deleteDays = 365;

HttpsCallable _callable(String name) =>
    FirebaseFunctions.instanceFor(region: 'europe-west1').httpsCallable(name);

int _addMonths(int ms, int n) {
  final d = DateTime.fromMillisecondsSinceEpoch(ms, isUtc: true);
  final first = DateTime.utc(d.year, d.month + n, 1);
  final last = DateTime.utc(first.year, first.month + 1, 0).day;
  return DateTime.utc(first.year, first.month, math.min(d.day, last), d.hour,
          d.minute, d.second)
      .millisecondsSinceEpoch;
}

int _int(dynamic v) => v is num ? v.toInt() : 0;

// Samma uträkning som på servern (functions/index.js, accessOf).
class SubInfo {
  final int freeStart;
  final int freeUntil;
  final int paidUntil;
  final bool autoRenew;

  SubInfo(this.freeStart, this.freeUntil, this.paidUntil, this.autoRenew);

  factory SubInfo.fromData(Map<String, dynamic> data) {
    final sub = data['sub'];
    var paid = 0;
    var renew = false;
    if (sub is Map) {
      final state = (sub['state'] ?? '').toString();
      if (!state.startsWith('SUBSCRIPTION_STATE_PENDING')) {
        paid = _int(sub['expiry']);
      }
      renew = sub['autoRenew'] == true;
    }
    return SubInfo(
        _int(data['freeStart']), _int(data['freeUntil']), paid, renew);
  }

  bool get known => freeUntil > 0;
  int get until => math.max(freeUntil, paidUntil);
  int get pauseAt => until + _graceDays * _dayMs;
  int get deleteAt => pauseAt + _deleteDays * _dayMs;
  // En månads gratisperiod: popup en vecka in och en vecka före slutet.
  // Äldre konton med sex månader: efter en månad och en månad före slutet.
  bool get _shortTrial => freeUntil - freeStart < 60 * _dayMs;
  int get subscribeFrom =>
      _shortTrial ? freeUntil - 7 * _dayMs : _addMonths(freeUntil, -1);
  int get firstPopupAt =>
      _shortTrial ? freeStart + 7 * _dayMs : _addMonths(freeStart, 1);

  bool isPaid(int now) => paidUntil > now;

  /// ok, grace eller idle.
  String phase(int now) {
    if (!known || now < until) return 'ok';
    if (now < pauseAt) return 'grace';
    return 'idle';
  }

  bool canSubscribe(int now) => known && !isPaid(now) && now >= subscribeFrom;
}

String formatDay(BuildContext context, int ms) =>
    MaterialLocalizations.of(context)
        .formatMediumDate(DateTime.fromMillisecondsSinceEpoch(ms));

class SubscriptionService {
  SubscriptionService._();
  static final SubscriptionService instance = SubscriptionService._();

  final InAppPurchase _iap = InAppPurchase.instance;
  StreamSubscription<List<PurchaseDetails>>? _listener;
  List<GooglePlayProductDetails> _products = [];
  // Alla produkter oavsett butik (på iPhone: App Store).
  List<ProductDetails> _all = [];

  bool get _isIOS => defaultTargetPlatform == TargetPlatform.iOS;

  final ValueNotifier<bool> available = ValueNotifier<bool>(false);
  final ValueNotifier<bool> busy = ValueNotifier<bool>(false);

  /// Nyckel till en text som ska visas (sub_done, sub_error ...).
  final ValueNotifier<String?> message = ValueNotifier<String?>(null);

  Future<void> start() async {
    _listener ??= _iap.purchaseStream.listen(_onPurchases, onError: (_) {});
    try {
      await _callable('subscriptionStatus').call();
    } catch (e) {
      debugPrint('subscriptionStatus failed: $e');
    }
    try {
      available.value = await _iap.isAvailable();
    } catch (_) {
      available.value = false;
    }
    if (!available.value) return;
    await loadProducts();
    try {
      await _iap.restorePurchases();
    } catch (e) {
      debugPrint('restorePurchases failed: $e');
    }
  }

  Future<void> loadProducts() async {
    try {
      final r = await _iap.queryProductDetails({subscriptionId});
      _all = r.productDetails;
      _products = r.productDetails.whereType<GooglePlayProductDetails>().toList();
    } catch (e) {
      debugPrint('queryProductDetails failed: $e');
    }
  }

  SubscriptionOfferDetailsWrapper? _offerOf(GooglePlayProductDetails p) {
    final list = p.productDetails.subscriptionOfferDetails;
    final i = p.subscriptionIndex;
    if (list == null || i == null || i < 0 || i >= list.length) return null;
    return list[i];
  }

  GooglePlayProductDetails? _pick({required bool trial}) {
    GooglePlayProductDetails? base;
    for (final p in _products) {
      final o = _offerOf(p);
      if (o == null) continue;
      if (trial && o.offerId == trialOfferId) return p;
      if (o.offerId == null) base = p;
    }
    return base;
  }

  /// Ordinarie pris per år, som Google Play visar det (t.ex. "11,50 kr").
  String get price {
    if (_isIOS) return _all.isEmpty ? '€1' : _all.first.price;
    final p = _pick(trial: false);
    final o = p == null ? null : _offerOf(p);
    if (o == null || o.pricingPhases.isEmpty) return '€1';
    return o.pricingPhases.last.formattedPrice;
  }

  bool get hasProduct => _isIOS ? _all.isNotEmpty : _pick(trial: false) != null;

  /// Startar köpet. Före gratisperiodens slut används erbjudandet med en
  /// gratis månad, så att den första betalningen sker när perioden är slut.
  Future<void> buy(SubInfo info) async {
    final uid = FirebaseAuth.instance.currentUser?.uid;
    if (uid == null) return;
    if (_all.isEmpty) await loadProducts();
    if (_isIOS) {
      // App Store: introduktionserbjudandet (gratis månad) läggs på automatiskt
      // för nya prenumeranter. Köpet kopplas till kontot när servern kontrollerar det.
      if (_all.isEmpty) {
        message.value = 'sub_unavailable';
        return;
      }
      message.value = null;
      busy.value = true;
      try {
        await _iap.buyNonConsumable(purchaseParam: PurchaseParam(productDetails: _all.first));
      } catch (e) {
        debugPrint('buy failed: $e');
        busy.value = false;
        message.value = 'sub_error';
      }
      return;
    }
    final now = DateTime.now().millisecondsSinceEpoch;
    final p = _pick(trial: now < info.freeUntil);
    final o = p == null ? null : _offerOf(p);
    if (p == null || o == null) {
      message.value = 'sub_unavailable';
      return;
    }
    message.value = null;
    busy.value = true;
    try {
      await _iap.buyNonConsumable(
        purchaseParam: GooglePlayPurchaseParam(
          productDetails: p,
          applicationUserName: uid,
          offerToken: o.offerIdToken,
        ),
      );
    } catch (e) {
      debugPrint('buy failed: $e');
      busy.value = false;
      message.value = 'sub_error';
    }
  }

  Future<bool> _verify(String token) async {
    try {
      await _callable('verifySubscription')
          .call({'token': token, 'store': _isIOS ? 'app_store' : 'play'});
      return true;
    } catch (e) {
      debugPrint('verifySubscription failed: $e');
      return false;
    }
  }

  Future<void> _onPurchases(List<PurchaseDetails> list) async {
    for (final p in list) {
      if (p.productID != subscriptionId) continue;
      switch (p.status) {
        case PurchaseStatus.pending:
          message.value = 'sub_pending';
          break;
        case PurchaseStatus.purchased:
        case PurchaseStatus.restored:
          final ok = await _verify(p.verificationData.serverVerificationData);
          // Köpet bekräftas bara när servern har godkänt det. Annars
          // levereras det igen nästa gång appen startar.
          if (ok && p.pendingCompletePurchase) {
            try {
              await _iap.completePurchase(p);
            } catch (e) {
              debugPrint('completePurchase failed: $e');
            }
          }
          if (p.status == PurchaseStatus.purchased) {
            busy.value = false;
            message.value = ok ? 'sub_done' : 'sub_verify_error';
          }
          break;
        case PurchaseStatus.error:
          busy.value = false;
          message.value = 'sub_error';
          if (p.pendingCompletePurchase) await _iap.completePurchase(p);
          break;
        case PurchaseStatus.canceled:
          busy.value = false;
          if (p.pendingCompletePurchase) await _iap.completePurchase(p);
          break;
      }
    }
  }

  Future<void> openManage() => openPlaySubscriptions();
}

/// Öppnar prenumerationssidan för FEEL/FINE i Google Play.
Future<void> openPlaySubscriptions() async {
  final uri = Uri.parse(defaultTargetPlatform == TargetPlatform.iOS
      ? 'https://apps.apple.com/account/subscriptions'
      : 'https://play.google.com/store/account/subscriptions?sku=$subscriptionId&package=$packageName');
  try {
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  } catch (e) {
    debugPrint('Could not open Play subscriptions: $e');
  }
}

/// Apples standardvillkor (EULA) gäller för prenumerationen i App Store.
const termsUrl = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

/// Integritetspolicyn på appens språk (engelska heter privacy.html).
String privacyUrl() {
  final l = appLang.value;
  return 'https://feelfine-acf3d.web.app/${l == 'en' ? 'privacy' : 'privacy-$l'}.html';
}

Future<void> _open(String url) async {
  try {
    await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
  } catch (e) {
    debugPrint('Could not open $url: $e');
  }
}

void openSubscriptionScreen(BuildContext context) {
  Navigator.push(
    context,
    MaterialPageRoute(builder: (_) => const SubscriptionScreen()),
  );
}

// Visar informationspopupen (m1) och prenumerationspopupen (m5), en gång var.
Future<void> maybeShowSubscriptionPopup(
    BuildContext context, Map<String, dynamic> data) async {
  final info = SubInfo.fromData(data);
  final now = DateTime.now().millisecondsSinceEpoch;
  if (!info.known || info.isPaid(now) || now >= info.pauseAt) return;
  final raw = data['subPopups'];
  final seen = raw is List ? raw.map((e) => e.toString()).toSet() : <String>{};
  final price = SubscriptionService.instance.price;

  if (now >= info.subscribeFrom && !seen.contains('m5')) {
    await userDoc().set({
      'subPopups': FieldValue.arrayUnion(['m1', 'm5'])
    }, SetOptions(merge: true));
    if (!context.mounted) return;
    final go = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(tr('pop5_title')),
        content: Text(tr('pop5_text', {
          'date': formatDay(ctx, info.freeUntil),
          'price': price,
        })),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: Text(tr('later'))),
          FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: Text(tr('sub_open'))),
        ],
      ),
    );
    if (go == true && context.mounted) openSubscriptionScreen(context);
    return;
  }

  if (now >= info.firstPopupAt && now < info.freeUntil && !seen.contains('m1')) {
    await userDoc().set({
      'subPopups': FieldValue.arrayUnion(['m1'])
    }, SetOptions(merge: true));
    if (!context.mounted) return;
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(tr('pop1_title')),
        content: Text(tr('pop1_text', {
          'date': formatDay(ctx, info.freeUntil - _dayMs),
          'price': price,
        })),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx), child: Text(tr('ok'))),
        ],
      ),
    );
  }
}

// Gul eller röd ruta på startsidan när prenumerationen inte är aktiv.
Widget? subscriptionBanner(BuildContext context, Map<String, dynamic> data) {
  final info = SubInfo.fromData(data);
  final now = DateTime.now().millisecondsSinceEpoch;
  final phase = info.phase(now);
  if (phase == 'ok') return null;
  final idle = phase == 'idle';
  final text = idle
      ? tr('banner_idle')
      : tr('banner_grace', {'date': formatDay(context, info.pauseAt - _dayMs)});
  return Card(
    color: idle ? Colors.red.shade100 : Colors.amber.shade100,
    child: Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        children: [
          Text(text,
              textAlign: TextAlign.center,
              style: const TextStyle(color: Colors.black)),
          const SizedBox(height: 8),
          FilledButton(
            onPressed: () => openSubscriptionScreen(context),
            child: Text(tr('sub_open')),
          ),
        ],
      ),
    ),
  );
}

class SubscriptionScreen extends StatefulWidget {
  const SubscriptionScreen({super.key});

  @override
  State<SubscriptionScreen> createState() => _SubscriptionScreenState();
}

class _SubscriptionScreenState extends State<SubscriptionScreen> {
  final _service = SubscriptionService.instance;

  @override
  void initState() {
    super.initState();
    _service.message.value = null;
    if (_service.available.value && !_service.hasProduct) {
      _service.loadProducts().then((_) {
        if (mounted) setState(() {});
      });
    }
  }

  String _statusText(BuildContext context, SubInfo info, int now) {
    if (info.isPaid(now)) {
      return tr(info.autoRenew ? 'sub_active_renew' : 'sub_active_ends',
          {'date': formatDay(context, info.paidUntil)});
    }
    switch (info.phase(now)) {
      case 'grace':
        return tr('sub_grace', {'date': formatDay(context, info.pauseAt - _dayMs)});
      case 'idle':
        return tr('sub_idle', {'date': formatDay(context, info.deleteAt)});
      default:
        final parts = <String>[];
        if (info.known) {
          parts.add(tr('sub_free_until',
              {'date': formatDay(context, info.freeUntil - _dayMs)}));
          if (now < info.subscribeFrom) {
            parts.add(tr('sub_from',
                {'date': formatDay(context, info.subscribeFrom)}));
          }
        }
        return parts.join(' ');
    }
  }

  @override
  Widget build(BuildContext context) {
    return LangBuilder(
      builder: (context) => Scaffold(
        appBar: AppBar(title: Text(tr('sub_title'))),
        body: StreamBuilder<DocumentSnapshot<Map<String, dynamic>>>(
          stream: userDoc().snapshots(),
          builder: (context, snapshot) {
            final data = snapshot.data?.data() ?? {};
            final info = SubInfo.fromData(data);
            final now = DateTime.now().millisecondsSinceEpoch;
            final price = _service.price;
            return SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(_statusText(context, info, now),
                      style: const TextStyle(fontSize: 16)),
                  const SizedBox(height: 16),
                  if (defaultTargetPlatform == TargetPlatform.iOS) ...[
                    Text(tr('sub_name'),
                        style: const TextStyle(fontWeight: FontWeight.bold)),
                    const SizedBox(height: 4),
                  ],
                  Text(tr('sub_price', {'price': price})),
                  const SizedBox(height: 24),
                  ValueListenableBuilder<bool>(
                    valueListenable: _service.available,
                    builder: (context, available, _) {
                      if (!available) {
                        return Text(tr('sub_unavailable'));
                      }
                      return ValueListenableBuilder<bool>(
                        valueListenable: _service.busy,
                        builder: (context, busy, _) => FilledButton(
                          onPressed: busy || !info.canSubscribe(now)
                              ? null
                              : () => _service.buy(info),
                          child: busy
                              ? const SizedBox(
                                  height: 20,
                                  width: 20,
                                  child:
                                      CircularProgressIndicator(strokeWidth: 2),
                                )
                              : Text(tr('sub_btn', {'price': price})),
                        ),
                      );
                    },
                  ),
                  ValueListenableBuilder<String?>(
                    valueListenable: _service.message,
                    builder: (context, msg, _) => msg == null
                        ? const SizedBox.shrink()
                        : Padding(
                            padding: const EdgeInsets.only(top: 12),
                            child: Text(tr(msg), textAlign: TextAlign.center),
                          ),
                  ),
                  const SizedBox(height: 12),
                  OutlinedButton(
                    onPressed: _service.openManage,
                    child: Text(tr('sub_manage')),
                  ),
                  const SizedBox(height: 24),
                  Text(tr('sub_info'), style: const TextStyle(fontSize: 12)),
                  if (defaultTargetPlatform == TargetPlatform.iOS) ...[
                    const SizedBox(height: 16),
                    Wrap(
                      alignment: WrapAlignment.center,
                      spacing: 8,
                      children: [
                        TextButton(
                          onPressed: () => _open(termsUrl),
                          child: Text(tr('sub_terms')),
                        ),
                        TextButton(
                          onPressed: () => _open(privacyUrl()),
                          child: Text(tr('sub_privacy')),
                        ),
                      ],
                    ),
                  ],
                  aiNoteWidget(),
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}
