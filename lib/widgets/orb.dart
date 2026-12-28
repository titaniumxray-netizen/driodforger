import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../theme.dart';

/// A floating 3D-looking orb with a shadow under it.
class Orb extends StatefulWidget {
  const Orb({super.key, this.size = 180});

  final double size;

  @override
  State<Orb> createState() => _OrbState();
}

class _OrbState extends State<Orb> with SingleTickerProviderStateMixin {
  late final AnimationController _spin = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 6),
  )..repeat();

  @override
  void dispose() {
    _spin.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final size = widget.size;
    return AnimatedBuilder(
      animation: _spin,
      builder: (context, _) {
        final lift = math.sin(_spin.value * 2 * math.pi);
        return Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Transform.translate(
              offset: Offset(0, lift * 8),
              child: CustomPaint(
                size: Size.square(size),
                painter: _OrbPainter(_spin.value),
              ),
            ),
            const SizedBox(height: 18),
            Container(
              width: size * (0.55 + lift * 0.06),
              height: 8,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(100),
                boxShadow: [
                  BoxShadow(
                    color: violet.withValues(alpha: 0.55),
                    blurRadius: 24,
                    spreadRadius: 2,
                  ),
                ],
              ),
            ),
          ],
        );
      },
    );
  }
}

class _OrbPainter extends CustomPainter {
  _OrbPainter(this.t);

  final double t;

  @override
  void paint(Canvas canvas, Size size) {
    final center = size.center(Offset.zero);
    final r = size.width / 2;
    final rect = Rect.fromCircle(center: center, radius: r);

    canvas.drawCircle(
      center,
      r,
      Paint()
        ..shader = const RadialGradient(
          center: Alignment(-0.4, -0.5),
          radius: 1.1,
          colors: [Color(0xFFFDE68A), pink, violet, Color(0xFF12082B)],
          stops: [0, 0.25, 0.6, 1],
        ).createShader(rect),
    );

    canvas.save();
    canvas.clipPath(Path()..addOval(rect));
    final line = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1;
    for (var i = 0; i < 16; i++) {
      line.color = Colors.white.withValues(alpha: 0.05 + i * 0.012);
      final path = Path();
      for (var x = 0.0; x <= size.width; x += 4) {
        final wave = math.sin(x / r * 2.4 + t * 2 * math.pi + i * 0.35);
        final y = r * 0.45 + i * r * 0.07 + wave * r * 0.18;
        x == 0 ? path.moveTo(x, y) : path.lineTo(x, y);
      }
      canvas.drawPath(path, line);
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(_OrbPainter old) => old.t != t;
}
