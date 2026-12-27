# Nova AI — Flutter Chat Starter

A dark-themed Flutter AI chat starter with an Android project scaffold and `AndroidManifest.xml`.

## Run it
1. Install Flutter, Android Studio, and the Android SDK.
2. Extract this ZIP and open a terminal in the project folder.
3. Run `flutter create . --platforms=android` once to generate/refresh machine-specific Android wrapper files.
4. Run `flutter pub get`.
5. Run `flutter run`.

## Connect a real AI provider
Edit `lib/ai_service.dart` and set `endpoint`, `apiKey`, and `model` for an OpenAI-compatible chat-completions API.

Example OpenRouter endpoint: `https://openrouter.ai/api/v1/chat/completions`

**Security:** Do not ship a private API key in a production mobile app. Put it behind your own backend.

## Build
`flutter build apk --release`

This ZIP contains Flutter source and Android Gradle/manifest configuration. It is not a prebuilt APK; the Gradle wrapper and `local.properties` are generated for your local Flutter installation.
