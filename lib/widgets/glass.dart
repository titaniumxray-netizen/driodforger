import 'dart:ui';

import 'package:flutter/material.dart';

import '../theme.dart';

/// Frosted glass panel that floats above the background.
class Glass extends StatelessWidget {
  const Glass({
    super.key,
    required this.child,
    this.radius = 24,
    this.padding = EdgeInsets.zero,
    this.tint,
    this.blur = true,
  });

  final Widget child;
  final double radius;
  final EdgeInsets padding;
  final Color? tint;

  /// Blur is costly, so long lists switch it off.
  final bool blur;

  @override
  Widget build(BuildContext context) {
    final border = BorderRadius.circular(radius);
    final base = tint ?? Colors.white;
    Widget panel = Container(
      padding: padding,
      decoration: BoxDecoration(
        borderRadius: border,
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [base.withValues(alpha: 0.16), base.withValues(alpha: 0.05)],
        ),
        border: Border.all(color: Colors.white.withValues(alpha: 0.14)),
      ),
      child: child,
    );
    if (blur) {
      panel = BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
        child: panel,
      );
    }
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: border,
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.45),
            blurRadius: 24,
            spreadRadius: -6,
            offset: const Offset(0, 14),
          ),
        ],
      ),
      child: ClipRRect(borderRadius: border, child: panel),
    );
  }
}

/// Dark backdrop with soft coloured lights, so the glass has something to blur.
class GlowBackground extends StatelessWidget {
  const GlowBackground({super.key, required this.child});

  final Widget child;

  Widget _light(Color color, Alignment at) => Align(
        alignment: at,
        child: Container(
          width: 360,
          height: 360,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: RadialGradient(colors: [
              color.withValues(alpha: 0.30),
              color.withValues(alpha: 0),
            ]),
          ),
        ),
      );

  @override
  Widget build(BuildContext context) => ColoredBox(
        color: background,
        child: Stack(
          children: [
            _light(violet, const Alignment(-1.6, -0.9)),
            _light(pink, const Alignment(1.8, 0.2)),
            _light(amber, const Alignment(-1.2, 1.4)),
            Positioned.fill(child: child),
          ],
        ),
      );
}
