import 'package:flutter/material.dart';

const background = Color(0xFF08070D);
const violet = Color(0xFF8B5CF6);
const pink = Color(0xFFEC4899);
const amber = Color(0xFFF59E0B);
const softText = Color(0xFFA7A3B8);

const accentGradient = LinearGradient(
  begin: Alignment.topLeft,
  end: Alignment.bottomRight,
  colors: [violet, pink],
);

ThemeData buildTheme() => ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      scaffoldBackgroundColor: background,
      colorScheme: ColorScheme.fromSeed(
        seedColor: violet,
        brightness: Brightness.dark,
      ),
    );
