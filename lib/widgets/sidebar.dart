import 'package:flutter/material.dart';

import '../models.dart';
import '../theme.dart';
import 'glass.dart';

/// Chat history. Rows tilt in 3D as they scroll and lift when touched.
class Sidebar extends StatefulWidget {
  const Sidebar({
    super.key,
    required this.chats,
    required this.currentId,
    required this.onOpen,
    required this.onDelete,
    required this.onNew,
    required this.onSettings,
  });

  final List<Chat> chats;
  final String currentId;
  final ValueChanged<Chat> onOpen;
  final ValueChanged<Chat> onDelete;
  final VoidCallback onNew;
  final VoidCallback onSettings;

  @override
  State<Sidebar> createState() => _SidebarState();
}

class _SidebarState extends State<Sidebar> {
  static const _rowHeight = 68.0;
  final _scroll = ScrollController();

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Drawer(
      backgroundColor: Colors.transparent,
      elevation: 0,
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(10),
          child: Glass(
            radius: 30,
            padding: const EdgeInsets.all(12),
            child: Column(
              children: [
                _Lift(
                  selected: true,
                  onTap: widget.onNew,
                  child: const Row(children: [
                    Icon(Icons.add_rounded),
                    SizedBox(width: 12),
                    Text('New chat'),
                  ]),
                ),
                const SizedBox(height: 12),
                Expanded(child: _history()),
                _Lift(
                  onTap: widget.onSettings,
                  child: const Row(children: [
                    Icon(Icons.tune_rounded),
                    SizedBox(width: 12),
                    Text('Settings'),
                  ]),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _history() {
    if (widget.chats.isEmpty) {
      return const Center(
        child: Text('No chats yet', style: TextStyle(color: softText)),
      );
    }
    return LayoutBuilder(
      builder: (context, box) => ListView.builder(
        controller: _scroll,
        itemExtent: _rowHeight,
        itemCount: widget.chats.length,
        itemBuilder: (context, i) {
          final chat = widget.chats[i];
          return AnimatedBuilder(
            animation: _scroll,
            builder: (context, child) {
              final offset = _scroll.hasClients ? _scroll.offset : 0.0;
              final middle = i * _rowHeight + _rowHeight / 2 - offset;
              // 0 in the centre, -1 at the top edge, 1 at the bottom edge.
              final edge =
                  ((middle / box.maxHeight) * 2 - 1).clamp(-1.0, 1.0);
              return Transform(
                alignment: Alignment.center,
                transform: Matrix4.identity()
                  ..setEntry(3, 2, 0.0015)
                  ..rotateX(edge * edge * edge * 0.6),
                child: child,
              );
            },
            child: _Lift(
              selected: chat.id == widget.currentId,
              onTap: () => widget.onOpen(chat),
              child: Row(children: [
                Expanded(
                  child: Text(chat.title,
                      maxLines: 1, overflow: TextOverflow.ellipsis),
                ),
                IconButton(
                  tooltip: 'Delete chat',
                  icon: const Icon(Icons.close_rounded, size: 18),
                  onPressed: () => widget.onDelete(chat),
                ),
              ]),
            ),
          );
        },
      ),
    );
  }
}

class _Lift extends StatefulWidget {
  const _Lift({
    required this.child,
    required this.onTap,
    this.selected = false,
  });

  final Widget child;
  final VoidCallback onTap;
  final bool selected;

  @override
  State<_Lift> createState() => _LiftState();
}

class _LiftState extends State<_Lift> {
  bool _active = false;

  void _set(bool value) => setState(() => _active = value);

  @override
  Widget build(BuildContext context) {
    final on = _active || widget.selected;
    return MouseRegion(
      onEnter: (_) => _set(true),
      onExit: (_) => _set(false),
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: (_) => _set(true),
        onTapUp: (_) => _set(false),
        onTapCancel: () => _set(false),
        onTap: widget.onTap,
        child: AnimatedScale(
          scale: _active ? 1.04 : 1,
          duration: const Duration(milliseconds: 160),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 160),
            height: 58,
            margin: const EdgeInsets.symmetric(vertical: 5),
            padding: const EdgeInsets.symmetric(horizontal: 16),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(18),
              color: Colors.white.withValues(alpha: on ? 0.14 : 0.05),
              boxShadow: on
                  ? [
                      BoxShadow(
                        color: violet.withValues(alpha: 0.35),
                        blurRadius: 18,
                        spreadRadius: -4,
                        offset: const Offset(0, 8),
                      ),
                    ]
                  : const [],
            ),
            child: widget.child,
          ),
        ),
      ),
    );
  }
}
