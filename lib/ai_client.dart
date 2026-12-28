import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import 'models.dart';

class AiException implements Exception {
  AiException(this.message);
  final String message;

  @override
  String toString() => message;
}

/// Talks to every provider. Claude has its own format, the rest share one.
class AiClient {
  AiClient(this.provider, this.apiKey, {http.Client? client})
      : _client = client ?? http.Client();

  final AiProvider provider;
  final String apiKey;
  final http.Client _client;

  Map<String, String> get _headers => {
        'content-type': 'application/json',
        if (provider.isClaude) ...{
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        } else
          'authorization': 'Bearer $apiKey',
      };

  void close() => _client.close();

  /// The models this key can use.
  Future<List<String>> listModels() async {
    final query = provider.isClaude ? '?limit=100' : '';
    final response = await _client
        .get(Uri.parse('${provider.baseUrl}/models$query'), headers: _headers)
        .timeout(const Duration(seconds: 30));
    if (response.statusCode != 200) {
      throw AiException(_errorText(response.statusCode, response.body));
    }
    final data = (jsonDecode(response.body) as Map)['data'] as List;
    final ids = data
        .map((m) => ((m as Map)['id'] as String).replaceFirst('models/', ''))
        .toList()
      ..sort();
    return ids;
  }

  Map<String, dynamic> buildBody(
      String model, String system, List<Message> history) {
    var recent = history.where((m) => !m.isError && m.text.isNotEmpty).toList();
    if (recent.length > 30) recent = recent.sublist(recent.length - 30);

    // Join neighbours from the same speaker, and start with the user.
    final turns = <Map<String, String>>[];
    for (final m in recent) {
      final role = m.fromUser ? 'user' : 'assistant';
      if (turns.isEmpty && role != 'user') continue;
      if (turns.isNotEmpty && turns.last['role'] == role) {
        turns.last['content'] = '${turns.last['content']}\n\n${m.text}';
      } else {
        turns.add({'role': role, 'content': m.text});
      }
    }

    if (provider.isClaude) {
      return {
        'model': model,
        'max_tokens': 2048,
        'system': system,
        'messages': turns,
        'stream': true,
      };
    }
    return {
      'model': model,
      'messages': [
        {'role': 'system', 'content': system},
        ...turns,
      ],
      'stream': true,
    };
  }

  /// Sends the chat and returns the answer piece by piece.
  Stream<String> reply(
      String model, String system, List<Message> history) async* {
    final path = provider.isClaude ? 'messages' : 'chat/completions';
    final request =
        http.Request('POST', Uri.parse('${provider.baseUrl}/$path'))
          ..headers.addAll(_headers)
          ..body = jsonEncode(buildBody(model, system, history));

    final response =
        await _client.send(request).timeout(const Duration(seconds: 60));
    if (response.statusCode != 200) {
      final body = await response.stream.bytesToString();
      throw AiException(_errorText(response.statusCode, body));
    }

    final lines = response.stream
        .timeout(const Duration(seconds: 90))
        .transform(utf8.decoder)
        .transform(const LineSplitter());

    await for (final line in lines) {
      if (!line.startsWith('data:')) continue;
      final data = line.substring(5).trim();
      if (data == '[DONE]') return;
      final piece = parseChunk(data);
      if (piece.isNotEmpty) yield piece;
    }
  }

  String parseChunk(String data) {
    final json = jsonDecode(data) as Map<String, dynamic>;
    final error = json['error'];
    if (error != null) {
      throw AiException(
          error is Map ? '${error['message']}' : error.toString());
    }
    if (provider.isClaude) {
      final delta = json['delta'];
      return delta is Map ? (delta['text'] as String? ?? '') : '';
    }
    final choices = json['choices'];
    if (choices is! List || choices.isEmpty) return '';
    final delta = (choices.first as Map)['delta'];
    return delta is Map ? (delta['content'] as String? ?? '') : '';
  }

  String _errorText(int code, String body) {
    var detail = '';
    try {
      var json = jsonDecode(body);
      if (json is List && json.isNotEmpty) json = json.first;
      final error = (json as Map)['error'];
      detail = error is Map ? '${error['message']}' : '$error';
    } catch (_) {}
    return 'Request failed ($code). $detail'.trim();
  }
}
