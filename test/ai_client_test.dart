import 'package:ai_friend/ai_client.dart';
import 'package:ai_friend/models.dart';
import 'package:ai_friend/persona.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

void main() {
  test('reads a streamed reply', () async {
    final mock = MockClient((request) async => http.Response(
        'data: {"choices":[{"delta":{"content":"hey "}}]}\n\n'
        'data: {"choices":[{"delta":{"content":"you"}}]}\n\n'
        'data: [DONE]\n',
        200));
    final client = AiClient(providerById('openai'), 'k', client: mock);
    final text =
        await client.reply('m', 's', [Message('hi', fromUser: true)]).join();
    expect(text, 'hey you');
  });

  test('reads a Claude chunk', () {
    final client = AiClient(providerById('claude'), 'k');
    expect(
        client.parseChunk(
            '{"type":"content_block_delta","delta":{"type":"text_delta","text":"yo"}}'),
        'yo');
  });

  test('history starts with the user and skips errors', () {
    final client = AiClient(providerById('claude'), 'k');
    final body = client.buildBody('m', 's', [
      Message('old', fromUser: false),
      Message('a', fromUser: true),
      Message('oops', fromUser: false, isError: true),
      Message('b', fromUser: true),
    ]);
    expect(body['messages'], [
      {'role': 'user', 'content': 'a\n\nb'}
    ]);
  });

  test('splits separate thoughts into bubbles', () {
    expect(splitBubbles('one\n\ntwo'), ['one', 'two']);
  });
}
