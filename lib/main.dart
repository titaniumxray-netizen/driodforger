import 'package:flutter/material.dart';

void main() => runApp(const DroidApp());

class DroidApp extends StatelessWidget {
  const DroidApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Droid Starter',
      theme: ThemeData.dark(useMaterial3: true),
      home: const Scaffold(
        body: Center(
          child: Text('Droid Starter — Flutter Android'),
        ),
      ),
    );
  }
}
