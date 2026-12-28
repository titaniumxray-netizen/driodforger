import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../ai_client.dart';
import '../models.dart';
import '../persona.dart';
import '../storage.dart';
import '../theme.dart';
import '../widgets/glass.dart';
import '../widgets/orb.dart';
import '../widgets/sidebar.dart';
import 'settings_screen.dart';

class ChatScreen extends StatefulWidget {
  const ChatScreen({super.key, required this.storage});

  final Storage storage;

  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  final _input = TextEditingController();
  late final List<Chat> _chats = widget.storage.loadChats();
  late Chat _chat = _chats.isEmpty ? _blank() : _chats.first;

  StreamSubscription<String>? _reply;
  AiClient? _client;
  bool _busy = false;

  static const _ideas = [
    'I need to vent',
    'Help me study',
    'Give me an idea',
    'Help me write a message',
    'Tell me something fun',
  ];

  Storage get _storage => widget.storage;

  Chat _blank() => Chat(id: '${DateTime.now().microsecondsSinceEpoch}');

  @override
  void dispose() {
    _reply?.cancel();
    _client?.close();
    _input.dispose();
    super.dispose();
  }

  /// Stops any answer in progress and keeps what has arrived.
  void _stop() {
    _reply?.cancel();
    _client?.close();
    _reply = null;
    _client = null;
    _busy = false;
    _storage.saveChats(_chats);
  }

  Future<void> _send([String? preset]) async {
    final text = (preset ?? _input.text).trim();
    if (text.isEmpty || _busy) return;

    final chat = _chat;
    setState(() => _busy = true);

    final provider = providerById(_storage.providerId);
    final key = await _storage.apiKey(provider.id);
    final model = _storage.model(provider.id);
    if (!mounted) return;

    if (key.isEmpty || model.isEmpty) {
      setState(() => _busy = false);
      _input.text = text;
      await _openSettings();
      return;
    }

    _input.clear();
    final answer = Message('', fromUser: false);
    setState(() {
      if (!_chats.contains(chat)) _chats.insert(0, chat);
      if (chat.messages.isEmpty) {
        chat.title =
            text.length > 32 ? '${text.substring(0, 32)}...' : text;
      }
      chat.messages.add(Message(text, fromUser: true));
    });
    _storage.saveChats(_chats);

    final history = List<Message>.of(chat.messages);
    chat.messages.add(answer);

    final client = AiClient(provider, key);
    _client = client;
    final system = buildPersona(
      aiName: _storage.aiName,
      userName: _storage.userName,
      aboutUser: _storage.aboutUser,
    );

    _reply = client.reply(model, system, history).listen(
      (piece) => setState(() => answer.text += piece),
      onError: (Object error) => _finish(chat, answer, '$error'),
      onDone: () => _finish(chat, answer,
          answer.text.isEmpty ? 'The AI sent an empty answer.' : null),
      cancelOnError: true,
    );
  }

  void _finish(Chat chat, Message answer, String? error) {
    if (!mounted) return;
    setState(() {
      if (answer.text.isEmpty) chat.messages.remove(answer);
      if (error != null) {
        chat.messages
            .add(Message(error, fromUser: false, isError: true));
      }
      _stop();
    });
  }

  Future<void> _openSettings() async {
    await Navigator.push(
      context,
      MaterialPageRoute<void>(
        builder: (_) => SettingsScreen(storage: _storage),
      ),
    );
    if (mounted) setState(() {});
  }

  void _openChat(Chat chat) {
    setState(() {
      _stop();
      _chat = chat;
    });
    Navigator.pop(context);
  }

