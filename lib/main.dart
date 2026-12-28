import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'screens/chat_screen.dart';
import 'storage.dart';
import 'theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final storage = Storage(await SharedPreferences.getInstance());
  runApp(MaterialApp(
    title: 'AI Friend',
    debugShowCheckedModeBanner: false,
    theme: buildTheme(),
    home: ChatScreen(storage: storage),
  ));
}
