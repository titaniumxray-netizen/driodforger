import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'models.dart';

/// Everything is saved on this phone. API keys are encrypted.
class Storage {
  Storage(this._prefs);

  final SharedPreferences _prefs;
  final FlutterSecureStorage _secure = const FlutterSecureStorage();

  String get providerId => _prefs.getString('provider') ?? 'openrouter';
  set providerId(String v) => _prefs.setString('provider', v);

  String model(String providerId) =>
      _prefs.getString('model_$providerId') ?? '';
  Future<void> setModel(String providerId, String v) =>
      _prefs.setString('model_$providerId', v);

  Future<String> apiKey(String providerId) async {
    try {
      return await _secure.read(key: 'key_$providerId') ?? '';
    } catch (_) {
      return '';
    }
  }

  Future<void> setApiKey(String providerId, String v) =>
      _secure.write(key: 'key_$providerId', value: v);

  String get aiName => _prefs.getString('ai_name') ?? 'Nova';
  set aiName(String v) => _prefs.setString('ai_name', v);

  String get userName => _prefs.getString('user_name') ?? '';
  set userName(String v) => _prefs.setString('user_name', v);

  String get aboutUser => _prefs.getString('about_user') ?? '';
  set aboutUser(String v) => _prefs.setString('about_user', v);

  List<Chat> loadChats() {
    try {
      final list = jsonDecode(_prefs.getString('chats') ?? '[]') as List;
      return list
          .map((c) => Chat.fromJson(c as Map<String, dynamic>))
          .toList();
    } catch (_) {
      return [];
    }
  }

  Future<void> saveChats(List<Chat> chats) => _prefs.setString(
        'chats',
        jsonEncode(chats
            .where((c) => c.messages.isNotEmpty)
            .take(50)
            .map((c) => c.toJson())
            .toList()),
      );
}
