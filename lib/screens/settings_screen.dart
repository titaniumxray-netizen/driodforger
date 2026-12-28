import 'package:flutter/material.dart';

import '../ai_client.dart';
import '../models.dart';
import '../storage.dart';
import '../theme.dart';
import '../widgets/glass.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key, required this.storage});

  final Storage storage;

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  Storage get _storage => widget.storage;

  late String _providerId = _storage.providerId;
  final _key = TextEditingController();
  final _model = TextEditingController();
  late final _aiName = TextEditingController(text: _storage.aiName);
  late final _userName = TextEditingController(text: _storage.userName);
  late final _about = TextEditingController(text: _storage.aboutUser);
  bool _loading = false;
  bool _hideKey = true;

  @override
  void initState() {
    super.initState();
    _loadProvider();
  }

  @override
  void dispose() {
    for (final c in [_key, _model, _aiName, _userName, _about]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _loadProvider() async {
    final id = _providerId;
    _key.clear();
    _model.text = _storage.model(id);
    final key = await _storage.apiKey(id);
    if (mounted && id == _providerId) _key.text = key;
  }

  void _say(String text) => ScaffoldMessenger.of(context)
      .showSnackBar(SnackBar(content: Text(text)));

  Future<void> _pickModel() async {
    if (_key.text.trim().isEmpty) {
      _say('Paste your API key first.');
      return;
    }
    setState(() => _loading = true);
    final client = AiClient(providerById(_providerId), _key.text.trim());
    try {
      final models = await client.listModels();
      if (!mounted) return;
      final picked = await showModalBottomSheet<String>(
        context: context,
        isScrollControlled: true,
        builder: (_) => _ModelPicker(models),
      );
      if (picked != null) _model.text = picked;
    } catch (e) {
      if (mounted) _say('$e');
    } finally {
      client.close();
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _save() async {
    try {
      await _storage.setApiKey(_providerId, _key.text.trim());
    } catch (e) {
      if (mounted) _say('Could not save the key: $e');
      return;
    }
    await _storage.setModel(_providerId, _model.text.trim());
    _storage.providerId = _providerId;
    _storage.aiName =
        _aiName.text.trim().isEmpty ? 'Nova' : _aiName.text.trim();
    _storage.userName = _userName.text.trim();
    _storage.aboutUser = _about.text.trim();
    if (mounted) Navigator.pop(context);
  }

  Widget _field(TextEditingController controller, String label,
          {bool secret = false, int lines = 1, Widget? suffix}) =>
      Padding(
        padding: const EdgeInsets.only(top: 12),
        child: TextField(
          controller: controller,
          obscureText: secret,
          maxLines: lines,
          autocorrect: !secret,
          enableSuggestions: !secret,
          decoration: InputDecoration(
            labelText: label,
            suffixIcon: suffix,
            filled: true,
            border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(18)),
          ),
        ),
      );

  Widget _section(String title, List<Widget> children) => Padding(
        padding: const EdgeInsets.only(bottom: 16),
        child: Glass(
          blur: false,
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(title,
                  style: const TextStyle(
                      fontSize: 18, fontWeight: FontWeight.w600)),
              const SizedBox(height: 8),
              ...children,
            ],
          ),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final provider = providerById(_providerId);
    return Scaffold(
      body: GlowBackground(
        child: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Row(children: [
                  BackButton(),
                  Text('Settings', style: TextStyle(fontSize: 22)),
                ]),
                const SizedBox(height: 12),
                _section('AI model', [
                  Wrap(spacing: 8, runSpacing: 4, children: [
                    for (final p in providers)
                      ChoiceChip(
                        label: Text(p.name),
                        selected: p.id == _providerId,
                        onSelected: (_) {
                          setState(() => _providerId = p.id);
                          _loadProvider();
                        },
                      ),
                  ]),
                  _field(
                    _key,
                    '${provider.name} API key',
                    secret: _hideKey,
                    suffix: IconButton(
                      icon: Icon(_hideKey
                          ? Icons.visibility_rounded
                          : Icons.visibility_off_rounded),
                      onPressed: () => setState(() => _hideKey = !_hideKey),
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text('Get a key at ${provider.keyUrl}',
                      style: const TextStyle(color: softText, fontSize: 12)),
                  _field(_model, 'Model'),
                  const SizedBox(height: 8),
                  OutlinedButton(
                    onPressed: _loading ? null : _pickModel,
                    child: Text(_loading ? 'Loading...' : 'Choose from list'),
                  ),
                ]),
                _section('Your friend', [
                  _field(_aiName, "AI's name"),
                  _field(_userName, 'Your name'),
                  _field(_about, 'Things it should remember about you',
                      lines: 4),
                ]),
                FilledButton(
                  onPressed: _save,
                  style: FilledButton.styleFrom(
                      padding: const EdgeInsets.all(16)),
                  child: const Text('Save'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _ModelPicker extends StatefulWidget {
  const _ModelPicker(this.models);

  final List<String> models;

  @override
  State<_ModelPicker> createState() => _ModelPickerState();
}

class _ModelPickerState extends State<_ModelPicker> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final shown = widget.models
        .where((m) => m.toLowerCase().contains(_query.toLowerCase()))
        .toList();
    return Padding(
      padding:
          EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SizedBox(
        height: MediaQuery.sizeOf(context).height * 0.6,
        child: Column(children: [
          Padding(
            padding: const EdgeInsets.all(16),
            child: TextField(
              decoration: const InputDecoration(hintText: 'Search models'),
              onChanged: (v) => setState(() => _query = v),
            ),
          ),
          Expanded(
            child: ListView.builder(
              itemCount: shown.length,
              itemBuilder: (context, i) => ListTile(
                title: Text(shown[i]),
                onTap: () => Navigator.pop(context, shown[i]),
              ),
            ),
          ),
        ]),
      ),
    );
  }
}