  void _delete(Chat chat) {
    setState(() {
      if (chat == _chat) {
        _stop();
        _chat = _blank();
      }
      _chats.remove(chat);
    });
    _storage.saveChats(_chats);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      drawer: Builder(
        builder: (drawerContext) => Sidebar(
          chats: _chats,
          currentId: _chat.id,
          onOpen: _openChat,
          onDelete: _delete,
          onNew: () => _openChat(_blank()),
          onSettings: () {
            Navigator.pop(drawerContext);
            _openSettings();
          },
        ),
      ),
      body: GlowBackground(
        child: SafeArea(
          child: Column(
            children: [
              _header(),
              Expanded(
                child: _chat.messages.isEmpty ? _welcome() : _messages(),
              ),
              _inputBar(),
            ],
          ),
        ),
      ),
    );
  }

  Widget _round(IconData icon, String label, VoidCallback onTap) => Glass(
        radius: 40,
        child: IconButton(
          tooltip: label,
          icon: Icon(icon),
          onPressed: onTap,
        ),
      );

  Widget _header() => Padding(
        padding: const EdgeInsets.all(12),
        child: Builder(
          builder: (context) => Row(
            children: [
              _round(Icons.menu_rounded, 'Chats',
                  () => Scaffold.of(context).openDrawer()),
              Expanded(
                child: Center(
                  child: Glass(
                    radius: 40,
                    padding: const EdgeInsets.symmetric(
                        horizontal: 20, vertical: 8),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(_storage.aiName,
                            style: const TextStyle(
                                fontWeight: FontWeight.w600)),
                        Text(_busy ? 'typing...' : 'online',
                            style: const TextStyle(
                                fontSize: 12, color: softText)),
                      ],
                    ),
                  ),
                ),
              ),
              _round(Icons.tune_rounded, 'Settings', _openSettings),
            ],
          ),
        ),
      );

  Widget _welcome() {
    final name = _storage.userName;
    return Center(
      child: SingleChildScrollView(
        child: Column(
          children: [
            const Orb(),
            const SizedBox(height: 28),
            Text(name.isEmpty ? 'Hey!' : 'Hey $name!',
                style: const TextStyle(color: softText)),
            const SizedBox(height: 8),
            const Text("What's on your mind?",
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 28, fontWeight: FontWeight.w600)),
            const SizedBox(height: 28),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding:
                  const EdgeInsets.symmetric(horizontal: 12, vertical: 16),
              child: Row(
                children: [
                  for (final idea in _ideas)
                    Padding(
                      padding: const EdgeInsets.only(right: 10),
                      child: GestureDetector(
                        onTap: () => _send(idea),
                        child: Glass(
                          radius: 30,
                          padding: const EdgeInsets.symmetric(
                              horizontal: 18, vertical: 12),
                          child: Text(idea),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _messages() {
    final bubbles = <(Message, String)>[
      for (final m in _chat.messages)
        if (m.fromUser || m.isError)
          (m, m.text)
        else
          for (final part in splitBubbles(m.text)) (m, part),
    ];
    final waiting = _busy &&
        (_chat.messages.last.fromUser || _chat.messages.last.text.isEmpty);
    if (waiting) bubbles.add((Message('', fromUser: false), 'typing...'));

    // reverse keeps the newest message in view.
    return ListView.builder(
      reverse: true,
      padding: const EdgeInsets.all(12),
      itemCount: bubbles.length,
      itemBuilder: (context, i) {
        final (message, text) = bubbles[bubbles.length - 1 - i];
        return _bubble(message, text);
      },
    );
  }

  Widget _bubble(Message message, String text) => Align(
        alignment:
            message.fromUser ? Alignment.centerRight : Alignment.centerLeft,
        child: GestureDetector(
          onLongPress: () {
            Clipboard.setData(ClipboardData(text: text));
            ScaffoldMessenger.of(context)
                .showSnackBar(const SnackBar(content: Text('Copied')));
          },
          child: Container(
            constraints: BoxConstraints(
                maxWidth: MediaQuery.sizeOf(context).width * 0.8),
            margin: const EdgeInsets.symmetric(vertical: 5),
            child: Glass(
              blur: false,
              radius: 22,
              tint: message.isError
                  ? Colors.redAccent
                  : (message.fromUser ? violet : Colors.white),
              padding:
                  const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              child: Text(text,
                  style: const TextStyle(fontSize: 16, height: 1.35)),
            ),
          ),
        ),
      );

  Widget _inputBar() => Padding(
        padding: const EdgeInsets.fromLTRB(12, 4, 12, 12),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Expanded(
              child: Glass(
                radius: 30,
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: TextField(
                  controller: _input,
                  minLines: 1,
                  maxLines: 5,
                  textCapitalization: TextCapitalization.sentences,
                  decoration: const InputDecoration(
                    hintText: 'Message...',
                    border: InputBorder.none,
                  ),
                ),
              ),
            ),
            const SizedBox(width: 10),
            Container(
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: accentGradient,
                boxShadow: [
                  BoxShadow(
                    color: pink.withValues(alpha: 0.5),
                    blurRadius: 20,
                    offset: const Offset(0, 8),
                  ),
                ],
              ),
              child: IconButton(
                iconSize: 26,
                padding: const EdgeInsets.all(12),
                tooltip: _busy ? 'Stop' : 'Send',
                icon: Icon(_busy
                    ? Icons.stop_rounded
                    : Icons.arrow_upward_rounded),
                onPressed: _busy ? () => setState(_stop) : () => _send(),
              ),
            ),
          ],
        ),
      );
}
