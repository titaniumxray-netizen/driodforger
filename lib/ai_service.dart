import 'dart:convert';
import 'package:http/http.dart' as http;
import 'chat_screen.dart';

class AIService {
  // Configure an OpenAI-compatible chat-completions endpoint.
  // Example endpoint: https://openrouter.ai/api/v1/chat/completions
  static const String endpoint = '';
  static const String apiKey = '';
  static const String model = '';

  Future<String> sendMessage(String prompt, List<ChatMessage> history) async {
    if (endpoint.isEmpty || apiKey.isEmpty || model.isEmpty) {
      // Friendly local response so the UI can be tested before API setup.
      await Future.delayed(const Duration(milliseconds: 700));
      return 'Your message was received: "$prompt"\\n\\nThis is a demo reply. Connect an AI provider in lib/ai_service.dart to receive real AI responses.';
    }

    final messages = <Map<String, String>>[
      {'role': 'system', 'content': 'You are a helpful, clear, friendly AI assistant.'},
      ...history.map((m) => {
        'role': m.isUser ? 'user' : 'assistant',
        'content': m.text,
      }),
      {'role': 'user', 'content': prompt},
    ];

    final response = await http.post(
      Uri.parse(endpoint),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $apiKey',
      },
      body: jsonEncode({'model': model, 'messages': messages}),
    ).timeout(const Duration(seconds: 45));

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception('AI request failed: ${response.statusCode}');
    }

    final data = jsonDecode(response.body) as Map<String, dynamic>;
    return data['choices'][0]['message']['content'] as String? ?? 'The AI returned an empty response.';
  }
}
