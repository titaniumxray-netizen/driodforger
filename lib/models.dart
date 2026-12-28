/// One AI company the user can connect to.
class AiProvider {
  const AiProvider(this.id, this.name, this.baseUrl, this.keyUrl);

  final String id;
  final String name;
  final String baseUrl;
  final String keyUrl;

  bool get isClaude => id == 'claude';
}

const providers = <AiProvider>[
  AiProvider('openrouter', 'OpenRouter', 'https://openrouter.ai/api/v1',
      'openrouter.ai/keys'),
  AiProvider(
      'gemini',
      'Gemini',
      'https://generativelanguage.googleapis.com/v1beta/openai',
      'aistudio.google.com/apikey'),
  AiProvider('claude', 'Claude', 'https://api.anthropic.com/v1',
      'console.anthropic.com'),
  AiProvider('openai', 'OpenAI', 'https://api.openai.com/v1',
      'platform.openai.com/api-keys'),
  AiProvider('groq', 'Groq', 'https://api.groq.com/openai/v1',
      'console.groq.com/keys'),
  AiProvider('xai', 'Grok (xAI)', 'https://api.x.ai/v1', 'console.x.ai'),
];

AiProvider providerById(String id) =>
    providers.firstWhere((p) => p.id == id, orElse: () => providers.first);

class Message {
  Message(this.text, {required this.fromUser, this.isError = false});

  String text;
  final bool fromUser;
  final bool isError;

  Map<String, dynamic> toJson() =>
      {'text': text, 'user': fromUser, 'error': isError};

  factory Message.fromJson(Map<String, dynamic> json) => Message(
        json['text'] as String,
        fromUser: json['user'] as bool,
        isError: json['error'] as bool? ?? false,
      );
}

class Chat {
  Chat({required this.id, this.title = 'New chat', List<Message>? messages})
      : messages = messages ?? [];

  final String id;
  String title;
  final List<Message> messages;

  Map<String, dynamic> toJson() => {
        'id': id,
        'title': title,
        'messages': messages.map((m) => m.toJson()).toList(),
      };

  factory Chat.fromJson(Map<String, dynamic> json) => Chat(
        id: json['id'] as String,
        title: json['title'] as String,
        messages: (json['messages'] as List)
            .map((m) => Message.fromJson(m as Map<String, dynamic>))
            .toList(),
      );
}
